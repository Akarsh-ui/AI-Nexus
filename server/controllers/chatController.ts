import type { Response } from 'express';
import { CHATBOTS, isValidChatbotId } from '../config/chatbots.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { getDatabaseProvider } from '../providers/db/index.ts';
import {
  GeminiServiceError,
  isAIConfigured,
  streamChatbotResponse,
  validateTopicForChatbot,
} from '../services/geminiService.ts';
import { emitToUser } from '../services/socketService.ts';
import { feedbackSchema, sendMessageSchema } from '../validators/schemas.ts';

function buildTitleFromPrompt(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 48) return cleaned;
  return `${cleaned.slice(0, 45).trim()}...`;
}

function writeSseEvent(res: Response, event: string, data: unknown): void {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function sendChatMessage(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const { chatbotId } = req.params;
  if (!chatbotId || !isValidChatbotId(chatbotId)) {
    res.status(404).json({ error: 'Selected AI expert does not exist.' });
    return;
  }

  if (!isAIConfigured()) {
    res.status(503).json({
      error:
        'Gemini AI is not configured. Please set GEMINI_API_KEY in your environment variables or Secrets panel.',
      code: 'MISSING_GEMINI_API_KEY',
    });
    return;
  }

  const parsed = sendMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid chat message.',
    });
    return;
  }

  const { message, conversationId } = parsed.data;
  const userId = req.user!.id;
  const db = getDatabaseProvider();

  let conversation;
  let createdFreshConversation = false;

  if (conversationId) {
    conversation = await db.findConversationForBot(
      conversationId,
      userId,
      chatbotId
    );
    if (!conversation) {
      res.status(404).json({
        error: 'Conversation not found for this AI expert.',
      });
      return;
    }
  } else {
    conversation = await db.createConversation(
      userId,
      chatbotId,
      buildTitleFromPrompt(message)
    );
    createdFreshConversation = true;
  }

  const nextTitle =
    conversation.messages.length === 0 &&
    conversation.title === 'New Conversation'
      ? buildTitleFromPrompt(message)
      : conversation.title;

  const historySnapshot = conversation.messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const convIdStr = conversation._id;

  writeSseEvent(res, 'init', {
    conversationId: convIdStr,
    title: nextTitle,
    chatbotId,
  });

  emitToUser(userId, 'chat:typing', {
    conversationId: convIdStr,
    chatbotId,
    isTyping: true,
  });

  const keepaliveTimer = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 4000);

  try {
    const topicCheck = await validateTopicForChatbot(
      chatbotId,
      message,
      historySnapshot
    );

    const bot = CHATBOTS[chatbotId];
    let assistantText = '';
    let isOutOfScope = false;

    if (!topicCheck.isRelevant) {
      isOutOfScope = true;
      assistantText = bot.outOfScopeResponse;
      writeSseEvent(res, 'chunk', { text: assistantText });
      emitToUser(userId, 'chat:chunk', {
        conversationId: convIdStr,
        text: assistantText,
      });
    } else {
      assistantText = await streamChatbotResponse(
        chatbotId,
        historySnapshot,
        message,
        (chunkText) => {
          writeSseEvent(res, 'chunk', { text: chunkText });
          emitToUser(userId, 'chat:chunk', {
            conversationId: convIdStr,
            text: chunkText,
          });
        }
      );
      if (assistantText.toLowerCase().includes('outside my specialization')) {
        isOutOfScope = true;
      }
    }

    const { userMessage, assistantMessage } = await db.appendMessages(
      convIdStr,
      userId,
      [
        {
          role: 'user',
          content: message,
          timestamp: new Date(),
          feedback: null,
          status: 'sent',
        },
        {
          role: 'assistant',
          content: assistantText,
          timestamp: new Date(),
          feedback: null,
          status: 'sent',
          isOutOfScope,
        },
      ],
      nextTitle !== conversation.title ? nextTitle : undefined
    );

    writeSseEvent(res, 'done', {
      conversationId: convIdStr,
      title: nextTitle,
      isOutOfScope,
      userMessage,
      assistantMessage,
    });

    emitToUser(userId, 'chat:complete', {
      conversationId: convIdStr,
      chatbotId,
      title: nextTitle,
    });
  } catch (err) {
    // Do not persist failed AI attempts or leave empty ghost conversations
    if (createdFreshConversation) {
      await db.deleteConversation(convIdStr, userId).catch(() => false);
    }

    const messageText =
      err instanceof GeminiServiceError
        ? err.message
        : 'Unable to reach the AI assistant right now. Please try again shortly.';
    const errorCode = err instanceof GeminiServiceError ? err.code : 'INTERNAL';
    const httpStatus = err instanceof GeminiServiceError ? err.status : 500;
    const geminiStatus = err instanceof GeminiServiceError ? err.geminiStatus : undefined;
    const failedModel = err instanceof GeminiServiceError ? err.model : undefined;
    const isExpectedTransient =
      httpStatus === 503 || httpStatus === 429 || httpStatus === 500 || httpStatus === 504;

    const logFn = isExpectedTransient ? console.warn : console.error;
    logFn(
      `[AI Nexus Chat] Handled chat failure bot=${chatbotId} conv=${convIdStr} httpStatus=${httpStatus} code=${errorCode} geminiStatus=${geminiStatus ?? 'none'} model=${failedModel ?? 'unknown'}: ${messageText}`
    );

    writeSseEvent(res, 'error', {
      error: messageText,
      code: errorCode,
      httpStatus,
      geminiStatus,
      model: failedModel,
      conversationId: createdFreshConversation ? null : convIdStr,
      discardedEmptyConversation: createdFreshConversation,
    });
  } finally {
    clearInterval(keepaliveTimer);
    emitToUser(userId, 'chat:typing', {
      conversationId: convIdStr,
      chatbotId,
      isTyping: false,
    });
    res.end();
  }
}

export async function submitMessageFeedback(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const { id } = req.params;
  const parsed = feedbackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid feedback value.' });
    return;
  }

  const updated = await getDatabaseProvider().updateMessageFeedback(
    id,
    req.user!.id,
    parsed.data.feedback
  );

  if (!updated) {
    res.status(404).json({ error: 'Message not found or feedback unsupported.' });
    return;
  }

  res.status(200).json({ messageId: id, feedback: parsed.data.feedback });
}

export async function regenerateMessage(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const { id } = req.params;

  if (!isAIConfigured()) {
    res.status(503).json({
      error:
        'Gemini AI is not configured. Please set GEMINI_API_KEY in your environment variables or Secrets panel.',
      code: 'MISSING_GEMINI_API_KEY',
    });
    return;
  }

  const db = getDatabaseProvider();
  const located = await db.findConversationByMessageId(id, req.user!.id);

  if (!located) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }

  const { conversation, messageIndex } = located;
  if (
    messageIndex <= 0 ||
    conversation.messages[messageIndex].role !== 'assistant'
  ) {
    res.status(400).json({ error: 'Cannot regenerate this message.' });
    return;
  }

  const precedingUserMsg = [...conversation.messages.slice(0, messageIndex)]
    .reverse()
    .find((m) => m.role === 'user');

  if (!precedingUserMsg) {
    res.status(400).json({ error: 'Original user prompt not found.' });
    return;
  }

  const priorHistory = conversation.messages
    .slice(0, messageIndex - 1)
    .map((m) => ({ role: m.role, content: m.content }));

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const keepaliveTimer = setInterval(() => {
    if (!res.writableEnded && !res.destroyed) {
      res.write(': keepalive\n\n');
    }
  }, 4000);

  try {
    const topicCheck = await validateTopicForChatbot(
      conversation.chatbotId,
      precedingUserMsg.content,
      priorHistory
    );

    const bot = CHATBOTS[conversation.chatbotId];
    let regeneratedText = '';
    let isOutOfScope = false;

    if (!topicCheck.isRelevant) {
      isOutOfScope = true;
      regeneratedText = bot.outOfScopeResponse;
      writeSseEvent(res, 'chunk', { text: regeneratedText });
    } else {
      regeneratedText = await streamChatbotResponse(
        conversation.chatbotId,
        priorHistory,
        precedingUserMsg.content,
        (chunkText) => {
          writeSseEvent(res, 'chunk', { text: chunkText });
        }
      );
      if (regeneratedText.toLowerCase().includes('outside my specialization')) {
        isOutOfScope = true;
      }
    }

    const updatedMsg = await db.replaceAssistantMessage(
      conversation._id,
      id,
      req.user!.id,
      regeneratedText,
      isOutOfScope
    );

    writeSseEvent(res, 'done', {
      conversationId: conversation._id,
      assistantMessage: updatedMsg,
      isOutOfScope,
    });
  } catch (err) {
    const messageText =
      err instanceof GeminiServiceError
        ? err.message
        : 'Unable to regenerate the AI response right now. Please try again shortly.';
    const errorCode = err instanceof GeminiServiceError ? err.code : 'INTERNAL';
    const httpStatus = err instanceof GeminiServiceError ? err.status : 500;
    const geminiStatus = err instanceof GeminiServiceError ? err.geminiStatus : undefined;
    const failedModel = err instanceof GeminiServiceError ? err.model : undefined;
    const isExpectedTransient =
      httpStatus === 503 || httpStatus === 429 || httpStatus === 500 || httpStatus === 504;

    const logFn = isExpectedTransient ? console.warn : console.error;
    logFn(
      `[AI Nexus Chat] Handled regenerate failure msg=${id} conv=${conversation._id} httpStatus=${httpStatus} code=${errorCode} geminiStatus=${geminiStatus ?? 'none'} model=${failedModel ?? 'unknown'}: ${messageText}`
    );
    writeSseEvent(res, 'error', {
      error: messageText,
      code: errorCode,
      httpStatus,
      geminiStatus,
      model: failedModel,
    });
  } finally {
    clearInterval(keepaliveTimer);
    if (!res.writableEnded) {
      res.end();
    }
  }
}

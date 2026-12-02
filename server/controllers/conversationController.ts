import type { Response } from 'express';
import { isValidChatbotId } from '../config/chatbots.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { getDatabaseProvider } from '../providers/db/index.ts';
import {
  createConversationSchema,
  renameConversationSchema,
} from '../validators/schemas.ts';

export async function createConversation(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const parsed = createConversationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
    return;
  }

  const conversation = await getDatabaseProvider().createConversation(
    req.user!.id,
    parsed.data.chatbotId,
    parsed.data.title
  );

  res.status(201).json({ conversation });
}

export async function listConversations(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const { chatbotId, q } = req.query;

  let validatedBot: ReturnType<typeof isValidChatbotId> extends true ? never : undefined;
  let botFilter: Parameters<ReturnType<typeof getDatabaseProvider>['listConversations']>[1] = {};

  if (typeof chatbotId === 'string' && chatbotId.trim()) {
    if (!isValidChatbotId(chatbotId)) {
      res.status(400).json({ error: 'Invalid chatbotId filter.' });
      return;
    }
    botFilter.chatbotId = chatbotId;
  }
  void validatedBot;

  if (typeof q === 'string' && q.trim()) {
    botFilter.q = q.trim();
  }

  const summaries = await getDatabaseProvider().listConversations(
    req.user!.id,
    botFilter
  );

  res.status(200).json({ conversations: summaries });
}

export async function getConversation(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const { id } = req.params;
  const conversation = await getDatabaseProvider().findConversationById(
    id,
    req.user!.id
  );

  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  res.status(200).json({ conversation });
}

export async function renameConversation(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const { id } = req.params;
  const parsed = renameConversationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid title.' });
    return;
  }

  const conversation = await getDatabaseProvider().renameConversation(
    id,
    req.user!.id,
    parsed.data.title
  );

  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  res.status(200).json({ conversation });
}

export async function deleteConversation(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const { id } = req.params;
  const deleted = await getDatabaseProvider().deleteConversation(
    id,
    req.user!.id
  );

  if (!deleted) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  res.status(200).json({ message: 'Conversation deleted.', id });
}

export async function clearAllConversations(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const { chatbotId } = req.query;
  let botId: Parameters<ReturnType<typeof getDatabaseProvider>['clearConversations']>[1];

  if (typeof chatbotId === 'string' && chatbotId.trim()) {
    if (!isValidChatbotId(chatbotId)) {
      res.status(400).json({ error: 'Invalid chatbotId.' });
      return;
    }
    botId = chatbotId;
  }

  const deletedCount = await getDatabaseProvider().clearConversations(
    req.user!.id,
    botId
  );
  res.status(200).json({ deletedCount });
}

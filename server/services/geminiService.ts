import type { ChatbotId } from '../config/chatbots.ts';
import {
  AIServiceError,
  getAIProvider,
  type ChatHistoryItem,
  type TopicValidationResult,
} from '../providers/ai/index.ts';
import type { RetryStatusInfo, StreamReplyOptions } from '../providers/ai/AIProvider.ts';

export {
  AIServiceError as GeminiServiceError,
  type RetryStatusInfo,
  type StreamReplyOptions,
  type TopicValidationResult,
};

export function isAIConfigured(): boolean {
  return getAIProvider().isConfigured();
}

export function validateTopicForChatbot(
  chatbotId: ChatbotId,
  userMessage: string,
  recentHistory: ChatHistoryItem[]
): Promise<TopicValidationResult> {
  return getAIProvider().validateTopic(chatbotId, userMessage, recentHistory);
}

export function streamChatbotResponse(
  chatbotId: ChatbotId,
  history: ChatHistoryItem[],
  userMessage: string,
  onChunk: (chunkText: string) => void,
  options?: StreamReplyOptions
): Promise<string> {
  return getAIProvider().streamReply(
    chatbotId,
    history,
    userMessage,
    onChunk,
    options
  );
}

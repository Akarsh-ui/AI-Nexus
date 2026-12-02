import type { ChatbotId } from '../config/chatbots.ts';
import {
  AIServiceError,
  getAIProvider,
  type ChatHistoryItem,
  type TopicValidationResult,
} from '../providers/ai/index.ts';

export { AIServiceError as GeminiServiceError, type TopicValidationResult };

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
  onChunk: (chunkText: string) => void
): Promise<string> {
  return getAIProvider().streamReply(chatbotId, history, userMessage, onChunk);
}

import type { ChatbotId } from '../../config/chatbots.ts';

export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface TopicValidationResult {
  isRelevant: boolean;
  reason: string;
}

export interface IAIProvider {
  readonly providerName: string;
  isConfigured(): boolean;
  validateTopic(
    chatbotId: ChatbotId,
    userMessage: string,
    recentHistory: ChatHistoryItem[]
  ): Promise<TopicValidationResult>;
  streamReply(
    chatbotId: ChatbotId,
    history: ChatHistoryItem[],
    userMessage: string,
    onChunk: (chunkText: string) => void
  ): Promise<string>;
}

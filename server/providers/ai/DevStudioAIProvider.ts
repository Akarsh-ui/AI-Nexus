import type { ChatbotId } from '../../config/chatbots.ts';
import { env } from '../../config/env.ts';
import type {
  ChatHistoryItem,
  IAIProvider,
  StreamReplyOptions,
  TopicValidationResult,
} from './AIProvider.ts';
import { runGeminiStreamReply, runGeminiTopicValidation } from './geminiCore.ts';

const DEV_MISSING_KEY_MSG =
  'Google AI Studio development runtime GEMINI_API_KEY is not available. Configure it in Settings > Secrets or switch APP_ENV=local with your own .env key.';

/**
 * Development adapter for Google AI Studio Build.
 * Uses the runtime-injected GEMINI_API_KEY provided by the platform environment.
 */
export class DevStudioAIProvider implements IAIProvider {
  readonly providerName = 'aistudio-dev';

  isConfigured(): boolean {
    return Boolean(env.geminiApiKey);
  }

  validateTopic(
    chatbotId: ChatbotId,
    userMessage: string,
    recentHistory: ChatHistoryItem[]
  ): Promise<TopicValidationResult> {
    return runGeminiTopicValidation(
      env.geminiApiKey,
      DEV_MISSING_KEY_MSG,
      chatbotId,
      userMessage,
      recentHistory
    );
  }

  streamReply(
    chatbotId: ChatbotId,
    history: ChatHistoryItem[],
    userMessage: string,
    onChunk: (chunkText: string) => void,
    options?: StreamReplyOptions
  ): Promise<string> {
    return runGeminiStreamReply(
      env.geminiApiKey,
      DEV_MISSING_KEY_MSG,
      chatbotId,
      history,
      userMessage,
      onChunk,
      [env.geminiModel, ...env.geminiFallbackModels],
      options
    );
  }
}

import type { ChatbotId } from '../../config/chatbots.ts';
import { env } from '../../config/env.ts';
import type {
  ChatHistoryItem,
  IAIProvider,
  StreamReplyOptions,
  TopicValidationResult,
} from './AIProvider.ts';
import { runGeminiStreamReply, runGeminiTopicValidation } from './geminiCore.ts';

const LOCAL_MISSING_KEY_MSG =
  'GEMINI_API_KEY is not configured in your local .env file. Add your Gemini API key to .env and restart the server.';

/**
 * Local VS Code / standalone adapter using the user's GEMINI_API_KEY from .env.
 */
export class LocalGeminiAIProvider implements IAIProvider {
  readonly providerName = 'local-gemini';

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
      LOCAL_MISSING_KEY_MSG,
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
      LOCAL_MISSING_KEY_MSG,
      chatbotId,
      history,
      userMessage,
      onChunk,
      [env.geminiModel, ...env.geminiFallbackModels],
      options
    );
  }
}

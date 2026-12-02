import { env } from '../../config/env.ts';
import type { IAIProvider } from './AIProvider.ts';
import { DevStudioAIProvider } from './DevStudioAIProvider.ts';
import { LocalGeminiAIProvider } from './LocalGeminiAIProvider.ts';

let cachedProvider: IAIProvider | null = null;

export function getAIProvider(): IAIProvider {
  if (cachedProvider) return cachedProvider;

  cachedProvider =
    env.aiProvider === 'local-gemini'
      ? new LocalGeminiAIProvider()
      : new DevStudioAIProvider();

  return cachedProvider;
}

export { AIServiceError } from './geminiCore.ts';
export type { IAIProvider, TopicValidationResult, ChatHistoryItem } from './AIProvider.ts';

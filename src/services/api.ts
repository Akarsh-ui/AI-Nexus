import type {
  AdminAnalytics,
  ChatbotConfig,
  ChatbotId,
  ChatMessage,
  ConversationDetail,
  ConversationSummary,
  ServiceHealth,
  UserActivityData,
  UserPreferences,
  UserProfile,
} from '../types/index.ts';

let inMemoryAuthToken: string | null = null;

export function setInMemoryToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getInMemoryToken(): string | null {
  return inMemoryAuthToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 500, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'AINexusClient',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data?.error || `Request failed with status ${res.status}`,
      res.status,
      data?.code
    );
  }

  return data as T;
}

export const api = {
  getHealth: () => requestJson<ServiceHealth>('/api/health'),

  getChatbots: () => requestJson<{ chatbots: ChatbotConfig[] }>('/api/chatbots'),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    acceptTerms: boolean;
  }) =>
    requestJson<{ user: UserProfile; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string; rememberMe?: boolean }) =>
    requestJson<{ user: UserProfile; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    requestJson<{ message: string }>('/api/auth/logout', { method: 'POST' }),

  me: () => requestJson<{ user: UserProfile }>('/api/auth/me'),

  listConversations: (params?: { chatbotId?: ChatbotId; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.chatbotId) qs.set('chatbotId', params.chatbotId);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<{ conversations: ConversationSummary[] }>(
      `/api/conversations${suffix}`
    );
  },

  createConversation: (chatbotId: ChatbotId, title?: string) =>
    requestJson<{ conversation: ConversationDetail }>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ chatbotId, title }),
    }),

  getConversation: (id: string) =>
    requestJson<{ conversation: ConversationDetail }>(`/api/conversations/${id}`),

  renameConversation: (id: string, title: string) =>
    requestJson<{ conversation: ConversationDetail }>(`/api/conversations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    }),

  deleteConversation: (id: string) =>
    requestJson<{ message: string; id: string }>(`/api/conversations/${id}`, {
      method: 'DELETE',
    }),

  clearConversations: (chatbotId?: ChatbotId) => {
    const suffix = chatbotId ? `?chatbotId=${chatbotId}` : '';
    return requestJson<{ deletedCount: number }>(`/api/conversations${suffix}`, {
      method: 'DELETE',
    });
  },

  submitFeedback: (messageId: string, feedback: 'like' | 'dislike' | null) =>
    requestJson<{ messageId: string; feedback: 'like' | 'dislike' | null }>(
      `/api/messages/${messageId}/feedback`,
      {
        method: 'POST',
        body: JSON.stringify({ feedback }),
      }
    ),

  getProfileActivity: () =>
    requestJson<{ activity: UserActivityData }>('/api/profile/activity'),

  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) =>
    requestJson<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAccount: (payload: { password: string; confirmation: 'DELETE' }) =>
    requestJson<{ message: string }>('/api/auth/account', {
      method: 'DELETE',
      body: JSON.stringify(payload),
    }),

  updateSettings: (payload: {
    name?: string;
    profileImage?: string;
    bio?: string;
    favorites?: ChatbotId[];
    preferences?: Partial<UserPreferences>;
  }) =>
    requestJson<{ user: UserProfile }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getAdminStatus: () =>
    requestJson<{
      isAdmin: boolean;
      hasAnyAdmin: boolean;
      passcodeConfigured: boolean;
    }>('/api/admin/status'),

  claimAdmin: (passcode = '') =>
    requestJson<{ user: UserProfile; token?: string }>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  getAdminAnalytics: () => requestJson<AdminAnalytics>('/api/admin/analytics'),
};

export interface StreamCallbacks {
  onInit?: (data: { conversationId: string; title: string; chatbotId: ChatbotId }) => void;
  onStatus?: (data: {
    state: string;
    attempt?: number;
    maxAttempts?: number;
    message: string;
  }) => void;
  onChunk: (text: string) => void;
  onDone: (data: {
    conversationId: string;
    title?: string;
    isOutOfScope?: boolean;
    userMessage?: ChatMessage;
    assistantMessage: ChatMessage;
  }) => void;
  onError: (err: {
    error: string;
    code?: string;
    httpStatus?: number;
    alreadyStreamed?: boolean;
    partialContent?: string;
    discardedEmptyConversation?: boolean;
  }) => void;
}

export async function streamSseChat(
  url: string,
  body: Record<string, unknown>,
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'AINexusClient',
  };
  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      callbacks.onError({ error: 'Request was cancelled.', code: 'ABORTED' });
      return;
    }
    callbacks.onError({
      error: 'Network error while connecting to AI Nexus. Please check your connection and try again.',
      code: 'NETWORK_ERROR',
    });
    return;
  }

  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    callbacks.onError({
      error: errJson?.error || `Request failed (${res.status})`,
      code: errJson?.code,
    });
    return;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    callbacks.onError({ error: 'Streaming is unavailable in this browser.' });
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let receivedTerminalEvent = false;
  let accumulatedText = '';

  const processFrame = (frame: string) => {
    const trimmedFrame = frame.trim();
    if (!trimmedFrame) return;

    const lines = trimmedFrame.split(/\r?\n/);
    let eventName = 'message';
    let dataLine = '';
    for (const line of lines) {
      if (line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        const piece = line.slice(5).trimStart();
        dataLine += (dataLine ? '\n' : '') + piece;
      }
    }

    if (!dataLine) return;
    try {
      const payload = JSON.parse(dataLine);
      if (eventName === 'init') {
        callbacks.onInit?.(payload);
      } else if (eventName === 'status') {
        callbacks.onStatus?.(payload);
      } else if (eventName === 'chunk') {
        const piece = payload.text || '';
        if (piece) {
          accumulatedText += piece;
        }
        callbacks.onChunk(piece);
      } else if (eventName === 'done') {
        receivedTerminalEvent = true;
        callbacks.onDone(payload);
      } else if (eventName === 'error') {
        receivedTerminalEvent = true;
        callbacks.onError({
          ...payload,
          partialContent:
            payload.partialContent ?? (accumulatedText || undefined),
          alreadyStreamed:
            payload.alreadyStreamed ?? accumulatedText.length > 0,
        });
      }
    } catch {
      // Ignore malformed SSE frame
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() || '';
      for (const frame of frames) {
        processFrame(frame);
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      for (const frame of buffer.split(/\r?\n\r?\n/)) {
        processFrame(frame);
      }
    }

    if (!receivedTerminalEvent) {
      callbacks.onError({
        error:
          accumulatedText.length > 0
            ? 'The connection was interrupted mid-response. The partial answer has been kept below—click Retry to generate a complete response.'
            : 'The response stream ended unexpectedly. Please try sending your message again.',
        code: 'STREAM_INTERRUPTED',
        alreadyStreamed: accumulatedText.length > 0,
        partialContent: accumulatedText || undefined,
      });
    }
  } catch (err) {
    if (!receivedTerminalEvent) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        callbacks.onError({ error: 'Request was cancelled.', code: 'ABORTED' });
      } else {
        callbacks.onError({
          error:
            accumulatedText.length > 0
              ? 'Connection interrupted while streaming. The partial answer has been kept below—click Retry to generate a complete response.'
              : 'Connection interrupted while streaming the response. Please try again.',
          code: 'STREAM_READ_ERROR',
          alreadyStreamed: accumulatedText.length > 0,
          partialContent: accumulatedText || undefined,
        });
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Already released
    }
  }
}

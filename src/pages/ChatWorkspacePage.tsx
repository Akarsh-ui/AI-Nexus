import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  History,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BotCharacterIllustration,
  UserAvatarBadge,
} from '../components/characters/BotArtwork.tsx';
import { MarkdownRenderer } from '../components/chat/MarkdownRenderer.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiError, streamSseChat } from '../services/api.ts';
import type {
  ChatbotConfig,
  ChatbotId,
  ChatMessage,
  ConversationSummary,
} from '../types/index.ts';

const MAX_MESSAGE_CHARS = 4000;

interface ChatWorkspacePageProps {
  chatbotId: ChatbotId;
  initialConversationId?: string;
  onBackToDashboard: () => void;
  onSwitchChatbot: (nextId: ChatbotId) => void;
}

export function ChatWorkspacePage({
  chatbotId,
  initialConversationId,
  onBackToDashboard,
  onSwitchChatbot,
}: ChatWorkspacePageProps) {
  const { user, chatbots, health, socket, getBotDisplayName } = useAuth();
  const bot: ChatbotConfig | undefined = chatbots.find((b) => b.id === chatbotId);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    initialConversationId || null
  );
  const [activeTitle, setActiveTitle] = useState<string>('New Conversation');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [retryStatusText, setRetryStatusText] = useState<string | null>(null);
  const [remoteTyping, setRemoteTyping] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const activeStreamAbortRef = useRef<AbortController | null>(null);

  const loadConversations = useCallback(
    async (q?: string) => {
      try {
        const res = await api.listConversations({
          chatbotId,
          q: q?.trim() || undefined,
        });
        setConversations(res.conversations);
      } catch (err) {
        if (err instanceof ApiError) {
          setErrorBanner(err.message);
        }
      }
    },
    [chatbotId]
  );

  const loadConversationDetail = useCallback(async (convId: string) => {
    setLoadingConversation(true);
    try {
      setErrorBanner(null);
      setLastFailedPrompt(null);
      setConfirmDeleteId(null);
      const res = await api.getConversation(convId);
      setActiveConversationId(res.conversation._id);
      setActiveTitle(res.conversation.title);
      setMessages(res.conversation.messages);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorBanner(err.message);
      } else {
        setErrorBanner('Unable to load this conversation.');
      }
    } finally {
      setLoadingConversation(false);
    }
  }, []);

  // Reset state when switching chatbot and abort any active stream
  useEffect(() => {
    activeStreamAbortRef.current?.abort();
    activeStreamAbortRef.current = null;
    setIsStreaming(false);
    setMessages([]);
    setStreamingText('');
    setRetryStatusText(null);
    setErrorBanner(null);
    setLastFailedPrompt(null);
    setConfirmDeleteId(null);
    setEditingConvId(null);
    setActiveTitle('New Conversation');
    setActiveConversationId(initialConversationId || null);
    loadConversations();
    if (initialConversationId) {
      loadConversationDetail(initialConversationId);
    }
    return () => {
      activeStreamAbortRef.current?.abort();
      activeStreamAbortRef.current = null;
    };
  }, [chatbotId, initialConversationId, loadConversations, loadConversationDetail]);

  // Search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      loadConversations(searchQuery);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery, loadConversations]);

  // Socket.io typing awareness
  useEffect(() => {
    if (!socket) return;
    const handleTyping = (payload: { chatbotId: ChatbotId; isTyping: boolean }) => {
      if (payload.chatbotId === chatbotId) {
        setRemoteTyping(payload.isTyping);
      }
    };
    socket.on('chat:typing', handleTyping);
    return () => {
      socket.off('chat:typing', handleTyping);
    };
  }, [socket, chatbotId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, isStreaming]);

  // Auto-resize textarea up to max height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [inputText]);

  const handleNewChat = () => {
    activeStreamAbortRef.current?.abort();
    activeStreamAbortRef.current = null;
    setIsStreaming(false);
    setActiveConversationId(null);
    setActiveTitle('New Conversation');
    setMessages([]);
    setStreamingText('');
    setRetryStatusText(null);
    setErrorBanner(null);
    setLastFailedPrompt(null);
    setConfirmDeleteId(null);
    setMobileHistoryOpen(false);
    textareaRef.current?.focus();
  };

  const handleSendMessage = async (overrideText?: string) => {
    const textToSend = (overrideText ?? inputText).trim();
    if (!textToSend || isStreaming) return;
    if (textToSend.length > MAX_MESSAGE_CHARS) {
      setErrorBanner(`Message cannot exceed ${MAX_MESSAGE_CHARS} characters.`);
      return;
    }

    setErrorBanner(null);
    setLastFailedPrompt(null);
    setRetryStatusText(null);
    setInputText('');

    const optimisticUserMsg: ChatMessage = {
      _id: `temp-user-${Date.now()}`,
      role: 'user',
      content: textToSend,
      timestamp: new Date().toISOString(),
      feedback: null,
      status: 'sent',
    };

    setMessages((prev) => [
      ...prev.filter((m) => !m._id.startsWith('temp-')),
      optimisticUserMsg,
    ]);
    setIsStreaming(true);
    setStreamingText('');

    const controller = new AbortController();
    activeStreamAbortRef.current = controller;
    let resolvedConvId = activeConversationId;

    try {
      await streamSseChat(
        `/api/chat/${chatbotId}`,
        {
          message: textToSend,
          conversationId: activeConversationId || undefined,
        },
        {
          onInit: (data) => {
            resolvedConvId = data.conversationId;
            setActiveConversationId(data.conversationId);
            if (data.title) setActiveTitle(data.title);
          },
          onStatus: (data) => {
            if (data.state === 'retrying') {
              setRetryStatusText(
                data.message || 'AI service is busy. Retrying automatically...'
              );
            }
          },
          onChunk: (chunk) => {
            setRetryStatusText(null);
            setStreamingText((prev) => prev + chunk);
          },
          onDone: (data) => {
            setIsStreaming(false);
            setRemoteTyping(false);
            setRetryStatusText(null);
            setStreamingText('');
            setLastFailedPrompt(null);
            setActiveConversationId(data.conversationId);
            if (data.title) setActiveTitle(data.title);

            setMessages((prev) => {
              const withoutTemp = prev.filter(
                (m) => !m._id.startsWith('temp-')
              );
              const nextMsgs = [...withoutTemp];
              if (data.userMessage) nextMsgs.push(data.userMessage);
              nextMsgs.push(data.assistantMessage);
              return nextMsgs;
            });

            loadConversations(searchQuery);
          },
          onError: (err) => {
            setIsStreaming(false);
            setRemoteTyping(false);
            setRetryStatusText(null);
            setStreamingText('');
            if (err.code === 'ABORTED') {
              setMessages((prev) =>
                prev.filter((m) => !m._id.startsWith('temp-'))
              );
              return;
            }

            setErrorBanner(
              err.error ||
                'Unable to reach the AI assistant right now. Please try again.'
            );
            setLastFailedPrompt(textToSend);

            if (err.alreadyStreamed && err.partialContent?.trim()) {
              const partialAssistantMsg: ChatMessage = {
                _id: `temp-partial-${Date.now()}`,
                role: 'assistant',
                content: err.partialContent,
                timestamp: new Date().toISOString(),
                feedback: null,
                status: 'error',
              };
              setMessages((prev) => [
                ...prev.filter(
                  (m) =>
                    m._id === optimisticUserMsg._id || !m._id.startsWith('temp-')
                ),
                partialAssistantMsg,
              ]);
            } else {
              setMessages((prev) =>
                prev.filter((m) => m._id !== optimisticUserMsg._id)
              );
              setInputText((current) => (current.trim() ? current : textToSend));
            }

            if (err.discardedEmptyConversation) {
              setActiveConversationId(null);
              setActiveTitle('New Conversation');
            } else if (resolvedConvId && !activeConversationId) {
              setActiveConversationId(resolvedConvId);
            }
          },
        },
        controller.signal
      );
    } finally {
      if (activeStreamAbortRef.current === controller) {
        activeStreamAbortRef.current = null;
      }
      setIsStreaming(false);
      setRemoteTyping(false);
      setRetryStatusText(null);
    }
  };

  const handleRegenerate = async (messageId: string) => {
    if (isStreaming || messageId.startsWith('temp-')) return;
    setErrorBanner(null);
    setLastFailedPrompt(null);
    setRetryStatusText(null);
    setIsStreaming(true);
    setStreamingText('');

    const controller = new AbortController();
    activeStreamAbortRef.current = controller;

    try {
      await streamSseChat(
        `/api/messages/${messageId}/regenerate`,
        {},
        {
          onStatus: (data) => {
            if (data.state === 'retrying') {
              setRetryStatusText(
                data.message || 'AI service is busy. Retrying automatically...'
              );
            }
          },
          onChunk: (chunk) => {
            setRetryStatusText(null);
            setStreamingText((prev) => prev + chunk);
          },
          onDone: (data) => {
            setIsStreaming(false);
            setRemoteTyping(false);
            setRetryStatusText(null);
            setStreamingText('');
            setMessages((prev) =>
              prev.map((m) => (m._id === messageId ? data.assistantMessage : m))
            );
            loadConversations(searchQuery);
          },
          onError: (err) => {
            setIsStreaming(false);
            setRemoteTyping(false);
            setRetryStatusText(null);
            setStreamingText('');
            if (err.code !== 'ABORTED') {
              setErrorBanner(
                err.error || 'Unable to regenerate the AI response right now.'
              );
            }
          },
        },
        controller.signal
      );
    } finally {
      if (activeStreamAbortRef.current === controller) {
        activeStreamAbortRef.current = null;
      }
      setIsStreaming(false);
      setRemoteTyping(false);
      setRetryStatusText(null);
    }
  };

  const handleFeedback = async (
    messageId: string,
    target: 'like' | 'dislike'
  ) => {
    if (messageId.startsWith('temp-')) return;
    const currentMsg = messages.find((m) => m._id === messageId);
    const nextFeedback = currentMsg?.feedback === target ? null : target;

    setMessages((prev) =>
      prev.map((m) =>
        m._id === messageId ? { ...m, feedback: nextFeedback } : m
      )
    );

    try {
      await api.submitFeedback(messageId, nextFeedback);
    } catch {
      // Revert on failure
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId ? { ...m, feedback: currentMsg?.feedback || null } : m
        )
      );
    }
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await api.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c._id !== id));
      setConfirmDeleteId(null);
      if (activeConversationId === id) {
        handleNewChat();
      }
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to delete conversation.'
      );
    }
  };

  const handleSaveRename = async (id: string) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) return;
    try {
      await api.renameConversation(id, trimmed);
      setConversations((prev) =>
        prev.map((c) => (c._id === id ? { ...c, title: trimmed } : c))
      );
      if (activeConversationId === id) {
        setActiveTitle(trimmed);
      }
      setEditingConvId(null);
    } catch (err) {
      if (err instanceof ApiError) setErrorBanner(err.message);
    }
  };

  if (!bot) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm">Loading AI companion...</p>
      </div>
    );
  }

  const displayName = getBotDisplayName(bot);
  const showFeedback = user?.preferences?.showFeedbackButtons ?? true;
  const fontSize = user?.preferences?.fontSize || 'medium';
  const aiNeedsSetup = Boolean(health && !health.aiConfigured);

  const historySidebarBody = (
    <div className="flex flex-col h-full">
      {/* Bot Identity Banner */}
      <div
        className="p-4 border-b border-indigo-950/10 dark:border-white/10"
        style={{
          background: `radial-gradient(circle at top left, ${bot.accentColors.glow}, transparent 75%)`,
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-violet-100/85 hover:text-violet-600 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Universe</span>
          </button>
          <span
            className={`text-[11px] font-medium ${
              aiNeedsSetup
                ? 'text-amber-600 dark:text-amber-300'
                : 'text-slate-600 dark:text-violet-200/80'
            }`}
          >
            {aiNeedsSetup ? 'AI Setup Needed' : 'Topic-Focused AI'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/15 dark:bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <BotCharacterIllustration
              chatbotId={bot.id}
              className="w-10 h-10"
              animate={false}
            />
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base truncate">
              {displayName}
            </h2>
            <p className="text-[11px] text-slate-600 dark:text-violet-200/75 truncate">
              {bot.tagline}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleNewChat}
          className={`mt-4 w-full py-2.5 px-3.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r ${bot.accentColors.gradient} shadow-md hover:brightness-110 transition-all inline-flex items-center justify-center gap-2 cursor-pointer`}
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Search History */}
      <div className="p-3 border-b border-indigo-950/10 dark:border-white/10">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${displayName} chats...`}
            className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-indigo-950/5 dark:bg-white/5 border border-indigo-950/10 dark:border-white/10 focus:outline-none focus:border-violet-400"
          />
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        {conversations.length === 0 ? (
          <div className="text-center py-8 px-3 text-xs text-slate-500 dark:text-violet-200/60 leading-relaxed">
            {searchQuery.trim()
              ? `No ${displayName} chats match "${searchQuery.trim()}".`
              : `No saved chats with ${displayName} yet. Start a conversation!`}
          </div>
        ) : (
          conversations.map((conv) => {
            const isSelected = conv._id === activeConversationId;
            return (
              <div
                key={conv._id}
                className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs transition-all ${
                  isSelected
                    ? 'bg-violet-500/15 dark:bg-white/12 text-slate-900 dark:text-white font-semibold'
                    : 'hover:bg-indigo-950/5 dark:hover:bg-white/5 text-slate-700 dark:text-violet-200/80'
                }`}
              >
                {editingConvId === conv._id ? (
                  <div className="flex items-center gap-1 w-full">
                    <input
                      type="text"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveRename(conv._id);
                        if (e.key === 'Escape') setEditingConvId(null);
                      }}
                      autoFocus
                      className="flex-1 min-w-0 px-2 py-1 rounded bg-white dark:bg-[#1B123A] border border-violet-400 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveRename(conv._id)}
                      aria-label="Save title"
                      className="p-1 text-emerald-600 dark:text-emerald-400 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingConvId(null)}
                      aria-label="Cancel rename"
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : confirmDeleteId === conv._id ? (
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="text-[11px] font-medium text-rose-600 dark:text-rose-300 truncate">
                      Delete chat?
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDeleteConversation(conv._id)}
                        className="px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded-md border border-indigo-950/15 dark:border-white/15 text-[11px] hover:bg-indigo-950/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        loadConversationDetail(conv._id);
                        setMobileHistoryOpen(false);
                      }}
                      className="flex-1 min-w-0 text-left truncate cursor-pointer"
                    >
                      {conv.title}
                    </button>
                    <div className="flex items-center gap-0.5 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setEditingConvId(conv._id);
                          setEditingTitle(conv.title);
                        }}
                        aria-label="Rename conversation"
                        className="p-1 rounded hover:bg-indigo-950/10 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingConvId(null);
                          setConfirmDeleteId(conv._id);
                        }}
                        aria-label="Delete conversation"
                        className="p-1 rounded hover:bg-rose-500/20 text-slate-500 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Quick Bot Switcher at bottom */}
      <div className="p-3 border-t border-indigo-950/10 dark:border-white/10">
        <p className="text-[11px] font-medium text-slate-500 dark:text-violet-200/60 mb-2">
          Switch Expert
        </p>
        <div className="grid grid-cols-5 gap-1.5">
          {chatbots.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onSwitchChatbot(b.id)}
              title={getBotDisplayName(b)}
              className={`p-1.5 rounded-xl border transition-all flex items-center justify-center cursor-pointer ${
                b.id === chatbotId
                  ? 'border-violet-400 bg-violet-500/20'
                  : 'border-transparent hover:bg-white/10 opacity-70 hover:opacity-100'
              }`}
            >
              <BotCharacterIllustration
                chatbotId={b.id}
                className="w-7 h-7"
                animate={false}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden relative">
      {/* Left Conversation Panel (Desktop) */}
      <aside className="hidden lg:flex w-72 shrink-0 flex-col border-r border-indigo-950/10 dark:border-white/10 bg-white/65 dark:bg-[#120B2B]/75 backdrop-blur-xl">
        {historySidebarBody}
      </aside>

      {/* Mobile History Drawer */}
      <AnimatePresence>
        {mobileHistoryOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              onClick={() => setMobileHistoryOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-[#120B2B] border-r border-white/15 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(false)}
                aria-label="Close history drawer"
                className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-600 dark:text-violet-200 hover:bg-indigo-950/10 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              {historySidebarBody}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Chat Subheader */}
        <div className="h-14 shrink-0 px-4 sm:px-6 border-b border-indigo-950/10 dark:border-white/10 bg-white/55 dark:bg-[#0F0825]/65 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              aria-label="Open chat history"
              className="lg:hidden p-2 rounded-xl border border-indigo-950/10 dark:border-white/15 bg-white/60 dark:bg-white/5 cursor-pointer"
            >
              <History className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="font-display font-bold text-sm truncate">
                {activeTitle}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-violet-200/70 truncate">
                {displayName} · {bot.specialization}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-indigo-950/15 dark:border-white/15 hover:bg-indigo-950/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Chat</span>
          </button>
        </div>

        {/* Error Alert with Retry */}
        {errorBanner && (
          <div className="mx-4 sm:mx-6 mt-3 flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-800 dark:text-rose-200 text-xs sm:text-sm">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span className="leading-snug">{errorBanner}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {lastFailedPrompt && !isStreaming && (
                <button
                  type="button"
                  onClick={() => handleSendMessage(lastFailedPrompt)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setErrorBanner(null);
                  setLastFailedPrompt(null);
                }}
                aria-label="Dismiss error"
                className="p-1 rounded-lg hover:bg-rose-500/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Messages Viewport */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-5">
          {loadingConversation ? (
            <div className="max-w-3xl mx-auto space-y-4 py-6">
              <div className="h-14 w-2/3 ml-auto rounded-2xl bg-indigo-950/5 dark:bg-white/5 animate-pulse" />
              <div className="h-28 w-4/5 rounded-2xl bg-indigo-950/5 dark:bg-white/5 animate-pulse" />
              <div className="h-14 w-1/2 ml-auto rounded-2xl bg-indigo-950/5 dark:bg-white/5 animate-pulse" />
            </div>
          ) : messages.length === 0 && !isStreaming ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-2xl mx-auto my-4 rounded-3xl p-6 sm:p-8 bg-white/85 dark:bg-[#171036]/85 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 text-center space-y-5 shadow-lg"
            >
              <div className="flex justify-center">
                <BotCharacterIllustration chatbotId={bot.id} className="w-32 h-32" />
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-bold">{displayName}</h2>
                <p className="text-sm sm:text-base text-slate-700 dark:text-violet-100/85 max-w-lg mx-auto leading-relaxed">
                  {bot.welcomeMessage}
                </p>
              </div>

              <div className="pt-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-violet-200/70 mb-3">
                  Try asking:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                  {bot.suggestedPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSendMessage(prompt)}
                      className="p-3 rounded-xl text-xs sm:text-sm font-medium bg-indigo-950/5 dark:bg-white/[0.06] border border-indigo-950/10 dark:border-white/10 hover:border-violet-400/60 hover:bg-violet-500/10 transition-all cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-violet-200/60 pt-1">
                Specialization: {bot.allowedTopics.slice(0, 5).join(' · ')}
              </p>
            </motion.div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-5">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const timeStr = new Date(msg.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <motion.div
                    key={msg._id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22 }}
                    className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="w-9 h-9 rounded-xl bg-white/10 border border-indigo-950/10 dark:border-white/15 flex items-center justify-center shrink-0 mt-1">
                        <BotCharacterIllustration
                          chatbotId={bot.id}
                          className="w-7 h-7"
                          animate={false}
                        />
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] sm:max-w-[78%] space-y-1.5 ${
                        isUser ? 'items-end flex flex-col' : ''
                      }`}
                    >
                      <div
                        className={`rounded-2xl px-4 py-3 ${
                          isUser
                            ? `text-white bg-gradient-to-r ${bot.accentColors.gradient} shadow-md`
                            : 'bg-white/85 dark:bg-[#19123A]/85 border border-indigo-950/10 dark:border-white/12 shadow-sm'
                        }`}
                      >
                        {!isUser && msg.isOutOfScope && (
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-300 mb-2 pb-1.5 border-b border-amber-500/20">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>Topic outside {displayName}&apos;s specialization</span>
                          </div>
                        )}

                        {isUser ? (
                          <p className="text-sm sm:text-[15px] whitespace-pre-wrap leading-relaxed">
                            {msg.content}
                          </p>
                        ) : (
                          <MarkdownRenderer
                            content={msg.content}
                            fontSize={fontSize}
                          />
                        )}
                      </div>

                      <div className="flex items-center gap-3 px-1 text-[11px] text-slate-500 dark:text-violet-200/60">
                        <span className="font-mono tabular-nums">{timeStr}</span>

                        {!isUser && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg._id, msg.content)}
                              title="Copy response"
                              className="p-1 rounded hover:bg-indigo-950/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                            >
                              {copiedId === msg._id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>

                            {showFeedback && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleFeedback(msg._id, 'like')}
                                  title="Helpful"
                                  className={`p-1 rounded hover:bg-indigo-950/10 dark:hover:bg-white/10 transition-colors cursor-pointer ${
                                    msg.feedback === 'like' ? 'text-emerald-500' : ''
                                  }`}
                                >
                                  <ThumbsUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleFeedback(msg._id, 'dislike')}
                                  title="Needs improvement"
                                  className={`p-1 rounded hover:bg-indigo-950/10 dark:hover:bg-white/10 transition-colors cursor-pointer ${
                                    msg.feedback === 'dislike' ? 'text-rose-500' : ''
                                  }`}
                                >
                                  <ThumbsDown className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => handleRegenerate(msg._id)}
                              disabled={isStreaming}
                              title="Regenerate response"
                              className="p-1 rounded hover:bg-indigo-950/10 dark:hover:bg-white/10 transition-colors disabled:opacity-40 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {isUser && user && (
                      <UserAvatarBadge
                        profileImage={user.profileImage}
                        name={user.name}
                        sizeClass="w-8 h-8 text-xs mt-1"
                      />
                    )}
                  </motion.div>
                );
              })}

              {/* Streaming / Typing Assistant Message */}
              {(isStreaming || remoteTyping) && (
                <div className="flex gap-3 justify-start">
                  <div className="w-9 h-9 rounded-xl bg-white/10 border border-indigo-950/10 dark:border-white/15 flex items-center justify-center shrink-0 mt-1">
                    <BotCharacterIllustration
                      chatbotId={bot.id}
                      className="w-7 h-7"
                      animate
                    />
                  </div>
                  <div className="max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 bg-white/85 dark:bg-[#19123A]/85 border border-indigo-950/10 dark:border-white/12">
                    {streamingText ? (
                      <MarkdownRenderer
                        content={streamingText}
                        fontSize={fontSize}
                      />
                    ) : (
                      <div className="flex items-center gap-2 py-1.5">
                        <div className="flex items-center gap-1.5">
                          <motion.span
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{ duration: 1, repeat: Infinity, delay: 0 }}
                            className="w-2 h-2 rounded-full bg-violet-400"
                          />
                          <motion.span
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{ duration: 1, repeat: Infinity, delay: 0.2 }}
                            className="w-2 h-2 rounded-full bg-violet-400"
                          />
                          <motion.span
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{ duration: 1, repeat: Infinity, delay: 0.4 }}
                            className="w-2 h-2 rounded-full bg-violet-400"
                          />
                        </div>
                        {retryStatusText && (
                          <span className="text-xs text-slate-500 dark:text-violet-200/75">
                            {retryStatusText}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Floating Chat Input */}
        <div className="shrink-0 px-4 sm:px-6 pb-4 pt-2">
          <div className="max-w-3xl mx-auto rounded-2xl p-2 bg-white/90 dark:bg-[#19123C]/90 backdrop-blur-xl border border-indigo-950/15 dark:border-white/15 shadow-lg transition-shadow focus-within:ring-2 focus-within:ring-violet-500/40">
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                maxLength={MAX_MESSAGE_CHARS}
                disabled={isStreaming}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={`Ask ${displayName} about ${bot.specialization.toLowerCase()}...`}
                className="flex-1 resize-none bg-transparent px-3 py-2.5 text-sm leading-relaxed focus:outline-none max-h-36 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => handleSendMessage()}
                disabled={isStreaming || !inputText.trim()}
                aria-label="Send message"
                className={`p-3 rounded-xl text-white bg-gradient-to-r ${bot.accentColors.gradient} shadow-md hover:brightness-110 disabled:opacity-45 transition-all shrink-0 cursor-pointer`}
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between px-3 pt-1 pb-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span>Enter to send · Shift+Enter for new line</span>
              <span className="font-mono tabular-nums">
                {inputText.length}/{MAX_MESSAGE_CHARS}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

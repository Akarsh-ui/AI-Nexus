import {
  AlertCircle,
  ArrowRight,
  Check,
  Heart,
  MessageSquare,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BotCharacterIllustration } from '../components/characters/BotArtwork.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiError } from '../services/api.ts';
import type { ChatbotId, ConversationSummary } from '../types/index.ts';

interface ChatsArchivePageProps {
  mode: 'my-chats' | 'favorites';
  onOpenChat: (chatbotId: ChatbotId, conversationId?: string) => void;
}

export function ChatsArchivePage({
  mode,
  onOpenChat,
}: ChatsArchivePageProps) {
  const { user, chatbots, toggleFavoriteBot, getBotDisplayName } = useAuth();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [filterBot, setFilterBot] = useState<ChatbotId | 'all'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listConversations({
        chatbotId: filterBot === 'all' ? undefined : filterBot,
        q: search.trim() || undefined,
      });
      setConversations(res.conversations);
    } catch (err) {
      setConversations([]);
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load saved conversations.'
      );
    } finally {
      setLoading(false);
    }
  }, [filterBot, search]);

  useEffect(() => {
    const t = setTimeout(fetchList, 180);
    return () => clearTimeout(t);
  }, [fetchList]);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      await api.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c._id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete conversation.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const favoriteIds = user?.favorites || [];
  const favoriteBots = chatbots.filter((b) => favoriteIds.includes(b.id));

  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">
          {mode === 'favorites' ? 'Favorite AI Experts' : 'My Conversations'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-violet-200/75 mt-1">
          {mode === 'favorites'
            ? 'Quick access to the specialized AI companions you starred.'
            : 'Search, filter, and resume any saved conversation across AI Nexus.'}
        </p>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-rose-500/12 border border-rose-500/30 text-rose-700 dark:text-rose-200 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="p-1 rounded-lg hover:bg-rose-500/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {mode === 'favorites' && (
        <section className="space-y-4">
          {favoriteBots.length === 0 ? (
            <div className="rounded-2xl p-8 text-center bg-white/75 dark:bg-[#171033]/75 border border-indigo-950/10 dark:border-white/12">
              <Heart className="w-8 h-8 mx-auto text-pink-400 mb-3" />
              <h2 className="font-display text-lg font-bold">No Favorites Yet</h2>
              <p className="text-sm text-slate-600 dark:text-violet-200/70 mt-1 max-w-md mx-auto">
                Tap the heart icon on any AI expert card in the Dashboard to pin your go-to companions here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {favoriteBots.map((bot) => (
                <div
                  key={bot.id}
                  className="rounded-3xl p-5 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/15 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <BotCharacterIllustration
                        chatbotId={bot.id}
                        className="w-14 h-14"
                      />
                      <div>
                        <h3 className="font-display font-bold text-base">
                          {getBotDisplayName(bot)}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-violet-200/70">
                          {bot.specialization}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFavoriteBot(bot.id)}
                      className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                    >
                      <Heart className="w-4 h-4 fill-pink-500 text-pink-500" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-violet-100/70 mt-3">
                    {bot.description}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenChat(bot.id)}
                    className={`mt-4 w-full py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r ${bot.accentColors.gradient} inline-flex items-center justify-center gap-1.5 cursor-pointer`}
                  >
                    <span>Start Chat</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Search & Filter Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversation titles or messages..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/75 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 text-sm focus:outline-none focus:border-violet-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilterBot('all')}
            className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
              filterBot === 'all'
                ? 'bg-violet-600 text-white'
                : 'bg-white/60 dark:bg-white/5 text-slate-600 dark:text-violet-200/75'
            }`}
          >
            All Experts
          </button>
          {chatbots.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setFilterBot(b.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                filterBot === b.id
                  ? 'bg-violet-600 text-white'
                  : 'bg-white/60 dark:bg-white/5 text-slate-600 dark:text-violet-200/75'
              }`}
            >
              {getBotDisplayName(b)}
            </button>
          ))}
        </div>
      </div>

      {/* Conversations Table/Grid */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 rounded-2xl bg-white/40 dark:bg-white/5 animate-pulse"
            />
          ))}
        </div>
      ) : conversations.length === 0 ? (
        <div className="rounded-2xl p-8 text-center bg-white/70 dark:bg-[#171033]/70 border border-indigo-950/10 dark:border-white/10">
          <MessageSquare className="w-8 h-8 mx-auto text-violet-400 mb-3" />
          <p className="font-display font-semibold">No matching conversations</p>
          <p className="text-xs text-slate-500 dark:text-violet-200/70 mt-1">
            Start chatting with any expert on the Dashboard to build your history.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {conversations.map((conv) => {
            const bot = chatbots.find((b) => b.id === conv.chatbotId);
            return (
              <div
                key={conv._id}
                className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-white/80 dark:bg-[#171036]/80 backdrop-blur-lg border border-indigo-950/10 dark:border-white/12 hover:border-violet-400/50 transition-all"
              >
                <button
                  type="button"
                  onClick={() => onOpenChat(conv.chatbotId, conv._id)}
                  className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <BotCharacterIllustration
                    chatbotId={conv.chatbotId}
                    className="w-11 h-11 shrink-0"
                    animate={false}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-violet-300/80">
                      <span className="font-semibold">
                        {bot ? getBotDisplayName(bot) : conv.chatbotId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {conv.messageCount} messages
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(conv.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-sm sm:text-base truncate mt-0.5">
                      {conv.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-violet-200/65 truncate mt-0.5">
                      {conv.lastMessagePreview || 'Empty conversation'}
                    </p>
                  </div>
                </button>

                {confirmDeleteId === conv._id ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={deletingId === conv._id}
                      onClick={() => handleDelete(conv._id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-indigo-950/15 dark:border-white/15 hover:bg-indigo-950/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(conv._id)}
                    aria-label="Delete conversation"
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

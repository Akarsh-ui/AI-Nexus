import { ArrowRight, Heart, MessageSquare } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { BotCharacterIllustration } from '../components/characters/BotArtwork.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api } from '../services/api.ts';
import type { ChatbotConfig, ChatbotId, ConversationSummary } from '../types/index.ts';

interface TiltCardProps {
  bot: ChatbotConfig;
  displayName: string;
  statusLabel: string;
  statusNeedsSetup?: boolean;
  isFavorite: boolean;
  index: number;
  onSelect: () => void;
  onToggleFavorite: () => void;
}

function InteractiveBotCard({
  bot,
  displayName,
  statusLabel,
  statusNeedsSetup,
  isFavorite,
  index,
  onSelect,
  onToggleFavorite,
}: TiltCardProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [hovered, setHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 8, ry: x * 8 });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
    setHovered(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.07 }}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(${hovered ? -5 : 0}px)`,
        transition: hovered ? 'transform 120ms ease-out' : 'transform 260ms ease-out',
        boxShadow: hovered
          ? `0 18px 38px -14px ${bot.accentColors.glow}`
          : `0 10px 26px -16px ${bot.accentColors.glow}`,
      }}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={handleMouseLeave}
      className="relative h-full flex flex-col justify-between rounded-3xl p-5 bg-white/85 dark:bg-[#171036]/85 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 overflow-hidden"
    >
      {/* Top Accent Strip */}
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${bot.accentColors.gradient}`}
      />

      {/* Top Row: Specialization label & Favorite toggle */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <span
          className={`text-[11px] font-medium truncate ${
            statusNeedsSetup
              ? 'text-amber-600 dark:text-amber-300'
              : 'text-slate-600 dark:text-violet-200/80'
          }`}
        >
          {statusLabel}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          aria-label={isFavorite ? `Remove ${displayName} from favorites` : `Favorite ${displayName}`}
          className="p-1.5 rounded-lg hover:bg-indigo-950/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isFavorite
                ? 'fill-pink-500 text-pink-500'
                : 'text-slate-400 hover:text-pink-400'
            }`}
          />
        </button>
      </div>

      {/* Character Art */}
      <div className="my-3 flex flex-col items-center">
        <div
          className="relative flex items-center justify-center w-32 h-32 rounded-full"
          style={{
            background: `radial-gradient(circle, ${bot.accentColors.glow} 0%, transparent 70%)`,
          }}
        >
          <BotCharacterIllustration chatbotId={bot.id} className="w-28 h-28" />
        </div>
      </div>

      {/* Copy */}
      <div className="text-center space-y-1.5 flex-1">
        <h3 className="font-display text-xl font-bold tracking-tight">
          {displayName}
        </h3>
        <p className="text-xs font-semibold text-slate-600 dark:text-violet-200/80">
          {bot.specialization}
        </p>
        <p className="text-xs text-slate-500 dark:text-violet-100/65 leading-relaxed pt-1">
          {bot.description}
        </p>
      </div>

      {/* Action Button */}
      <button
        type="button"
        onClick={onSelect}
        className={`mt-5 w-full py-3 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r ${bot.accentColors.gradient} shadow-lg hover:brightness-110 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap`}
      >
        <span>Chat Now</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </motion.div>
  );
}

interface DashboardPageProps {
  onSelectBot: (botId: ChatbotId, conversationId?: string) => void;
}

export function DashboardPage({ onSelectBot }: DashboardPageProps) {
  const { user, chatbots, health, toggleFavoriteBot, getBotDisplayName } = useAuth();
  const [recentChats, setRecentChats] = useState<ConversationSummary[]>([]);

  useEffect(() => {
    let active = true;
    api
      .listConversations()
      .then((res) => {
        if (active) setRecentChats(res.conversations.slice(0, 4));
      })
      .catch(() => {
        // Ignore if DB disconnected
      });
    return () => {
      active = false;
    };
  }, []);

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'Explorer';
  const aiNeedsSetup = Boolean(health && !health.aiConfigured);
  const statusLabel = aiNeedsSetup ? 'AI Setup Needed' : 'Specialized AI';

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 space-y-10">
      {/* Welcome Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="text-center max-w-2xl mx-auto space-y-2"
      >
        <p className="text-xs sm:text-sm font-semibold text-violet-600 dark:text-amber-300">
          AI Expert Universe · {firstName}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
          Welcome Back, {firstName}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-violet-200/75">
          Choose your AI expert and start a conversation.
        </p>
      </motion.div>

      {/* Five Interactive Chatbot Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5 items-stretch">
        {chatbots.map((bot, idx) => (
          <InteractiveBotCard
            key={bot.id}
            bot={bot}
            displayName={getBotDisplayName(bot)}
            statusLabel={statusLabel}
            statusNeedsSetup={aiNeedsSetup}
            isFavorite={(user?.favorites || []).includes(bot.id)}
            index={idx}
            onSelect={() => onSelectBot(bot.id)}
            onToggleFavorite={() => toggleFavoriteBot(bot.id)}
          />
        ))}
      </div>

      {/* Recent Conversations Quick Resume */}
      {recentChats.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">
              Continue Where You Left Off
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentChats.map((chat) => {
              const bot = chatbots.find((b) => b.id === chat.chatbotId);
              return (
                <button
                  key={chat._id}
                  type="button"
                  onClick={() => onSelectBot(chat.chatbotId, chat._id)}
                  className="text-left p-4 rounded-2xl bg-white/75 dark:bg-[#171033]/75 backdrop-blur-lg border border-indigo-950/10 dark:border-white/10 hover:border-violet-400/50 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-violet-300/80 mb-1.5">
                    <span className="font-semibold">
                      {bot ? getBotDisplayName(bot) : chat.chatbotId}
                    </span>
                    <span className="font-mono tabular-nums">
                      {chat.messageCount} msgs
                    </span>
                  </div>
                  <p className="font-semibold text-sm truncate group-hover:text-violet-600 dark:group-hover:text-white">
                    {chat.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-violet-200/60 truncate mt-1 flex items-center gap-1.5">
                    <MessageSquare className="w-3 h-3 shrink-0" />
                    <span>{chat.lastMessagePreview || 'Open conversation'}</span>
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

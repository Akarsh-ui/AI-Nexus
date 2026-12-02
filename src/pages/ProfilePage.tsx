import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Edit3,
  Heart,
  Loader2,
  Mail,
  MessageSquare,
  Save,
  Shield,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  AVATAR_PRESETS,
  BotCharacterIllustration,
  UserAvatarBadge,
} from '../components/characters/BotArtwork.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiError } from '../services/api.ts';
import type { ChatbotId, UserActivityData } from '../types/index.ts';

interface ProfilePageProps {
  onOpenChat: (botId: ChatbotId, conversationId?: string) => void;
}

function formatJoinedDate(dateStr?: string): string {
  if (!dateStr) return 'Unavailable';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 'Unavailable';
  return d.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function ProfilePage({ onOpenChat }: ProfilePageProps) {
  const { user, chatbots, updatePreferences, getBotDisplayName } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [profileImage, setProfileImage] = useState(
    user?.profileImage || 'cosmic-explorer'
  );
  const [customUrl, setCustomUrl] = useState(
    user?.profileImage && /^https?:\/\//i.test(user.profileImage)
      ? user.profileImage
      : ''
  );

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [activity, setActivity] = useState<UserActivityData | null>(null);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);

  const syncFormFromUser = useCallback(() => {
    if (!user) return;
    setName(user.name || '');
    setBio(user.bio || '');
    const img = user.profileImage || 'cosmic-explorer';
    if (/^https?:\/\//i.test(img)) {
      setCustomUrl(img);
      setProfileImage('cosmic-explorer');
    } else {
      setCustomUrl('');
      setProfileImage(img);
    }
  }, [user]);

  useEffect(() => {
    if (!isEditing) {
      syncFormFromUser();
    }
  }, [isEditing, syncFormFromUser]);

  const loadActivity = useCallback(async () => {
    setActivityLoading(true);
    setActivityError(null);
    try {
      const res = await api.getProfileActivity();
      setActivity(res.activity);
    } catch (err) {
      setActivityError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load your activity overview.'
      );
    } finally {
      setActivityLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  if (!user) return null;

  const activeAvatarPreview = customUrl.trim() || profileImage;
  const roleLabel = user.role === 'admin' ? 'Administrator' : 'User';
  const joinedLabel = formatJoinedDate(user.createdAt);

  const mostUsedBotConfig = activity?.mostUsedChatbot
    ? chatbots.find((b) => b.id === activity.mostUsedChatbot?.id)
    : undefined;
  const mostUsedBotLabel = activity?.mostUsedChatbot
    ? mostUsedBotConfig
      ? getBotDisplayName(mostUsedBotConfig)
      : activity.mostUsedChatbot.name
    : null;

  const handleStartEditing = () => {
    syncFormFromUser();
    setStatusMsg(null);
    setIsEditing(true);
  };

  const handleCancelEditing = () => {
    syncFormFromUser();
    setIsEditing(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    const trimmedName = name.trim();
    const trimmedBio = bio.trim();
    const trimmedUrl = customUrl.trim();

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setStatusMsg({
        type: 'error',
        text: 'Full name must be between 2 and 80 characters.',
      });
      return;
    }

    if (trimmedBio.length > 240) {
      setStatusMsg({
        type: 'error',
        text: 'Personal bio cannot exceed 240 characters.',
      });
      return;
    }

    if (trimmedUrl && !/^https?:\/\/.+/i.test(trimmedUrl)) {
      setStatusMsg({
        type: 'error',
        text: 'Custom avatar URL must start with http:// or https://.',
      });
      return;
    }

    setSaving(true);
    try {
      await updatePreferences({
        name: trimmedName,
        bio: trimmedBio,
        profileImage: trimmedUrl || profileImage,
      });
      setIsEditing(false);
      setStatusMsg({
        type: 'success',
        text: 'Your profile details have been updated.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text:
          err instanceof ApiError
            ? err.message
            : 'Unable to save profile changes.',
      });
    } finally {
      setSaving(false);
    }
  };

  const defaultBotId: ChatbotId =
    user.preferences?.preferredChatbot || 'studysphere';

  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 space-y-8">
      {/* Page Heading */}
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
          Profile
        </h1>
        <p className="text-sm text-slate-600 dark:text-violet-200/75 mt-1">
          Your personal account identity, details, and AI Nexus activity.
        </p>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`flex items-center gap-2.5 p-3.5 rounded-2xl text-sm border ${
            statusMsg.type === 'success'
              ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-200'
              : 'bg-rose-500/12 border-rose-500/30 text-rose-700 dark:text-rose-200'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* A. Profile Overview */}
      <section className="rounded-3xl p-6 sm:p-7 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
            <UserAvatarBadge
              profileImage={isEditing ? activeAvatarPreview : user.profileImage}
              name={isEditing ? name : user.name}
              sizeClass="w-18 h-18 sm:w-20 sm:h-20 text-xl"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-bold truncate">
                  {user.name}
                </h2>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 dark:text-violet-300">
                  <Shield className="w-3.5 h-3.5" />
                  <span>{roleLabel}</span>
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-violet-200/80 truncate flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 shrink-0 opacity-75" />
                <span className="truncate">{user.email}</span>
              </p>
              <p className="text-xs text-slate-500 dark:text-violet-200/65 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 shrink-0 opacity-75" />
                <span>Joined {joinedLabel}</span>
              </p>
              {user.bio && !isEditing && (
                <p className="text-xs sm:text-sm text-slate-600 dark:text-violet-100/80 pt-1.5 max-w-xl leading-relaxed">
                  {user.bio}
                </p>
              )}
            </div>
          </div>

          {!isEditing && (
            <button
              type="button"
              onClick={handleStartEditing}
              className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 shadow-md hover:brightness-110 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              <span>Edit Profile</span>
            </button>
          )}
        </div>
      </section>

      {/* B. Personal Information */}
      <section className="rounded-3xl p-6 sm:p-7 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold">
              Personal Information
            </h2>
            <p className="text-xs text-slate-500 dark:text-violet-200/70 mt-0.5">
              {isEditing
                ? 'Update your public display name, bio, and profile avatar.'
                : 'Your registered account details stored with AI Nexus.'}
            </p>
          </div>
          {isEditing && (
            <button
              type="button"
              onClick={handleCancelEditing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-indigo-950/15 dark:border-white/15 hover:bg-indigo-950/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
          )}
        </div>

        {!isEditing ? (
          <dl className="divide-y divide-indigo-950/10 dark:divide-white/10 text-sm">
            <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 items-baseline">
              <dt className="text-xs font-semibold text-slate-500 dark:text-violet-200/65 flex items-center gap-2">
                <UserIcon className="w-3.5 h-3.5" />
                <span>Full Name</span>
              </dt>
              <dd className="sm:col-span-2 font-medium">{user.name}</dd>
            </div>

            <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 items-baseline">
              <dt className="text-xs font-semibold text-slate-500 dark:text-violet-200/65 flex items-center gap-2">
                <Mail className="w-3.5 h-3.5" />
                <span>Email Address</span>
              </dt>
              <dd className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium break-all">{user.email}</span>
                <span className="text-[11px] text-slate-500 dark:text-violet-200/60">
                  Verified account email
                </span>
              </dd>
            </div>

            <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 items-baseline">
              <dt className="text-xs font-semibold text-slate-500 dark:text-violet-200/65 flex items-center gap-2">
                <Shield className="w-3.5 h-3.5" />
                <span>Account Role</span>
              </dt>
              <dd className="sm:col-span-2 font-medium">{roleLabel}</dd>
            </div>

            <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 items-baseline">
              <dt className="text-xs font-semibold text-slate-500 dark:text-violet-200/65 flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5" />
                <span>Joined Date</span>
              </dt>
              <dd className="sm:col-span-2 font-medium">{joinedLabel}</dd>
            </div>

            <div className="pt-3.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 items-baseline">
              <dt className="text-xs font-semibold text-slate-500 dark:text-violet-200/65">
                Bio / Focus
              </dt>
              <dd className="sm:col-span-2 text-slate-700 dark:text-violet-100/85">
                {user.bio ? (
                  user.bio
                ) : (
                  <span className="text-slate-400 dark:text-violet-200/45 italic">
                    No bio added yet
                  </span>
                )}
              </dd>
            </div>
          </dl>
        ) : (
          <form onSubmit={handleSaveProfile} className="space-y-6 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-semibold mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Your full name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/75 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 text-sm focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-avatar-url"
                  className="block text-xs font-semibold mb-1.5"
                >
                  Custom Avatar Image URL (optional)
                </label>
                <input
                  id="profile-avatar-url"
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://example.com/avatar.png"
                  maxLength={300}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/75 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 text-sm focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="profile-bio"
                  className="block text-xs font-semibold"
                >
                  Bio / Learning Focus (optional)
                </label>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-violet-200/60">
                  {bio.length}/240
                </span>
              </div>
              <textarea
                id="profile-bio"
                rows={2}
                maxLength={240}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share what you are learning or building in AI Nexus..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/75 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 text-sm focus:outline-none focus:border-violet-500 resize-none"
              />
            </div>

            <div>
              <p className="text-xs font-semibold mb-2.5">
                Choose a Cosmic Avatar Preset
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {AVATAR_PRESETS.map((preset) => {
                  const selected =
                    !customUrl.trim() && profileImage === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setCustomUrl('');
                        setProfileImage(preset.id);
                      }}
                      className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                        selected
                          ? 'border-violet-500 bg-violet-500/15'
                          : 'border-indigo-950/10 dark:border-white/10 hover:bg-indigo-950/5 dark:hover:bg-white/10'
                      }`}
                    >
                      <UserAvatarBadge
                        profileImage={preset.id}
                        name={preset.initials}
                        sizeClass="w-10 h-10 text-xs"
                      />
                      <span className="text-[11px] truncate max-w-full">
                        {preset.label.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Read-only protected fields notice */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-indigo-950/10 dark:border-white/10 text-xs">
              <div>
                <span className="block font-semibold text-slate-500 dark:text-violet-200/65 mb-1">
                  Email Address (read-only)
                </span>
                <p className="text-slate-700 dark:text-violet-100/80">
                  {user.email}
                </p>
              </div>
              <div>
                <span className="block font-semibold text-slate-500 dark:text-violet-200/65 mb-1">
                  Account Role (read-only)
                </span>
                <p className="text-slate-700 dark:text-violet-100/80">
                  {roleLabel} — managed by system administrators
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={handleCancelEditing}
                disabled={saving}
                className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-indigo-950/15 dark:border-white/15 hover:bg-indigo-950/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 shadow-lg hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* C. My Activity */}
      <section className="rounded-3xl p-6 sm:p-7 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold">My Activity</h2>
            <p className="text-xs text-slate-500 dark:text-violet-200/70 mt-0.5">
              Live summary of your conversations and interactions across AI Nexus.
            </p>
          </div>
          {activityError && (
            <button
              type="button"
              onClick={loadActivity}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-indigo-950/15 dark:border-white/15 hover:bg-indigo-950/5 dark:hover:bg-white/10 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>

        {activityLoading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-16 rounded-2xl bg-indigo-950/5 dark:bg-white/5 animate-pulse"
                />
              ))}
            </div>
            <div className="h-24 rounded-2xl bg-indigo-950/5 dark:bg-white/5 animate-pulse" />
          </div>
        ) : activityError ? (
          <div className="flex items-center gap-2.5 p-3.5 rounded-2xl text-sm bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{activityError}</span>
          </div>
        ) : (
          <>
            {/* Compact Metrics Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-5 gap-x-4 pb-5 border-b border-indigo-950/10 dark:border-white/10">
              <div>
                <p className="text-xs text-slate-500 dark:text-violet-200/65 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-violet-500" />
                  <span>Conversations</span>
                </p>
                <p className="font-display text-2xl font-bold tabular-nums mt-1">
                  {activity?.totalConversations ?? 0}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500 dark:text-violet-200/65 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-fuchsia-500" />
                  <span>Messages Sent</span>
                </p>
                <p className="font-display text-2xl font-bold tabular-nums mt-1">
                  {activity?.userMessagesSent ?? 0}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500 dark:text-violet-200/65">
                  Most-Used Chatbot
                </p>
                {mostUsedBotLabel && activity?.mostUsedChatbot ? (
                  <div className="mt-1">
                    <p className="font-display text-base sm:text-lg font-bold truncate">
                      {mostUsedBotLabel}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-violet-200/60 font-mono tabular-nums">
                      {activity.mostUsedChatbot.conversations} chat
                      {activity.mostUsedChatbot.conversations === 1 ? '' : 's'}
                    </p>
                  </div>
                ) : (
                  <p className="font-display text-base font-semibold text-slate-400 dark:text-violet-200/45 mt-1">
                    No usage yet
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs text-slate-500 dark:text-violet-200/65 flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-pink-500" />
                  <span>Favorite Experts</span>
                </p>
                <p className="font-display text-2xl font-bold tabular-nums mt-1">
                  {activity?.favoriteExpertsCount ?? user.favorites.length}
                </p>
              </div>
            </div>

            {/* Recent Conversation Activity */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-violet-200/60">
                Recent Conversation Activity
              </h3>

              {!activity || activity.recentConversations.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-sm text-slate-600 dark:text-violet-200/75">
                    You have not started any conversations yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenChat(defaultBotId)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 shadow hover:brightness-110 transition-all cursor-pointer"
                  >
                    <span>Start a Conversation</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-indigo-950/10 dark:divide-white/10">
                  {activity.recentConversations.map((conv) => {
                    const bot = chatbots.find((b) => b.id === conv.chatbotId);
                    const botLabel = bot ? getBotDisplayName(bot) : conv.chatbotId;
                    return (
                      <button
                        key={conv._id}
                        type="button"
                        onClick={() => onOpenChat(conv.chatbotId, conv._id)}
                        className="w-full py-3 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-indigo-950/5 dark:hover:bg-white/[0.04] transition-colors group cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-indigo-950/5 dark:bg-white/5 border border-indigo-950/10 dark:border-white/10 flex items-center justify-center shrink-0">
                            <BotCharacterIllustration
                              chatbotId={conv.chatbotId}
                              className="w-7 h-7"
                              animate={false}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate group-hover:text-violet-600 dark:group-hover:text-violet-300 transition-colors">
                              {conv.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-violet-200/65 truncate">
                              {botLabel} ·{' '}
                              <span className="font-mono tabular-nums">
                                {conv.messageCount} msg
                                {conv.messageCount === 1 ? '' : 's'}
                              </span>
                              {conv.updatedAt
                                ? ` · ${formatShortDate(conv.updatedAt)}`
                                : ''}
                            </p>
                          </div>
                        </div>

                        <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-violet-500 shrink-0 transition-colors" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

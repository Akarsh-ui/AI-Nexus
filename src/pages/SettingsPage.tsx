import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Moon,
  Save,
  Sun,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
  AVATAR_PRESETS,
  BotCharacterIllustration,
  UserAvatarBadge,
} from '../components/characters/BotArtwork.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiError } from '../services/api.ts';
import type { ChatbotId } from '../types/index.ts';

interface SettingsPageProps {
  focusSection?: 'settings' | 'profile';
}

export function SettingsPage({ focusSection = 'settings' }: SettingsPageProps) {
  const { user, chatbots, theme, setThemeLocal, updatePreferences } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [profileImage, setProfileImage] = useState(
    user?.profileImage || 'cosmic-explorer'
  );
  const [customUrl, setCustomUrl] = useState(
    user?.profileImage && /^https?:\/\//i.test(user.profileImage)
      ? user.profileImage
      : ''
  );
  const [preferredChatbot, setPreferredChatbot] = useState<ChatbotId>(
    user?.preferences?.preferredChatbot || 'studysphere'
  );
  const [fontSize, setFontSize] = useState<'small' | 'medium' | 'large'>(
    user?.preferences?.fontSize || 'medium'
  );
  const [showFeedbackButtons, setShowFeedbackButtons] = useState<boolean>(
    user?.preferences?.showFeedbackButtons ?? true
  );
  const [customBotNames, setCustomBotNames] = useState<Record<string, string>>(
    () => ({ ...(user?.preferences?.customBotNames || {}) })
  );

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);

    const cleanedBotNames: Partial<Record<ChatbotId, string>> = {};
    for (const bot of chatbots) {
      const val = (customBotNames[bot.id] || '').trim();
      if (val && val !== bot.name) {
        cleanedBotNames[bot.id] = val;
      }
    }

    try {
      await updatePreferences({
        name: name.trim(),
        profileImage: customUrl.trim() || profileImage,
        preferences: {
          theme,
          preferredChatbot,
          fontSize,
          showFeedbackButtons,
          customBotNames: cleanedBotNames,
        },
      });
      setStatusMsg({
        type: 'success',
        text: 'Your preferences and profile have been saved.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleThemeSwitch = async (nextTheme: 'dark' | 'light') => {
    setThemeLocal(nextTheme);
    try {
      await updatePreferences({ preferences: { theme: nextTheme } });
    } catch {
      // Saved on next explicit save too
    }
  };

  const handleClearAllHistory = async () => {
    setClearing(true);
    setStatusMsg(null);
    try {
      const res = await api.clearConversations();
      setConfirmClear(false);
      setStatusMsg({
        type: 'success',
        text: `Cleared ${res.deletedCount} conversation${res.deletedCount === 1 ? '' : 's'} from your history.`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text:
          err instanceof ApiError
            ? err.message
            : 'Unable to clear conversation history.',
      });
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">
          {focusSection === 'profile' ? 'Explorer Profile' : 'Personalization & Settings'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-violet-200/75 mt-1">
          Customize your AI Nexus theme, profile identity, companion names, and chat experience.
        </p>
      </div>

      {statusMsg && (
        <div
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

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile Card */}
        <section className="rounded-3xl p-6 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <UserAvatarBadge
              profileImage={customUrl.trim() || profileImage}
              name={name}
              sizeClass="w-16 h-16 text-lg"
            />
            <div>
              <h2 className="font-display text-lg font-bold">{user.name}</h2>
              <p className="text-xs text-slate-500 dark:text-violet-200/70">
                {user.email} · {user.role === 'admin' ? 'Administrator' : 'Explorer'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={80}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/75 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 text-sm focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Custom Profile Image URL (optional)
              </label>
              <input
                type="url"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://example.com/avatar.png"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/75 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 text-sm focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold mb-2.5">
              Or Choose a Cosmic Avatar Preset
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {AVATAR_PRESETS.map((preset) => {
                const selected = !customUrl.trim() && profileImage === preset.id;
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
                        : 'border-indigo-950/10 dark:border-white/10 hover:bg-white/10'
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
        </section>

        {/* Appearance & Reading Preferences */}
        <section className="rounded-3xl p-6 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 space-y-5">
          <h2 className="font-display text-lg font-bold">
            Appearance & Chat Experience
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <p className="text-xs font-semibold mb-2">Theme Mode</p>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-indigo-950/5 dark:bg-white/5 border border-indigo-950/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => handleThemeSwitch('dark')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow'
                      : 'text-slate-600 dark:text-violet-200/75'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark Cosmic</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleThemeSwitch('light')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    theme === 'light'
                      ? 'bg-gradient-to-r from-violet-600 to-orange-500 text-white shadow'
                      : 'text-slate-600 dark:text-violet-200/75'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light Cosmic</span>
                </button>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold mb-2">Message Font Size</p>
              <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-indigo-950/5 dark:bg-white/5 border border-indigo-950/10 dark:border-white/10">
                {(['small', 'medium', 'large'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setFontSize(sz)}
                    className={`py-2 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                      fontSize === sz
                        ? 'bg-violet-600 text-white shadow'
                        : 'text-slate-600 dark:text-violet-200/75'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Preferred Default Chatbot
              </label>
              <select
                value={preferredChatbot}
                onChange={(e) =>
                  setPreferredChatbot(e.target.value as ChatbotId)
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-[#1E1544] border border-indigo-950/15 dark:border-white/15 text-sm focus:outline-none focus:border-violet-500"
              >
                {chatbots.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} — {b.specialization}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-indigo-950/5 dark:bg-white/5 border border-indigo-950/10 dark:border-white/10 cursor-pointer">
              <div>
                <p className="text-xs font-semibold">Response Feedback Buttons</p>
                <p className="text-[11px] text-slate-500 dark:text-violet-200/65">
                  Show Like & Dislike controls on AI replies
                </p>
              </div>
              <input
                type="checkbox"
                checked={showFeedbackButtons}
                onChange={(e) => setShowFeedbackButtons(e.target.checked)}
                className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500"
              />
            </label>
          </div>
        </section>

        {/* Custom Bot Display Names */}
        <section className="rounded-3xl p-6 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold">
              Customize Chatbot Display Names
            </h2>
            <p className="text-xs text-slate-500 dark:text-violet-200/70">
              Give your AI companions personal nicknames across your dashboard and chats.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {chatbots.map((bot) => (
              <div
                key={bot.id}
                className="flex items-center gap-3 p-3 rounded-2xl bg-indigo-950/5 dark:bg-white/5 border border-indigo-950/10 dark:border-white/10"
              >
                <BotCharacterIllustration
                  chatbotId={bot.id}
                  className="w-10 h-10 shrink-0"
                  animate={false}
                />
                <div className="min-w-0 flex-1">
                  <label className="block text-[11px] text-slate-500 dark:text-violet-200/70 mb-1">
                    Default: {bot.name}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    placeholder={bot.name}
                    value={customBotNames[bot.id] ?? ''}
                    onChange={(e) =>
                      setCustomBotNames((prev) => ({
                        ...prev,
                        [bot.id]: e.target.value,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-[#120A2C] border border-indigo-950/15 dark:border-white/15 text-xs focus:outline-none focus:border-violet-500"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 shadow-lg hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
          </button>
        </div>
      </form>

      {/* History Management */}
      <section className="rounded-3xl p-6 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-rose-500/20 space-y-3">
        <h2 className="font-display text-lg font-bold">Chat History Management</h2>
        <p className="text-xs text-slate-600 dark:text-violet-200/70">
          Permanently remove all of your saved conversations across all five AI experts.
        </p>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear All Chat History</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-300">
              Confirm permanent deletion of all conversations?
            </span>
            <button
              type="button"
              disabled={clearing}
              onClick={handleClearAllHistory}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
            >
              {clearing ? 'Deleting...' : 'Yes, Delete All'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold border border-indigo-950/15 dark:border-white/15 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

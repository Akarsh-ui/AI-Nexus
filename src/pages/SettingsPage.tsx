import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  MessageSquare,
  Moon,
  Palette,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { BotCharacterIllustration } from '../components/characters/BotArtwork.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiError } from '../services/api.ts';
import type { ChatbotId } from '../types/index.ts';

interface SettingsPageProps {
  onOpenChat: (botId: ChatbotId, conversationId?: string) => void;
}

export function SettingsPage({ onOpenChat }: SettingsPageProps) {
  const {
    user,
    chatbots,
    theme,
    setThemeLocal,
    updatePreferences,
    logout,
    deleteAccount,
  } = useAuth();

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

  // Change Password state
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Clear history confirmation
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  // Delete account confirmation
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setPreferredChatbot(user.preferences?.preferredChatbot || 'studysphere');
    setFontSize(user.preferences?.fontSize || 'medium');
    setShowFeedbackButtons(user.preferences?.showFeedbackButtons ?? true);
    setCustomBotNames({ ...(user.preferences?.customBotNames || {}) });
  }, [user]);

  if (!user) return null;

  const handleSavePreferences = async (e: React.FormEvent) => {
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
        text: 'Application preferences saved.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to save preferences.',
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
      // Also saved when user clicks Save Preferences
    }
  };

  const handleResetNicknames = () => {
    setCustomBotNames({});
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);

    if (!currentPassword) {
      setPasswordMsg({
        type: 'error',
        text: 'Please enter your current password.',
      });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordMsg({
        type: 'error',
        text: 'New password must be at least 8 characters.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({
        type: 'error',
        text: 'New passwords do not match.',
      });
      return;
    }
    if (currentPassword === newPassword) {
      setPasswordMsg({
        type: 'error',
        text: 'New password must be different from your current password.',
      });
      return;
    }

    setChangingPassword(true);
    try {
      const res = await api.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordOpen(false);
      setPasswordMsg({ type: 'success', text: res.message });
    } catch (err) {
      setPasswordMsg({
        type: 'error',
        text:
          err instanceof ApiError
            ? err.message
            : 'Unable to update password.',
      });
    } finally {
      setChangingPassword(false);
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

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);

    if (!deletePassword) {
      setDeleteError('Please enter your current password.');
      return;
    }
    if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteError('Type DELETE in all caps to confirm permanent deletion.');
      return;
    }

    setDeletingAccount(true);
    try {
      await deleteAccount({
        password: deletePassword,
        confirmation: 'DELETE',
      });
    } catch (err) {
      setDeleteError(
        err instanceof ApiError
          ? err.message
          : 'Unable to delete account right now.'
      );
      setDeletingAccount(false);
    }
  };

  const previewFontSizeClass =
    fontSize === 'small'
      ? 'text-[13px]'
      : fontSize === 'large'
        ? 'text-[16px]'
        : 'text-[14.5px]';

  const hasCustomNames = Object.values(customBotNames).some(
    (v) => v && v.trim().length > 0
  );

  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 space-y-8">
      {/* Page Heading */}
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
          Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-violet-200/75 mt-1">
          Configure appearance, AI companion defaults, chat behavior, and account privacy controls.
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

      <form onSubmit={handleSavePreferences} className="space-y-6">
        {/* A. Appearance Preferences */}
        <section className="rounded-3xl p-6 sm:p-7 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 space-y-5">
          <div className="flex items-start gap-3">
            <Palette className="w-5 h-5 text-violet-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold">
                Appearance Preferences
              </h2>
              <p className="text-xs text-slate-500 dark:text-violet-200/70 mt-0.5">
                Adjust color theme and reading text scale across AI Nexus.
              </p>
            </div>
          </div>

          <div className="divide-y divide-indigo-950/10 dark:divide-white/10">
            {/* Theme Row */}
            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Theme Mode</p>
                <p className="text-xs text-slate-500 dark:text-violet-200/65">
                  Switch between Dark Cosmic and Light Cosmic modes immediately.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-indigo-950/5 dark:bg-white/5 border border-indigo-950/10 dark:border-white/10 w-full sm:w-64 shrink-0">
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
                  <span>Dark</span>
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
                  <span>Light</span>
                </button>
              </div>
            </div>

            {/* Font Size Row */}
            <div className="pt-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Chat Reading Font Size</p>
                  <p className="text-xs text-slate-500 dark:text-violet-200/65">
                    Controls the size of AI assistant responses inside conversations.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-indigo-950/5 dark:bg-white/5 border border-indigo-950/10 dark:border-white/10 w-full sm:w-64 shrink-0">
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
              <p
                className={`${previewFontSizeClass} text-slate-600 dark:text-violet-100/80 pl-3 border-l-2 border-violet-500/50 transition-all`}
              >
                Preview: AI companion responses will appear at this reading scale.
              </p>
            </div>
          </div>
        </section>

        {/* B. AI Preferences */}
        <section className="rounded-3xl p-6 sm:p-7 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 space-y-5">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-fuchsia-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold">AI Preferences</h2>
              <p className="text-xs text-slate-500 dark:text-violet-200/70 mt-0.5">
                Choose your default companion for new sessions and personalize companion names.
              </p>
            </div>
          </div>

          <div className="divide-y divide-indigo-950/10 dark:divide-white/10">
            {/* Preferred Default Chatbot */}
            <div className="pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="preferred-chatbot-select"
                  className="block text-sm font-semibold mb-1"
                >
                  Default AI Chatbot
                </label>
                <p className="text-xs text-slate-500 dark:text-violet-200/65 mb-2.5">
                  Pre-selected whenever you launch a default conversation or start from an empty state.
                </p>
                <select
                  id="preferred-chatbot-select"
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

              <button
                type="button"
                onClick={() => onOpenChat(preferredChatbot)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border border-indigo-950/15 dark:border-white/15 hover:bg-indigo-950/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                <span>Open Selected Assistant</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Custom Bot Display Names */}
            <div className="pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">
                    Custom Chatbot Nicknames
                  </p>
                  <p className="text-xs text-slate-500 dark:text-violet-200/65">
                    Leave blank to keep each companion&apos;s original name.
                  </p>
                </div>
                {hasCustomNames && (
                  <button
                    type="button"
                    onClick={handleResetNicknames}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-violet-200/80 hover:bg-indigo-950/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Names</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {chatbots.map((bot) => (
                  <div
                    key={bot.id}
                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-indigo-950/[0.03] dark:bg-white/[0.04] border border-indigo-950/10 dark:border-white/10"
                  >
                    <BotCharacterIllustration
                      chatbotId={bot.id}
                      className="w-9 h-9 shrink-0"
                      animate={false}
                    />
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor={`nickname-${bot.id}`}
                        className="block text-[11px] text-slate-500 dark:text-violet-200/70 mb-1"
                      >
                        {bot.name}
                      </label>
                      <input
                        id={`nickname-${bot.id}`}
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
            </div>
          </div>
        </section>

        {/* C. Chat Preferences */}
        <section className="rounded-3xl p-6 sm:p-7 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 space-y-4">
          <div className="flex items-start gap-3">
            <MessageSquare className="w-5 h-5 text-cyan-500 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold">
                Chat Preferences
              </h2>
              <p className="text-xs text-slate-500 dark:text-violet-200/70 mt-0.5">
                Configure interactive message controls in your conversations.
              </p>
            </div>
          </div>

          <label className="pt-2 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold">Response Feedback Buttons</p>
              <p className="text-xs text-slate-500 dark:text-violet-200/65">
                Display Like and Dislike rating controls below AI assistant replies.
              </p>
            </div>
            <input
              type="checkbox"
              checked={showFeedbackButtons}
              onChange={(e) => setShowFeedbackButtons(e.target.checked)}
              className="w-4 h-4 rounded accent-violet-600 focus:ring-violet-500 shrink-0 cursor-pointer"
            />
          </label>
        </section>

        {/* Save Preferences Button */}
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

      {/* D. Privacy and Account Controls */}
      <section className="rounded-3xl p-6 sm:p-7 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-lg font-bold">
              Privacy & Account Controls
            </h2>
            <p className="text-xs text-slate-500 dark:text-violet-200/70 mt-0.5">
              Manage password security, saved chat data, session access, and account removal.
            </p>
          </div>
        </div>

        {passwordMsg && (
          <div
            role="status"
            className={`flex items-center gap-2.5 p-3 rounded-xl text-xs sm:text-sm border ${
              passwordMsg.type === 'success'
                ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-200'
                : 'bg-rose-500/12 border-rose-500/30 text-rose-700 dark:text-rose-200'
            }`}
          >
            {passwordMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{passwordMsg.text}</span>
          </div>
        )}

        <div className="divide-y divide-indigo-950/10 dark:divide-white/10">
          {/* Change Password */}
          <div className="py-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Change Password</p>
                <p className="text-xs text-slate-500 dark:text-violet-200/65">
                  Update your account password after verifying your current password.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPasswordMsg(null);
                  setPasswordOpen((prev) => !prev);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-indigo-950/15 dark:border-white/15 hover:bg-indigo-950/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{passwordOpen ? 'Close Form' : 'Change Password'}</span>
              </button>
            </div>

            {passwordOpen && (
              <form
                onSubmit={handleChangePassword}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2"
              >
                <div>
                  <label
                    htmlFor="current-password"
                    className="block text-[11px] font-semibold mb-1"
                  >
                    Current Password
                  </label>
                  <input
                    id="current-password"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full px-3 py-2 rounded-xl bg-white/75 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 text-xs sm:text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-password"
                    className="block text-[11px] font-semibold mb-1"
                  >
                    New Password (8+ chars)
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="w-full px-3 py-2 rounded-xl bg-white/75 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 text-xs sm:text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="confirm-new-password"
                    className="block text-[11px] font-semibold mb-1"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="confirm-new-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="w-full px-3 py-2 rounded-xl bg-white/75 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 text-xs sm:text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setPasswordOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold border border-indigo-950/15 dark:border-white/15 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-60 cursor-pointer"
                  >
                    {changingPassword && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>
                      {changingPassword ? 'Updating...' : 'Update Password'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Clear Conversation History */}
          <div className="py-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">
                  Clear All Conversation History
                </p>
                <p className="text-xs text-slate-500 dark:text-violet-200/65">
                  Permanently remove all saved conversations across all five AI experts.
                </p>
              </div>
              {!confirmClear && (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/10 transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear History</span>
                </button>
              )}
            </div>

            {confirmClear && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25">
                <span className="text-xs font-semibold text-rose-700 dark:text-rose-200">
                  Permanently delete every saved conversation? This cannot be undone.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={handleClearAllHistory}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
                  >
                    {clearing ? 'Deleting...' : 'Yes, Delete All'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-indigo-950/15 dark:border-white/15 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Logout */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Log Out</p>
              <p className="text-xs text-slate-500 dark:text-violet-200/65">
                End your current authenticated session on this device.
              </p>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-indigo-950/15 dark:border-white/15 hover:bg-indigo-950/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log Out</span>
            </button>
          </div>

          {/* Delete Account */}
          <div className="pt-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-rose-600 dark:text-rose-300">
                  Delete Account
                </p>
                <p className="text-xs text-slate-500 dark:text-violet-200/65">
                  Permanently delete your AI Nexus account and all associated conversations.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setDeletePassword('');
                  setDeleteConfirmText('');
                  setDeleteOpen((prev) => !prev);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-300 border border-rose-500/35 hover:bg-rose-500/12 transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deleteOpen ? 'Cancel' : 'Delete Account'}</span>
              </button>
            </div>

            {deleteOpen && (
              <form
                onSubmit={handleDeleteAccount}
                className="p-4 rounded-2xl bg-rose-500/8 border border-rose-500/25 space-y-3"
              >
                <p className="text-xs text-rose-700 dark:text-rose-200 font-medium">
                  This permanently deletes your profile, preferences, and conversation history. Enter your password and type <span className="font-mono font-bold">DELETE</span> to confirm.
                </p>

                {deleteError && (
                  <p className="text-xs text-rose-600 dark:text-rose-300 font-semibold">
                    {deleteError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="delete-account-password"
                      className="block text-[11px] font-semibold mb-1"
                    >
                      Current Password
                    </label>
                    <input
                      id="delete-account-password"
                      type="password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      className="w-full px-3 py-2 rounded-xl bg-white/80 dark:bg-[#120A2C] border border-rose-500/30 text-xs sm:text-sm focus:outline-none focus:border-rose-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="delete-account-confirm"
                      className="block text-[11px] font-semibold mb-1"
                    >
                      Type DELETE to confirm
                    </label>
                    <input
                      id="delete-account-confirm"
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="DELETE"
                      required
                      className="w-full px-3 py-2 rounded-xl bg-white/80 dark:bg-[#120A2C] border border-rose-500/30 text-xs sm:text-sm font-mono focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setDeleteOpen(false)}
                    disabled={deletingAccount}
                    className="px-4 py-2 rounded-xl text-xs font-semibold border border-indigo-950/15 dark:border-white/15 cursor-pointer"
                  >
                    Keep Account
                  </button>
                  <button
                    type="submit"
                    disabled={deletingAccount}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-60 cursor-pointer"
                  >
                    {deletingAccount && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>
                      {deletingAccount
                        ? 'Deleting Account...'
                        : 'Permanently Delete Account'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

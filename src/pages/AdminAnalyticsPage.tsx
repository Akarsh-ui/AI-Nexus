import {
  AlertCircle,
  BarChart3,
  Loader2,
  MessageSquare,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext.tsx';
import { api, ApiError } from '../services/api.ts';
import type { AdminAnalytics } from '../types/index.ts';

export function AdminAnalyticsPage() {
  const { user, refreshUser } = useAuth();
  const [status, setStatus] = useState<{
    isAdmin: boolean;
    hasAnyAdmin: boolean;
    passcodeConfigured: boolean;
  } | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [passcode, setPasscode] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const s = await api.getAdminStatus();
      setStatus(s);
      if (s.isAdmin) {
        const data = await api.getAdminAnalytics();
        setAnalytics(data);
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to load analytics.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaiming(true);
    setError(null);
    try {
      await api.claimAdmin(passcode);
      await refreshUser();
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to verify admin access.'
      );
    } finally {
      setClaiming(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-12 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-violet-500" />
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    const canBootstrapFirstAdmin =
      status && (!status.hasAnyAdmin || status.passcodeConfigured);

    return (
      <div className="max-w-xl mx-auto w-full px-4 sm:px-6 py-12">
        <div className="rounded-3xl p-6 sm:p-8 bg-white/80 dark:bg-[#171036]/85 backdrop-blur-xl border border-indigo-950/10 dark:border-white/15 space-y-5 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-500/15 text-violet-500 flex items-center justify-center">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold">
              Admin Analytics Protected
            </h1>
            <p className="text-sm text-slate-600 dark:text-violet-200/75 mt-1.5">
              This dashboard is restricted to administrator accounts.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 text-left p-3 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-700 dark:text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {canBootstrapFirstAdmin ? (
            <form onSubmit={handleClaimAdmin} className="space-y-3 text-left">
              {status?.passcodeConfigured ? (
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Admin Setup Passcode
                  </label>
                  <input
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    required
                    placeholder="Enter ADMIN_SETUP_PASSCODE"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/75 dark:bg-white/5 border border-indigo-950/15 dark:border-white/15 text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
              ) : (
                <p className="text-xs text-slate-600 dark:text-violet-200/80 text-center">
                  No administrator account exists yet. You can claim initial admin access for this workspace.
                </p>
              )}

              <button
                type="submit"
                disabled={claiming}
                className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer"
              >
                {claiming
                  ? 'Verifying...'
                  : status?.passcodeConfigured
                    ? 'Unlock Admin Dashboard'
                    : 'Claim Initial Admin Access'}
              </button>
            </form>
          ) : (
            <p className="text-xs text-slate-500 dark:text-violet-200/65">
              An administrator already manages this workspace. Configure ADMIN_SETUP_PASSCODE in your environment to authorize additional admins.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-8">
        <p className="text-sm text-rose-400">{error || 'Analytics unavailable.'}</p>
      </div>
    );
  }

  const summaryCards = [
    {
      label: 'Total Users',
      value: analytics.summary.totalUsers,
      icon: Users,
      accent: 'text-violet-500 bg-violet-500/15',
    },
    {
      label: 'Total Conversations',
      value: analytics.summary.totalConversations,
      icon: MessagesSquare,
      accent: 'text-orange-500 bg-orange-500/15',
    },
    {
      label: 'Total Messages',
      value: analytics.summary.totalMessages,
      icon: MessageSquare,
      accent: 'text-cyan-500 bg-cyan-500/15',
    },
    {
      label: 'Top AI Expert',
      value: analytics.summary.mostUsedChatbot,
      icon: Sparkles,
      accent: 'text-pink-500 bg-pink-500/15',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
            <BarChart3 className="w-7 h-7 text-violet-500" />
            <span>Platform Analytics</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-violet-200/75 mt-1">
            Usage metrics, chatbot distribution, feedback ratings, and recent activity from your database.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="self-start px-4 py-2 rounded-xl text-xs font-semibold border border-indigo-950/15 dark:border-white/15 hover:bg-white/10 transition-colors cursor-pointer"
        >
          Refresh Metrics
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl p-5 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 flex items-center justify-between gap-4"
            >
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-violet-200/70">
                  {card.label}
                </p>
                <p className="font-display text-2xl font-bold mt-1 tabular-nums">
                  {card.value}
                </p>
              </div>
              <div className={`p-3 rounded-xl ${card.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chatbot Distribution Bar Chart */}
        <div className="lg:col-span-7 rounded-3xl p-6 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12">
          <h2 className="font-display text-lg font-bold mb-4">
            Chatbot Usage Distribution
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.chatbotUsageDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#94A3B8" />
                <YAxis tick={{ fontSize: 12 }} stroke="#94A3B8" allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#171036',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    color: '#fff',
                  }}
                />
                <Legend />
                <Bar dataKey="messages" name="Messages" radius={[8, 8, 0, 0]}>
                  {analytics.chatbotUsageDistribution.map((entry) => (
                    <Cell key={entry.chatbotId} fill={entry.color} />
                  ))}
                </Bar>
                <Bar
                  dataKey="conversations"
                  name="Conversations"
                  fill="#A78BFA"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Feedback Pie Chart */}
        <div className="lg:col-span-5 rounded-3xl p-6 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12">
          <h2 className="font-display text-lg font-bold mb-4">
            Response Feedback Ratings
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics.feedbackStats}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={4}
                >
                  {analytics.feedbackStats.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#171036',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    color: '#fff',
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 7-Day Activity Line Chart */}
        <div className="lg:col-span-12 rounded-3xl p-6 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold">
              7-Day Conversation & Message Trend
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-violet-200/70">
              Topic Guard Triggers: {analytics.summary.outOfScopeCount}
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.dailyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#94A3B8" />
                <YAxis tick={{ fontSize: 12 }} stroke="#94A3B8" allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#171036',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    color: '#fff',
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="messages"
                  name="Messages"
                  stroke="#F97316"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="conversations"
                  name="Conversations"
                  stroke="#06B6D4"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activity Table */}
      <div className="rounded-3xl p-6 bg-white/80 dark:bg-[#171036]/80 backdrop-blur-xl border border-indigo-950/10 dark:border-white/12 overflow-x-auto">
        <h2 className="font-display text-lg font-bold mb-4">
          Recent User Activity
        </h2>
        {analytics.recentActivity.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-violet-200/70">
            No conversations recorded yet.
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-indigo-950/10 dark:border-white/10 text-xs text-slate-500 dark:text-violet-200/70">
                <th className="py-2.5 pr-4">Explorer</th>
                <th className="py-2.5 pr-4">AI Expert</th>
                <th className="py-2.5 pr-4">Conversation</th>
                <th className="py-2.5 pr-4 text-right">Messages</th>
                <th className="py-2.5 text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-950/5 dark:divide-white/5">
              {analytics.recentActivity.map((item) => (
                <tr key={item.id} className="hover:bg-white/5">
                  <td className="py-3 pr-4 font-medium">{item.userName}</td>
                  <td className="py-3 pr-4">{item.chatbotName}</td>
                  <td className="py-3 pr-4 max-w-xs truncate">{item.title}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">
                    {item.messageCount}
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-violet-200/70">
                    {new Date(item.updatedAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

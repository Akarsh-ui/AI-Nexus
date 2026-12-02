import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  api,
  ApiError,
  getInMemoryToken,
  setInMemoryToken,
} from '../services/api.ts';
import type {
  ChatbotConfig,
  ChatbotId,
  ServiceHealth,
  UserPreferences,
  UserProfile,
} from '../types/index.ts';

interface AuthContextValue {
  user: UserProfile | null;
  chatbots: ChatbotConfig[];
  health: ServiceHealth | null;
  isBooting: boolean;
  theme: 'dark' | 'light';
  socket: Socket | null;
  setThemeLocal: (theme: 'dark' | 'light') => void;
  loginSuccess: (user: UserProfile, token: string) => void;
  logout: () => Promise<void>;
  deleteAccount: (payload: { password: string; confirmation: 'DELETE' }) => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshHealth: () => Promise<void>;
  updatePreferences: (payload: {
    name?: string;
    profileImage?: string;
    bio?: string;
    favorites?: ChatbotId[];
    preferences?: Partial<UserPreferences>;
  }) => Promise<UserProfile>;
  toggleFavoriteBot: (botId: ChatbotId) => Promise<void>;
  getBotDisplayName: (bot: ChatbotConfig) => string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [chatbots, setChatbots] = useState<ChatbotConfig[]>([]);
  const [health, setHealth] = useState<ServiceHealth | null>(null);
  const [isBooting, setIsBooting] = useState(true);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await api.getHealth();
      setHealth(h);
    } catch {
      setHealth(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.me();
      setUser(res.user);
      setTheme(res.user.preferences?.theme || 'dark');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function boot() {
      const start = Date.now();
      try {
        const [healthRes, botsRes] = await Promise.all([
          api.getHealth().catch(() => null),
          api.getChatbots().catch(() => ({ chatbots: [] })),
        ]);
        if (!active) return;
        if (healthRes) setHealth(healthRes);
        if (botsRes?.chatbots) setChatbots(botsRes.chatbots);

        if (healthRes?.dbConnected && healthRes?.hasSession) {
          try {
            const meRes = await api.me();
            if (active && meRes.user) {
              setUser(meRes.user);
              setTheme(meRes.user.preferences?.theme || 'dark');
            }
          } catch {
            // Not logged in yet
          }
        }
      } finally {
        const elapsed = Date.now() - start;
        const remaining = Math.max(0, 480 - elapsed);
        setTimeout(() => {
          if (active) setIsBooting(false);
        }, remaining);
      }
    }

    boot();
    return () => {
      active = false;
    };
  }, []);

  // Connect authenticated Socket.io stream when logged in
  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    const token = getInMemoryToken();
    const s = io({
      path: '/socket.io',
      withCredentials: true,
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
    });
    setSocket(s);

    return () => {
      s.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const loginSuccess = useCallback((nextUser: UserProfile, token: string) => {
    setInMemoryToken(token);
    setUser(nextUser);
    setTheme(nextUser.preferences?.theme || 'dark');
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setInMemoryToken(null);
      setUser(null);
    }
  }, []);

  const deleteAccount = useCallback(
    async (payload: { password: string; confirmation: 'DELETE' }) => {
      await api.deleteAccount(payload);
      setInMemoryToken(null);
      setUser(null);
    },
    []
  );

  const setThemeLocal = useCallback((nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme);
  }, []);

  const updatePreferences = useCallback(
    async (payload: {
      name?: string;
      profileImage?: string;
      bio?: string;
      favorites?: ChatbotId[];
      preferences?: Partial<UserPreferences>;
    }) => {
      const res = await api.updateSettings(payload);
      setUser(res.user);
      if (res.user.preferences?.theme) {
        setTheme(res.user.preferences.theme);
      }
      return res.user;
    },
    []
  );

  const toggleFavoriteBot = useCallback(
    async (botId: ChatbotId) => {
      if (!user) return;
      const current = user.favorites || [];
      const next = current.includes(botId)
        ? current.filter((id) => id !== botId)
        : [...current, botId];
      await updatePreferences({ favorites: next });
    },
    [user, updatePreferences]
  );

  const getBotDisplayName = useCallback(
    (bot: ChatbotConfig) => {
      const custom = user?.preferences?.customBotNames?.[bot.id];
      return custom && custom.trim() ? custom.trim() : bot.name;
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        chatbots,
        health,
        isBooting,
        theme,
        socket,
        setThemeLocal,
        loginSuccess,
        logout,
        deleteAccount,
        refreshUser,
        refreshHealth,
        updatePreferences,
        toggleFavoriteBot,
        getBotDisplayName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

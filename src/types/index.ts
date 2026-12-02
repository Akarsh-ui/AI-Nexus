export type ChatbotId =
  | 'studysphere'
  | 'codecraft'
  | 'careerpilot'
  | 'ideaforge'
  | 'lingualeap';

export interface ChatbotConfig {
  id: ChatbotId;
  name: string;
  specialization: string;
  tagline: string;
  description: string;
  welcomeMessage: string;
  suggestedPrompts: string[];
  allowedTopics: string[];
  accentColors: {
    primary: string;
    secondary: string;
    gradient: string;
    glow: string;
    badgeBg: string;
    badgeText: string;
  };
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  preferredChatbot: ChatbotId;
  customBotNames: Partial<Record<ChatbotId, string>>;
  fontSize: 'small' | 'medium' | 'large';
  showFeedbackButtons: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  profileImage: string;
  bio?: string;
  role: 'user' | 'admin';
  favorites: ChatbotId[];
  preferences: UserPreferences;
  createdAt: string;
}

export interface UserActivityData {
  totalConversations: number;
  userMessagesSent: number;
  totalMessages: number;
  favoriteExpertsCount: number;
  mostUsedChatbot: {
    id: ChatbotId;
    name: string;
    conversations: number;
    messages: number;
  } | null;
  recentConversations: ConversationSummary[];
}

export interface ChatMessage {
  _id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  feedback: 'like' | 'dislike' | null;
  status: 'sent' | 'streaming' | 'error';
  isOutOfScope?: boolean;
}

export interface ConversationSummary {
  _id: string;
  chatbotId: ChatbotId;
  title: string;
  messageCount: number;
  lastMessagePreview: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationDetail {
  _id: string;
  chatbotId: ChatbotId;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ServiceHealth {
  status: string;
  appEnv?: 'development' | 'local';
  aiProvider?: string;
  dbProvider?: string;
  dbConnected: boolean;
  aiConfigured: boolean;
  hasSession?: boolean;
  mongoConfigured: boolean;
  mongoConnected: boolean;
  geminiConfigured: boolean;
}

export interface AdminAnalytics {
  summary: {
    totalUsers: number;
    totalConversations: number;
    totalMessages: number;
    mostUsedChatbot: string;
    outOfScopeCount: number;
  };
  chatbotUsageDistribution: Array<{
    chatbotId: ChatbotId;
    name: string;
    color: string;
    conversations: number;
    messages: number;
    likes: number;
    dislikes: number;
  }>;
  feedbackStats: Array<{
    name: string;
    value: number;
    color: string;
  }>;
  dailyActivity: Array<{
    date: string;
    messages: number;
    conversations: number;
  }>;
  recentActivity: Array<{
    id: string;
    userName: string;
    chatbotId: ChatbotId;
    chatbotName: string;
    title: string;
    messageCount: number;
    updatedAt: string;
  }>;
}

export type AppView =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'chat'
  | 'my-chats'
  | 'favorites'
  | 'settings'
  | 'profile'
  | 'admin';

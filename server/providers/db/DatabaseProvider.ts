import type { ChatbotId } from '../../config/chatbots.ts';

export interface UserPreferencesRecord {
  theme: 'dark' | 'light';
  preferredChatbot: ChatbotId;
  customBotNames: Partial<Record<ChatbotId, string>>;
  fontSize: 'small' | 'medium' | 'large';
  showFeedbackButtons: boolean;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  profileImage: string;
  bio: string;
  role: 'user' | 'admin';
  favorites: ChatbotId[];
  preferences: UserPreferencesRecord;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageRecord {
  _id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  feedback: 'like' | 'dislike' | null;
  status: 'sent' | 'streaming' | 'error';
  isOutOfScope?: boolean;
}

export interface ConversationRecord {
  _id: string;
  userId: string;
  chatbotId: ChatbotId;
  title: string;
  messages: MessageRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ConversationSummaryRecord {
  _id: string;
  chatbotId: ChatbotId;
  title: string;
  messageCount: number;
  lastMessagePreview: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserSettingsUpdate {
  name?: string;
  profileImage?: string;
  bio?: string;
  favorites?: ChatbotId[];
  preferences?: Partial<UserPreferencesRecord>;
}

export interface UserActivitySummary {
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
  recentConversations: ConversationSummaryRecord[];
}

export interface NewMessageInput {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  feedback: 'like' | 'dislike' | null;
  status: 'sent' | 'streaming' | 'error';
  isOutOfScope?: boolean;
}

export interface AnalyticsData {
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
    updatedAt: Date;
  }>;
}

export interface IDatabaseProvider {
  readonly providerName: string;
  connect(): Promise<boolean>;
  isConfigured(): boolean;
  isConnected(): boolean;
  getError(): string | null;

  // Users
  findUserById(id: string): Promise<UserRecord | null>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role?: 'user' | 'admin';
  }): Promise<UserRecord>;
  updateUserSettings(
    userId: string,
    update: UserSettingsUpdate
  ): Promise<UserRecord | null>;
  updateUserPassword(userId: string, passwordHash: string): Promise<boolean>;
  deleteUser(userId: string): Promise<boolean>;
  getUserActivity(userId: string): Promise<UserActivitySummary>;
  countAdmins(): Promise<number>;
  setUserRole(userId: string, role: 'user' | 'admin'): Promise<UserRecord | null>;

  // Conversations & Messages
  createConversation(
    userId: string,
    chatbotId: ChatbotId,
    title?: string
  ): Promise<ConversationRecord>;
  listConversations(
    userId: string,
    filter?: { chatbotId?: ChatbotId; q?: string }
  ): Promise<ConversationSummaryRecord[]>;
  findConversationById(
    id: string,
    userId: string
  ): Promise<ConversationRecord | null>;
  findConversationForBot(
    id: string,
    userId: string,
    chatbotId: ChatbotId
  ): Promise<ConversationRecord | null>;
  renameConversation(
    id: string,
    userId: string,
    title: string
  ): Promise<ConversationRecord | null>;
  deleteConversation(id: string, userId: string): Promise<boolean>;
  clearConversations(userId: string, chatbotId?: ChatbotId): Promise<number>;
  appendMessages(
    conversationId: string,
    userId: string,
    messages: NewMessageInput[],
    newTitle?: string
  ): Promise<{ userMessage: MessageRecord; assistantMessage: MessageRecord }>;
  findConversationByMessageId(
    messageId: string,
    userId: string
  ): Promise<{ conversation: ConversationRecord; messageIndex: number } | null>;
  updateMessageFeedback(
    messageId: string,
    userId: string,
    feedback: 'like' | 'dislike' | null
  ): Promise<boolean>;
  replaceAssistantMessage(
    conversationId: string,
    messageId: string,
    userId: string,
    content: string,
    isOutOfScope: boolean
  ): Promise<MessageRecord | null>;

  // Analytics
  getAnalytics(): Promise<AnalyticsData>;
}

import mongoose from 'mongoose';
import { CHATBOTS, CHATBOT_IDS, type ChatbotId } from '../../config/chatbots.ts';
import { env } from '../../config/env.ts';
import { Conversation, type IConversation } from '../../models/Conversation.ts';
import { User, type IUser } from '../../models/User.ts';
import type {
  AnalyticsData,
  ConversationRecord,
  ConversationSummaryRecord,
  IDatabaseProvider,
  MessageRecord,
  NewMessageInput,
  UserActivitySummary,
  UserRecord,
  UserSettingsUpdate,
} from './DatabaseProvider.ts';

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mapUser(doc: IUser): UserRecord {
  const customRaw = doc.preferences?.customBotNames;
  const customBotNames =
    customRaw instanceof Map
      ? (Object.fromEntries(customRaw.entries()) as Partial<Record<ChatbotId, string>>)
      : ((customRaw || {}) as Partial<Record<ChatbotId, string>>);

  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash,
    profileImage: doc.profileImage,
    bio: doc.bio || '',
    role: doc.role,
    favorites: (doc.favorites || []) as ChatbotId[],
    preferences: {
      theme: doc.preferences?.theme || 'dark',
      preferredChatbot: (doc.preferences?.preferredChatbot || 'studysphere') as ChatbotId,
      customBotNames,
      fontSize: doc.preferences?.fontSize || 'medium',
      showFeedbackButtons: doc.preferences?.showFeedbackButtons ?? true,
    },
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function mapConversation(doc: IConversation): ConversationRecord {
  return {
    _id: doc._id.toString(),
    userId: doc.userId.toString(),
    chatbotId: doc.chatbotId,
    title: doc.title,
    messages: doc.messages.map((m) => ({
      _id: m._id.toString(),
      role: m.role,
      content: m.content,
      timestamp: m.timestamp,
      feedback: m.feedback,
      status: m.status,
      isOutOfScope: m.isOutOfScope,
    })),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export class MongoDatabaseProvider implements IDatabaseProvider {
  readonly providerName = 'mongodb';
  private lastError: string | null = null;

  isConfigured(): boolean {
    return Boolean(env.mongodbUri);
  }

  isConnected(): boolean {
    return mongoose.connection.readyState === 1;
  }

  getError(): string | null {
    return this.lastError;
  }

  async connect(): Promise<boolean> {
    if (!env.mongodbUri) {
      this.lastError =
        'MONGODB_URI is not configured in environment variables.';
      console.warn(
        '[AI Nexus] MONGODB_URI is empty. Configure MONGODB_URI in .env for local MongoDB mode.'
      );
      return false;
    }

    if (mongoose.connection.readyState === 1) {
      return true;
    }

    try {
      await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 8000,
      });
      this.lastError = null;
      console.log('[AI Nexus] Connected to MongoDB (Mongoose adapter).');
      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unknown MongoDB connection error';
      this.lastError = message;
      console.error('[AI Nexus] Failed to connect to MongoDB:', message);
      return false;
    }
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await User.findById(id);
    return doc ? mapUser(doc) : null;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const doc = await User.findOne({ email: email.toLowerCase() });
    return doc ? mapUser(doc) : null;
  }

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role?: 'user' | 'admin';
  }): Promise<UserRecord> {
    const doc = await User.create({
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      role: input.role || 'user',
    });
    return mapUser(doc);
  }

  async updateUserSettings(
    userId: string,
    update: UserSettingsUpdate
  ): Promise<UserRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    const user = await User.findById(userId);
    if (!user) return null;

    if (update.name !== undefined) user.name = update.name;
    if (update.profileImage !== undefined) user.profileImage = update.profileImage;
    if (update.bio !== undefined) user.bio = update.bio;
    if (update.favorites !== undefined) user.favorites = update.favorites;

    if (update.preferences) {
      if (update.preferences.theme !== undefined) {
        user.preferences.theme = update.preferences.theme;
      }
      if (update.preferences.preferredChatbot !== undefined) {
        user.preferences.preferredChatbot = update.preferences.preferredChatbot;
      }
      if (update.preferences.fontSize !== undefined) {
        user.preferences.fontSize = update.preferences.fontSize;
      }
      if (update.preferences.showFeedbackButtons !== undefined) {
        user.preferences.showFeedbackButtons =
          update.preferences.showFeedbackButtons;
      }
      if (update.preferences.customBotNames !== undefined) {
        user.preferences.customBotNames = update.preferences.customBotNames;
      }
    }

    await user.save();
    return mapUser(user);
  }

  async updateUserPassword(
    userId: string,
    passwordHash: string
  ): Promise<boolean> {
    if (!mongoose.Types.ObjectId.isValid(userId)) return false;
    const res = await User.findByIdAndUpdate(userId, { passwordHash });
    return Boolean(res);
  }

  async deleteUser(userId: string): Promise<boolean> {
    if (!mongoose.Types.ObjectId.isValid(userId)) return false;
    const objectId = new mongoose.Types.ObjectId(userId);
    await Conversation.deleteMany({ userId: objectId });
    const deleted = await User.findByIdAndDelete(userId);
    return Boolean(deleted);
  }

  async getUserActivity(userId: string): Promise<UserActivitySummary> {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return {
        totalConversations: 0,
        userMessagesSent: 0,
        totalMessages: 0,
        favoriteExpertsCount: 0,
        mostUsedChatbot: null,
        recentConversations: [],
      };
    }

    const [user, docs] = await Promise.all([
      User.findById(userId).lean(),
      Conversation.find({ userId: new mongoose.Types.ObjectId(userId) })
        .sort({ updatedAt: -1 })
        .lean(),
    ]);

    const botCounts = new Map<
      ChatbotId,
      { conversations: number; messages: number }
    >();
    let totalMessages = 0;
    let userMessagesSent = 0;

    for (const c of docs) {
      const msgLen = c.messages.length;
      totalMessages += msgLen;
      const sentCount = c.messages.filter((m) => m.role === 'user').length;
      userMessagesSent += sentCount;

      const botId = c.chatbotId as ChatbotId;
      const prev = botCounts.get(botId) || { conversations: 0, messages: 0 };
      botCounts.set(botId, {
        conversations: prev.conversations + 1,
        messages: prev.messages + msgLen,
      });
    }

    let mostUsedChatbot: UserActivitySummary['mostUsedChatbot'] = null;
    for (const [id, stats] of botCounts.entries()) {
      if (
        !mostUsedChatbot ||
        stats.messages > mostUsedChatbot.messages ||
        (stats.messages === mostUsedChatbot.messages &&
          stats.conversations > mostUsedChatbot.conversations)
      ) {
        mostUsedChatbot = {
          id,
          name: CHATBOTS[id]?.name || id,
          conversations: stats.conversations,
          messages: stats.messages,
        };
      }
    }

    const recentConversations: ConversationSummaryRecord[] = docs
      .slice(0, 5)
      .map((c) => ({
        _id: c._id.toString(),
        chatbotId: c.chatbotId,
        title: c.title,
        messageCount: c.messages.length,
        lastMessagePreview:
          c.messages.length > 0
            ? c.messages[c.messages.length - 1].content.slice(0, 120)
            : '',
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      }));

    return {
      totalConversations: docs.length,
      userMessagesSent,
      totalMessages,
      favoriteExpertsCount: user?.favorites?.length || 0,
      mostUsedChatbot,
      recentConversations,
    };
  }

  async countAdmins(): Promise<number> {
    return User.countDocuments({ role: 'admin' });
  }

  async setUserRole(
    userId: string,
    role: 'user' | 'admin'
  ): Promise<UserRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    const user = await User.findByIdAndUpdate(
      userId,
      { role },
      { new: true }
    );
    return user ? mapUser(user) : null;
  }

  async createConversation(
    userId: string,
    chatbotId: ChatbotId,
    title?: string
  ): Promise<ConversationRecord> {
    const doc = await Conversation.create({
      userId: new mongoose.Types.ObjectId(userId),
      chatbotId,
      title: title || 'New Conversation',
      messages: [],
    });
    return mapConversation(doc);
  }

  async listConversations(
    userId: string,
    filter?: { chatbotId?: ChatbotId; q?: string }
  ): Promise<ConversationSummaryRecord[]> {
    const query: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(userId),
    };

    if (filter?.chatbotId) {
      query.chatbotId = filter.chatbotId;
    }

    if (filter?.q?.trim()) {
      const safePattern = new RegExp(escapeRegex(filter.q.trim()), 'i');
      query.$or = [{ title: safePattern }, { 'messages.content': safePattern }];
    }

    const docs = await Conversation.find(query)
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    return docs.map((c) => ({
      _id: c._id.toString(),
      chatbotId: c.chatbotId,
      title: c.title,
      messageCount: c.messages.length,
      lastMessagePreview:
        c.messages.length > 0
          ? c.messages[c.messages.length - 1].content.slice(0, 120)
          : '',
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));
  }

  async findConversationById(
    id: string,
    userId: string
  ): Promise<ConversationRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await Conversation.findOne({
      _id: id,
      userId: new mongoose.Types.ObjectId(userId),
    });
    return doc ? mapConversation(doc) : null;
  }

  async findConversationForBot(
    id: string,
    userId: string,
    chatbotId: ChatbotId
  ): Promise<ConversationRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await Conversation.findOne({
      _id: id,
      userId: new mongoose.Types.ObjectId(userId),
      chatbotId,
    });
    return doc ? mapConversation(doc) : null;
  }

  async renameConversation(
    id: string,
    userId: string,
    title: string
  ): Promise<ConversationRecord | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await Conversation.findOneAndUpdate(
      { _id: id, userId: new mongoose.Types.ObjectId(userId) },
      { title },
      { new: true }
    );
    return doc ? mapConversation(doc) : null;
  }

  async deleteConversation(id: string, userId: string): Promise<boolean> {
    if (!mongoose.Types.ObjectId.isValid(id)) return false;
    const deleted = await Conversation.findOneAndDelete({
      _id: id,
      userId: new mongoose.Types.ObjectId(userId),
    });
    return Boolean(deleted);
  }

  async clearConversations(
    userId: string,
    chatbotId?: ChatbotId
  ): Promise<number> {
    const query: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(userId),
    };
    if (chatbotId) query.chatbotId = chatbotId;
    const res = await Conversation.deleteMany(query);
    return res.deletedCount || 0;
  }

  async appendMessages(
    conversationId: string,
    userId: string,
    messages: NewMessageInput[],
    newTitle?: string
  ): Promise<{ userMessage: MessageRecord; assistantMessage: MessageRecord }> {
    const doc = await Conversation.findOne({
      _id: conversationId,
      userId: new mongoose.Types.ObjectId(userId),
    });
    if (!doc) {
      throw new Error('Conversation not found.');
    }

    if (newTitle) {
      doc.title = newTitle;
    }

    for (const m of messages) {
      doc.messages.push({
        _id: new mongoose.Types.ObjectId(),
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        feedback: m.feedback,
        status: m.status,
        isOutOfScope: m.isOutOfScope,
      });
    }

    await doc.save();

    const savedUser = doc.messages[doc.messages.length - 2];
    const savedAssistant = doc.messages[doc.messages.length - 1];

    return {
      userMessage: {
        _id: savedUser._id.toString(),
        role: savedUser.role,
        content: savedUser.content,
        timestamp: savedUser.timestamp,
        feedback: savedUser.feedback,
        status: savedUser.status,
        isOutOfScope: savedUser.isOutOfScope,
      },
      assistantMessage: {
        _id: savedAssistant._id.toString(),
        role: savedAssistant.role,
        content: savedAssistant.content,
        timestamp: savedAssistant.timestamp,
        feedback: savedAssistant.feedback,
        status: savedAssistant.status,
        isOutOfScope: savedAssistant.isOutOfScope,
      },
    };
  }

  async findConversationByMessageId(
    messageId: string,
    userId: string
  ): Promise<{ conversation: ConversationRecord; messageIndex: number } | null> {
    if (!mongoose.Types.ObjectId.isValid(messageId)) return null;
    const doc = await Conversation.findOne({
      userId: new mongoose.Types.ObjectId(userId),
      'messages._id': new mongoose.Types.ObjectId(messageId),
    });
    if (!doc) return null;
    const idx = doc.messages.findIndex((m) => m._id.toString() === messageId);
    if (idx < 0) return null;
    return {
      conversation: mapConversation(doc),
      messageIndex: idx,
    };
  }

  async updateMessageFeedback(
    messageId: string,
    userId: string,
    feedback: 'like' | 'dislike' | null
  ): Promise<boolean> {
    if (!mongoose.Types.ObjectId.isValid(messageId)) return false;
    const doc = await Conversation.findOne({
      userId: new mongoose.Types.ObjectId(userId),
      'messages._id': new mongoose.Types.ObjectId(messageId),
    });
    if (!doc) return false;
    const msg = doc.messages.find((m) => m._id.toString() === messageId);
    if (!msg || msg.role !== 'assistant') return false;
    msg.feedback = feedback;
    await doc.save();
    return true;
  }

  async replaceAssistantMessage(
    conversationId: string,
    messageId: string,
    userId: string,
    content: string,
    isOutOfScope: boolean
  ): Promise<MessageRecord | null> {
    if (
      !mongoose.Types.ObjectId.isValid(conversationId) ||
      !mongoose.Types.ObjectId.isValid(messageId)
    ) {
      return null;
    }

    const doc = await Conversation.findOne({
      _id: conversationId,
      userId: new mongoose.Types.ObjectId(userId),
    });
    if (!doc) return null;

    const target = doc.messages.find((m) => m._id.toString() === messageId);
    if (!target || target.role !== 'assistant') return null;

    target.content = content;
    target.timestamp = new Date();
    target.feedback = null;
    target.isOutOfScope = isOutOfScope;
    await doc.save();

    return {
      _id: target._id.toString(),
      role: target.role,
      content: target.content,
      timestamp: target.timestamp,
      feedback: target.feedback,
      status: target.status,
      isOutOfScope: target.isOutOfScope,
    };
  }

  async getAnalytics(): Promise<AnalyticsData> {
    const [totalUsers, conversations] = await Promise.all([
      User.countDocuments(),
      Conversation.find({})
        .populate('userId', 'name email')
        .sort({ updatedAt: -1 })
        .lean(),
    ]);

    const totalConversations = conversations.length;
    let totalMessages = 0;
    let likes = 0;
    let dislikes = 0;
    let outOfScopeCount = 0;

    const botStats: Record<
      ChatbotId,
      { conversations: number; messages: number; likes: number; dislikes: number }
    > = {
      studysphere: { conversations: 0, messages: 0, likes: 0, dislikes: 0 },
      codecraft: { conversations: 0, messages: 0, likes: 0, dislikes: 0 },
      careerpilot: { conversations: 0, messages: 0, likes: 0, dislikes: 0 },
      ideaforge: { conversations: 0, messages: 0, likes: 0, dislikes: 0 },
      lingualeap: { conversations: 0, messages: 0, likes: 0, dislikes: 0 },
    };

    const dayBuckets = new Map<
      string,
      { date: string; messages: number; conversations: number }
    >();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dayBuckets.set(key, {
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        messages: 0,
        conversations: 0,
      });
    }

    for (const conv of conversations) {
      const botId = conv.chatbotId as ChatbotId;
      if (botStats[botId]) botStats[botId].conversations += 1;

      const convDay = new Date(conv.createdAt).toISOString().slice(0, 10);
      const convBucket = dayBuckets.get(convDay);
      if (convBucket) convBucket.conversations += 1;

      for (const msg of conv.messages) {
        totalMessages += 1;
        if (botStats[botId]) botStats[botId].messages += 1;
        if (msg.feedback === 'like') {
          likes += 1;
          if (botStats[botId]) botStats[botId].likes += 1;
        } else if (msg.feedback === 'dislike') {
          dislikes += 1;
          if (botStats[botId]) botStats[botId].dislikes += 1;
        }
        if (msg.isOutOfScope) outOfScopeCount += 1;

        const msgDay = new Date(msg.timestamp).toISOString().slice(0, 10);
        const msgBucket = dayBuckets.get(msgDay);
        if (msgBucket) msgBucket.messages += 1;
      }
    }

    const chatbotUsageDistribution = CHATBOT_IDS.map((id) => ({
      chatbotId: id,
      name: CHATBOTS[id].name,
      color: CHATBOTS[id].accentColors.primary,
      conversations: botStats[id].conversations,
      messages: botStats[id].messages,
      likes: botStats[id].likes,
      dislikes: botStats[id].dislikes,
    }));

    const sortedByMsgs = [...chatbotUsageDistribution].sort(
      (a, b) => b.messages - a.messages
    );
    const mostUsedChatbot =
      sortedByMsgs[0] && sortedByMsgs[0].messages > 0
        ? sortedByMsgs[0].name
        : 'No usage yet';

    const neutralFeedback = Math.max(
      0,
      Math.floor(totalMessages / 2) - likes - dislikes
    );

    const recentActivity = conversations.slice(0, 10).map((c) => {
      const populatedUser = c.userId as unknown as {
        name?: string;
        email?: string;
      } | null;
      return {
        id: c._id.toString(),
        userName: populatedUser?.name || 'Explorer',
        chatbotId: c.chatbotId,
        chatbotName: CHATBOTS[c.chatbotId as ChatbotId]?.name || c.chatbotId,
        title: c.title,
        messageCount: c.messages.length,
        updatedAt: c.updatedAt,
      };
    });

    return {
      summary: {
        totalUsers,
        totalConversations,
        totalMessages,
        mostUsedChatbot,
        outOfScopeCount,
      },
      chatbotUsageDistribution,
      feedbackStats: [
        { name: 'Helpful (Likes)', value: likes, color: '#10B981' },
        { name: 'Needs Work (Dislikes)', value: dislikes, color: '#F43F5E' },
        { name: 'Unrated', value: neutralFeedback, color: '#8B5CF6' },
      ],
      dailyActivity: Array.from(dayBuckets.values()),
      recentActivity,
    };
  }
}

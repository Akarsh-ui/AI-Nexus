import crypto from 'crypto';
import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { CHATBOTS, CHATBOT_IDS, type ChatbotId } from '../../config/chatbots.ts';
import type {
  AnalyticsData,
  ConversationRecord,
  ConversationSummaryRecord,
  IDatabaseProvider,
  MessageRecord,
  NewMessageInput,
  UserActivitySummary,
  UserPreferencesRecord,
  UserRecord,
  UserSettingsUpdate,
} from './DatabaseProvider.ts';

interface SqliteUserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  profile_image: string;
  bio?: string;
  role: string;
  favorites_json: string;
  preferences_json: string;
  created_at: string;
  updated_at: string;
}

interface SqliteConvRow {
  id: string;
  user_id: string;
  chatbot_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

interface SqliteMsgRow {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  timestamp: string;
  feedback: string | null;
  status: string;
  is_out_of_scope: number;
}

const DEFAULT_PREFS: UserPreferencesRecord = {
  theme: 'dark',
  preferredChatbot: 'studysphere',
  customBotNames: {},
  fontSize: 'medium',
  showFeedbackButtons: true,
};

function parseUserRow(row: SqliteUserRow): UserRecord {
  let favorites: ChatbotId[] = [];
  let preferences: UserPreferencesRecord = { ...DEFAULT_PREFS };
  try {
    favorites = JSON.parse(row.favorites_json || '[]');
  } catch {
    favorites = [];
  }
  try {
    preferences = { ...DEFAULT_PREFS, ...JSON.parse(row.preferences_json || '{}') };
  } catch {
    preferences = { ...DEFAULT_PREFS };
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    profileImage: row.profile_image,
    bio: row.bio || '',
    role: row.role === 'admin' ? 'admin' : 'user',
    favorites,
    preferences,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function parseMsgRow(row: SqliteMsgRow): MessageRecord {
  return {
    _id: row.id,
    role: row.role === 'user' ? 'user' : 'assistant',
    content: row.content,
    timestamp: new Date(row.timestamp),
    feedback:
      row.feedback === 'like' || row.feedback === 'dislike'
        ? row.feedback
        : null,
    status:
      row.status === 'streaming' || row.status === 'error'
        ? row.status
        : 'sent',
    isOutOfScope: Boolean(row.is_out_of_scope),
  };
}

/**
 * Isolated server-side development database adapter powered by Node's built-in node:sqlite.
 * Used automatically when APP_ENV=development and MONGODB_URI is not provided.
 * Exported local setups switch cleanly to MongoDatabaseProvider via APP_ENV=local + MONGODB_URI.
 */
export class DevSqliteDatabaseProvider implements IDatabaseProvider {
  readonly providerName = 'dev-sqlite';
  private db: DatabaseSync | null = null;
  private lastError: string | null = null;
  private readonly dbPath: string;

  constructor() {
    const devDir = path.resolve(process.cwd(), '.dev-data');
    this.dbPath = path.join(devDir, 'ai-nexus.sqlite');
  }

  isConfigured(): boolean {
    return true;
  }

  isConnected(): boolean {
    return Boolean(this.db);
  }

  getError(): string | null {
    return this.lastError;
  }

  async connect(): Promise<boolean> {
    try {
      const dir = path.dirname(this.dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      this.db = new DatabaseSync(this.dbPath);
      this.db.exec(`
        PRAGMA foreign_keys = ON;
        PRAGMA journal_mode = WAL;

        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          profile_image TEXT NOT NULL DEFAULT 'cosmic-explorer',
          bio TEXT NOT NULL DEFAULT '',
          role TEXT NOT NULL DEFAULT 'user',
          favorites_json TEXT NOT NULL DEFAULT '[]',
          preferences_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS conversations (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          chatbot_id TEXT NOT NULL,
          title TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_conv_user_bot ON conversations(user_id, chatbot_id, updated_at DESC);

        CREATE TABLE IF NOT EXISTS messages (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL,
          seq INTEGER NOT NULL,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          timestamp TEXT NOT NULL,
          feedback TEXT,
          status TEXT NOT NULL DEFAULT 'sent',
          is_out_of_scope INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id, seq ASC);
      `);

      const userCols = this.db
        .prepare('PRAGMA table_info(users)')
        .all() as Array<{ name: string }>;
      if (!userCols.some((c) => c.name === 'bio')) {
        this.db.exec("ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT ''");
      }

      this.lastError = null;
      console.log(
        '[AI Nexus] Connected to Development Storage (server-side SQLite adapter).'
      );
      return true;
    } catch (err) {
      this.lastError =
        err instanceof Error ? err.message : 'Failed to initialize dev SQLite DB';
      console.error('[AI Nexus] Dev SQLite initialization error:', this.lastError);
      return false;
    }
  }

  private getDb(): DatabaseSync {
    if (!this.db) {
      throw new Error('Development database is not connected.');
    }
    return this.db;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const row = this.getDb()
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as SqliteUserRow | undefined;
    return row ? parseUserRow(row) : null;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const row = this.getDb()
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.toLowerCase()) as SqliteUserRow | undefined;
    return row ? parseUserRow(row) : null;
  }

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role?: 'user' | 'admin';
  }): Promise<UserRecord> {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const role = input.role || 'user';

    this.getDb()
      .prepare(
        `INSERT INTO users (id, name, email, password_hash, profile_image, role, favorites_json, preferences_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'cosmic-explorer', ?, '[]', ?, ?, ?)`
      )
      .run(
        id,
        input.name,
        input.email.toLowerCase(),
        input.passwordHash,
        role,
        JSON.stringify(DEFAULT_PREFS),
        now,
        now
      );

    const created = await this.findUserById(id);
    if (!created) throw new Error('Failed to retrieve created user.');
    return created;
  }

  async updateUserSettings(
    userId: string,
    update: UserSettingsUpdate
  ): Promise<UserRecord | null> {
    const existing = await this.findUserById(userId);
    if (!existing) return null;

    const nextName = update.name !== undefined ? update.name : existing.name;
    const nextImage =
      update.profileImage !== undefined
        ? update.profileImage
        : existing.profileImage;
    const nextBio = update.bio !== undefined ? update.bio : existing.bio;
    const nextFavorites =
      update.favorites !== undefined ? update.favorites : existing.favorites;

    const nextPrefs: UserPreferencesRecord = {
      ...existing.preferences,
      ...(update.preferences || {}),
      customBotNames:
        update.preferences?.customBotNames !== undefined
          ? update.preferences.customBotNames
          : existing.preferences.customBotNames,
    };

    const now = new Date().toISOString();
    this.getDb()
      .prepare(
        `UPDATE users SET name = ?, profile_image = ?, bio = ?, favorites_json = ?, preferences_json = ?, updated_at = ? WHERE id = ?`
      )
      .run(
        nextName,
        nextImage,
        nextBio,
        JSON.stringify(nextFavorites),
        JSON.stringify(nextPrefs),
        now,
        userId
      );

    return this.findUserById(userId);
  }

  async updateUserPassword(
    userId: string,
    passwordHash: string
  ): Promise<boolean> {
    const now = new Date().toISOString();
    const res = this.getDb()
      .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .run(passwordHash, now, userId);
    return res.changes > 0;
  }

  async deleteUser(userId: string): Promise<boolean> {
    const res = this.getDb()
      .prepare('DELETE FROM users WHERE id = ?')
      .run(userId);
    return res.changes > 0;
  }

  async getUserActivity(userId: string): Promise<UserActivitySummary> {
    const db = this.getDb();
    const user = await this.findUserById(userId);
    const convRows = db
      .prepare(
        'SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at DESC'
      )
      .all(userId) as unknown as SqliteConvRow[];

    const botCounts = new Map<
      ChatbotId,
      { conversations: number; messages: number }
    >();
    let totalMessages = 0;
    let userMessagesSent = 0;
    const recentConversations: ConversationSummaryRecord[] = [];

    for (let i = 0; i < convRows.length; i++) {
      const conv = convRows[i];
      const msgs = db
        .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY seq ASC')
        .all(conv.id) as unknown as SqliteMsgRow[];
      const msgLen = msgs.length;
      totalMessages += msgLen;
      userMessagesSent += msgs.filter((m) => m.role === 'user').length;

      const botId = conv.chatbot_id as ChatbotId;
      const prev = botCounts.get(botId) || { conversations: 0, messages: 0 };
      botCounts.set(botId, {
        conversations: prev.conversations + 1,
        messages: prev.messages + msgLen,
      });

      if (i < 5) {
        const last = msgs[msgs.length - 1];
        recentConversations.push({
          _id: conv.id,
          chatbotId: botId,
          title: conv.title,
          messageCount: msgLen,
          lastMessagePreview: last ? last.content.slice(0, 120) : '',
          createdAt: new Date(conv.created_at),
          updatedAt: new Date(conv.updated_at),
        });
      }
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

    return {
      totalConversations: convRows.length,
      userMessagesSent,
      totalMessages,
      favoriteExpertsCount: user?.favorites?.length || 0,
      mostUsedChatbot,
      recentConversations,
    };
  }

  async countAdmins(): Promise<number> {
    const row = this.getDb()
      .prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'")
      .get() as { cnt: number };
    return row?.cnt || 0;
  }

  async setUserRole(
    userId: string,
    role: 'user' | 'admin'
  ): Promise<UserRecord | null> {
    const now = new Date().toISOString();
    this.getDb()
      .prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?')
      .run(role, now, userId);
    return this.findUserById(userId);
  }

  async createConversation(
    userId: string,
    chatbotId: ChatbotId,
    title?: string
  ): Promise<ConversationRecord> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const finalTitle = title || 'New Conversation';

    this.getDb()
      .prepare(
        `INSERT INTO conversations (id, user_id, chatbot_id, title, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, userId, chatbotId, finalTitle, now, now);

    return {
      _id: id,
      userId,
      chatbotId,
      title: finalTitle,
      messages: [],
      createdAt: new Date(now),
      updatedAt: new Date(now),
    };
  }

  async listConversations(
    userId: string,
    filter?: { chatbotId?: ChatbotId; q?: string }
  ): Promise<ConversationSummaryRecord[]> {
    const db = this.getDb();
    let rows: SqliteConvRow[];

    if (filter?.chatbotId) {
      rows = db
        .prepare(
          'SELECT * FROM conversations WHERE user_id = ? AND chatbot_id = ? ORDER BY updated_at DESC LIMIT 100'
        )
        .all(userId, filter.chatbotId) as unknown as SqliteConvRow[];
    } else {
      rows = db
        .prepare(
          'SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100'
        )
        .all(userId) as unknown as SqliteConvRow[];
    }

    const qLower = filter?.q?.trim().toLowerCase() || '';
    const summaries: ConversationSummaryRecord[] = [];

    for (const conv of rows) {
      const msgs = db
        .prepare(
          'SELECT * FROM messages WHERE conversation_id = ? ORDER BY seq ASC'
        )
        .all(conv.id) as unknown as SqliteMsgRow[];

      if (qLower) {
        const titleMatches = conv.title.toLowerCase().includes(qLower);
        const msgMatches = msgs.some((m) =>
          m.content.toLowerCase().includes(qLower)
        );
        if (!titleMatches && !msgMatches) continue;
      }

      const last = msgs[msgs.length - 1];
      summaries.push({
        _id: conv.id,
        chatbotId: conv.chatbot_id as ChatbotId,
        title: conv.title,
        messageCount: msgs.length,
        lastMessagePreview: last ? last.content.slice(0, 120) : '',
        createdAt: new Date(conv.created_at),
        updatedAt: new Date(conv.updated_at),
      });
    }

    return summaries;
  }

  private hydrateConversation(row: SqliteConvRow): ConversationRecord {
    const msgRows = this.getDb()
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY seq ASC')
      .all(row.id) as unknown as SqliteMsgRow[];

    return {
      _id: row.id,
      userId: row.user_id,
      chatbotId: row.chatbot_id as ChatbotId,
      title: row.title,
      messages: msgRows.map(parseMsgRow),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  async findConversationById(
    id: string,
    userId: string
  ): Promise<ConversationRecord | null> {
    const row = this.getDb()
      .prepare('SELECT * FROM conversations WHERE id = ? AND user_id = ?')
      .get(id, userId) as SqliteConvRow | undefined;
    return row ? this.hydrateConversation(row) : null;
  }

  async findConversationForBot(
    id: string,
    userId: string,
    chatbotId: ChatbotId
  ): Promise<ConversationRecord | null> {
    const row = this.getDb()
      .prepare(
        'SELECT * FROM conversations WHERE id = ? AND user_id = ? AND chatbot_id = ?'
      )
      .get(id, userId, chatbotId) as SqliteConvRow | undefined;
    return row ? this.hydrateConversation(row) : null;
  }

  async renameConversation(
    id: string,
    userId: string,
    title: string
  ): Promise<ConversationRecord | null> {
    const now = new Date().toISOString();
    const res = this.getDb()
      .prepare(
        'UPDATE conversations SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?'
      )
      .run(title, now, id, userId);

    if (res.changes === 0) return null;
    return this.findConversationById(id, userId);
  }

  async deleteConversation(id: string, userId: string): Promise<boolean> {
    const res = this.getDb()
      .prepare('DELETE FROM conversations WHERE id = ? AND user_id = ?')
      .run(id, userId);
    return res.changes > 0;
  }

  async clearConversations(
    userId: string,
    chatbotId?: ChatbotId
  ): Promise<number> {
    const res = chatbotId
      ? this.getDb()
          .prepare('DELETE FROM conversations WHERE user_id = ? AND chatbot_id = ?')
          .run(userId, chatbotId)
      : this.getDb()
          .prepare('DELETE FROM conversations WHERE user_id = ?')
          .run(userId);
    return Number(res.changes || 0);
  }

  async appendMessages(
    conversationId: string,
    userId: string,
    messages: NewMessageInput[],
    newTitle?: string
  ): Promise<{ userMessage: MessageRecord; assistantMessage: MessageRecord }> {
    const db = this.getDb();
    const conv = await this.findConversationById(conversationId, userId);
    if (!conv) {
      throw new Error('Conversation not found.');
    }

    const maxSeqRow = db
      .prepare(
        'SELECT COALESCE(MAX(seq), 0) as max_seq FROM messages WHERE conversation_id = ?'
      )
      .get(conversationId) as { max_seq: number };
    let seq = maxSeqRow.max_seq || 0;

    const inserted: MessageRecord[] = [];
    const insertStmt = db.prepare(
      `INSERT INTO messages (id, conversation_id, seq, role, content, timestamp, feedback, status, is_out_of_scope)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const m of messages) {
      seq += 1;
      const msgId = crypto.randomUUID();
      insertStmt.run(
        msgId,
        conversationId,
        seq,
        m.role,
        m.content,
        m.timestamp.toISOString(),
        m.feedback,
        m.status,
        m.isOutOfScope ? 1 : 0
      );
      inserted.push({
        _id: msgId,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        feedback: m.feedback,
        status: m.status,
        isOutOfScope: m.isOutOfScope,
      });
    }

    const now = new Date().toISOString();
    if (newTitle) {
      db.prepare(
        'UPDATE conversations SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?'
      ).run(newTitle, now, conversationId, userId);
    } else {
      db.prepare(
        'UPDATE conversations SET updated_at = ? WHERE id = ? AND user_id = ?'
      ).run(now, conversationId, userId);
    }

    return {
      userMessage: inserted[0],
      assistantMessage: inserted[1],
    };
  }

  async findConversationByMessageId(
    messageId: string,
    userId: string
  ): Promise<{ conversation: ConversationRecord; messageIndex: number } | null> {
    const row = this.getDb()
      .prepare(
        `SELECT c.* FROM conversations c
         INNER JOIN messages m ON m.conversation_id = c.id
         WHERE m.id = ? AND c.user_id = ?`
      )
      .get(messageId, userId) as SqliteConvRow | undefined;

    if (!row) return null;
    const conv = this.hydrateConversation(row);
    const idx = conv.messages.findIndex((m) => m._id === messageId);
    if (idx < 0) return null;
    return { conversation: conv, messageIndex: idx };
  }

  async updateMessageFeedback(
    messageId: string,
    userId: string,
    feedback: 'like' | 'dislike' | null
  ): Promise<boolean> {
    const res = this.getDb()
      .prepare(
        `UPDATE messages SET feedback = ?
         WHERE id = ? AND role = 'assistant' AND conversation_id IN (
           SELECT id FROM conversations WHERE user_id = ?
         )`
      )
      .run(feedback, messageId, userId);
    return res.changes > 0;
  }

  async replaceAssistantMessage(
    conversationId: string,
    messageId: string,
    userId: string,
    content: string,
    isOutOfScope: boolean
  ): Promise<MessageRecord | null> {
    const now = new Date().toISOString();
    const res = this.getDb()
      .prepare(
        `UPDATE messages
         SET content = ?, timestamp = ?, feedback = NULL, is_out_of_scope = ?
         WHERE id = ? AND conversation_id = ? AND role = 'assistant'
           AND conversation_id IN (SELECT id FROM conversations WHERE user_id = ?)`
      )
      .run(content, now, isOutOfScope ? 1 : 0, messageId, conversationId, userId);

    if (res.changes === 0) return null;

    this.getDb()
      .prepare('UPDATE conversations SET updated_at = ? WHERE id = ? AND user_id = ?')
      .run(now, conversationId, userId);

    const row = this.getDb()
      .prepare('SELECT * FROM messages WHERE id = ?')
      .get(messageId) as SqliteMsgRow | undefined;
    return row ? parseMsgRow(row) : null;
  }

  async getAnalytics(): Promise<AnalyticsData> {
    const db = this.getDb();
    const totalUsersRow = db
      .prepare('SELECT COUNT(*) as cnt FROM users')
      .get() as { cnt: number };
    const totalUsers = totalUsersRow?.cnt || 0;

    const convRows = db
      .prepare(
        `SELECT c.*, u.name as user_name
         FROM conversations c
         LEFT JOIN users u ON u.id = c.user_id
         ORDER BY c.updated_at DESC`
      )
      .all() as unknown as Array<SqliteConvRow & { user_name?: string }>;

    const msgRows = db
      .prepare('SELECT * FROM messages')
      .all() as unknown as SqliteMsgRow[];

    const msgsByConv = new Map<string, SqliteMsgRow[]>();
    for (const m of msgRows) {
      const arr = msgsByConv.get(m.conversation_id) || [];
      arr.push(m);
      msgsByConv.set(m.conversation_id, arr);
    }

    const totalConversations = convRows.length;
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

    for (const conv of convRows) {
      const botId = conv.chatbot_id as ChatbotId;
      if (botStats[botId]) botStats[botId].conversations += 1;

      const convDay = new Date(conv.created_at).toISOString().slice(0, 10);
      const convBucket = dayBuckets.get(convDay);
      if (convBucket) convBucket.conversations += 1;

      const msgs = msgsByConv.get(conv.id) || [];
      for (const msg of msgs) {
        totalMessages += 1;
        if (botStats[botId]) botStats[botId].messages += 1;
        if (msg.feedback === 'like') {
          likes += 1;
          if (botStats[botId]) botStats[botId].likes += 1;
        } else if (msg.feedback === 'dislike') {
          dislikes += 1;
          if (botStats[botId]) botStats[botId].dislikes += 1;
        }
        if (msg.is_out_of_scope) outOfScopeCount += 1;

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

    const recentActivity = convRows.slice(0, 10).map((c) => {
      const msgs = msgsByConv.get(c.id) || [];
      return {
        id: c.id,
        userName: c.user_name || 'Explorer',
        chatbotId: c.chatbot_id as ChatbotId,
        chatbotName: CHATBOTS[c.chatbot_id as ChatbotId]?.name || c.chatbot_id,
        title: c.title,
        messageCount: msgs.length,
        updatedAt: new Date(c.updated_at),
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

import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  claimAdminRole,
  getAdminAnalytics,
  getAdminSetupStatus,
} from '../controllers/adminController.ts';
import {
  changePassword,
  deleteAccount,
  login,
  logout,
  me,
  register,
} from '../controllers/authController.ts';
import { getChatbotById, listChatbots } from '../controllers/chatbotController.ts';
import {
  regenerateMessage,
  sendChatMessage,
  submitMessageFeedback,
} from '../controllers/chatController.ts';
import {
  clearAllConversations,
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  renameConversation,
} from '../controllers/conversationController.ts';
import {
  getProfileActivity,
  getSettings,
  updateSettings,
} from '../controllers/settingsController.ts';
import { getServiceStatus } from '../config/env.ts';
import { getAIProvider } from '../providers/ai/index.ts';
import { getDatabaseProvider } from '../providers/db/index.ts';
import { extractTokenFromRequest, requireAdmin, requireAuth } from '../middleware/auth.ts';
import { requireDatabase } from '../middleware/requireDb.ts';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again shortly.' },
});

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Rate limit reached. Please wait a moment before sending more messages.' },
});

// Health & provider diagnostics (no secrets exposed)
router.get('/health', (req, res) => {
  const status = getServiceStatus();
  const db = getDatabaseProvider();
  const ai = getAIProvider();
  const { token } = extractTokenFromRequest(req);
  res.status(200).json({
    status: 'ok',
    appEnv: status.appEnv,
    aiProvider: ai.providerName,
    dbProvider: db.providerName,
    dbConnected: db.isConnected(),
    aiConfigured: ai.isConfigured(),
    hasSession: Boolean(token),
    mongoConfigured: status.mongoConfigured,
    mongoConnected: status.dbProvider === 'mongodb' && db.isConnected(),
    geminiConfigured: status.geminiConfigured,
  });
});

// Public chatbot metadata
router.get('/chatbots', listChatbots);
router.get('/chatbots/:id', getChatbotById);

// Authentication
router.post('/auth/register', authLimiter, requireDatabase, register);
router.post('/auth/login', authLimiter, requireDatabase, login);
router.post('/auth/logout', logout);
router.get('/auth/me', requireDatabase, requireAuth, me);
router.post('/auth/change-password', authLimiter, requireDatabase, requireAuth, changePassword);
router.delete('/auth/account', authLimiter, requireDatabase, requireAuth, deleteAccount);

// Conversations
router.post('/conversations', requireDatabase, requireAuth, createConversation);
router.get('/conversations', requireDatabase, requireAuth, listConversations);
router.delete('/conversations', requireDatabase, requireAuth, clearAllConversations);
router.get('/conversations/:id', requireDatabase, requireAuth, getConversation);
router.patch('/conversations/:id', requireDatabase, requireAuth, renameConversation);
router.delete('/conversations/:id', requireDatabase, requireAuth, deleteConversation);

// Chat & Messages
router.post('/chat/:chatbotId', chatLimiter, requireDatabase, requireAuth, sendChatMessage);
router.post('/messages/:id/feedback', requireDatabase, requireAuth, submitMessageFeedback);
router.post('/messages/:id/regenerate', chatLimiter, requireDatabase, requireAuth, regenerateMessage);

// Profile & Settings
router.get('/profile/activity', requireDatabase, requireAuth, getProfileActivity);
router.get('/settings', requireDatabase, requireAuth, getSettings);
router.put('/settings', requireDatabase, requireAuth, updateSettings);

// Admin & Analytics
router.get('/admin/status', requireDatabase, requireAuth, getAdminSetupStatus);
router.post('/admin/claim', requireDatabase, requireAuth, claimAdminRole);
router.get('/admin/analytics', requireDatabase, requireAuth, requireAdmin, getAdminAnalytics);

export default router;

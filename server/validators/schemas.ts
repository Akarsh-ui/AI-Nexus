import { z } from 'zod';

const chatbotIdEnum = z.enum([
  'studysphere',
  'codecraft',
  'careerpilot',
  'ideaforge',
  'lingualeap',
]);

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(80, 'Full name cannot exceed 80 characters'),
  email: z
    .string()
    .trim()
    .email('Please provide a valid email address')
    .max(120)
    .transform((v) => v.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password cannot exceed 128 characters'),
  acceptTerms: z.literal(true, {
    message: 'You must accept the terms and conditions',
  }),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Please provide a valid email address')
    .max(120)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required').max(128),
  rememberMe: z.boolean().optional().default(false),
});

export const createConversationSchema = z.object({
  chatbotId: chatbotIdEnum,
  title: z.string().trim().min(1).max(120).optional(),
});

export const renameConversationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title cannot be empty')
    .max(120, 'Title cannot exceed 120 characters'),
});

export const sendMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(4000, 'Message cannot exceed 4000 characters'),
  conversationId: z.string().trim().optional(),
});

export const feedbackSchema = z.object({
  feedback: z.enum(['like', 'dislike']).nullable(),
});

export const updateSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(80, 'Full name cannot exceed 80 characters')
    .optional(),
  profileImage: z
    .string()
    .trim()
    .max(300)
    .refine(
      (val) =>
        !val ||
        /^(cosmic-explorer|stellar-owl|cyber-coder|nova-pilot|lumina-spark|aero-linguist)$/.test(
          val
        ) ||
        /^https?:\/\//i.test(val),
      'Profile image must be a valid avatar preset or http(s) URL'
    )
    .optional(),
  bio: z
    .string()
    .trim()
    .max(240, 'Bio cannot exceed 240 characters')
    .optional(),
  favorites: z.array(chatbotIdEnum).max(5).optional(),
  preferences: z
    .object({
      theme: z.enum(['dark', 'light']).optional(),
      preferredChatbot: chatbotIdEnum.optional(),
      customBotNames: z
        .object({
          studysphere: z.string().trim().min(1).max(40).optional(),
          codecraft: z.string().trim().min(1).max(40).optional(),
          careerpilot: z.string().trim().min(1).max(40).optional(),
          ideaforge: z.string().trim().min(1).max(40).optional(),
          lingualeap: z.string().trim().min(1).max(40).optional(),
        })
        .optional(),
      fontSize: z.enum(['small', 'medium', 'large']).optional(),
      showFeedbackButtons: z.boolean().optional(),
    })
    .optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Current password is required')
      .max(128),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128, 'New password cannot exceed 128 characters'),
    confirmPassword: z
      .string()
      .min(1, 'Please confirm your new password')
      .max(128),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password',
    path: ['newPassword'],
  });

export const deleteAccountSchema = z.object({
  password: z
    .string()
    .min(1, 'Please enter your current password to delete your account')
    .max(128),
  confirmation: z.literal('DELETE', {
    message: 'Type DELETE to confirm account deletion',
  }),
});

export const claimAdminSchema = z.object({
  passcode: z.string().trim().max(128).optional().default(''),
});

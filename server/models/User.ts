import mongoose, { Document, Schema } from 'mongoose';
import type { ChatbotId } from '../config/chatbots.ts';

export interface UserPreferences {
  theme: 'dark' | 'light';
  preferredChatbot: ChatbotId;
  customBotNames: Partial<Record<ChatbotId, string>>;
  fontSize: 'small' | 'medium' | 'large';
  showFeedbackButtons: boolean;
}

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  profileImage: string;
  bio: string;
  role: 'user' | 'admin';
  favorites: ChatbotId[];
  preferences: UserPreferences;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    profileImage: {
      type: String,
      default: 'cosmic-explorer',
    },
    bio: {
      type: String,
      default: '',
      trim: true,
      maxlength: 240,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    favorites: {
      type: [String],
      enum: ['studysphere', 'codecraft', 'careerpilot', 'ideaforge', 'lingualeap'],
      default: [],
    },
    preferences: {
      theme: {
        type: String,
        enum: ['dark', 'light'],
        default: 'dark',
      },
      preferredChatbot: {
        type: String,
        enum: ['studysphere', 'codecraft', 'careerpilot', 'ideaforge', 'lingualeap'],
        default: 'studysphere',
      },
      customBotNames: {
        type: Map,
        of: String,
        default: {},
      },
      fontSize: {
        type: String,
        enum: ['small', 'medium', 'large'],
        default: 'medium',
      },
      showFeedbackButtons: {
        type: Boolean,
        default: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

export const User =
  (mongoose.models.User as mongoose.Model<IUser>) ||
  mongoose.model<IUser>('User', UserSchema);

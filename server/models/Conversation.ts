import mongoose, { Document, Schema, Types } from 'mongoose';
import type { ChatbotId } from '../config/chatbots.ts';

export interface IMessage {
  _id: Types.ObjectId;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  feedback: 'like' | 'dislike' | null;
  status: 'sent' | 'streaming' | 'error';
  isOutOfScope?: boolean;
}

export interface IConversation extends Document {
  userId: Types.ObjectId;
  chatbotId: ChatbotId;
  title: string;
  messages: IMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 25000,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    feedback: {
      type: String,
      enum: ['like', 'dislike', null],
      default: null,
    },
    status: {
      type: String,
      enum: ['sent', 'streaming', 'error'],
      default: 'sent',
    },
    isOutOfScope: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

const ConversationSchema = new Schema<IConversation>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    chatbotId: {
      type: String,
      enum: ['studysphere', 'codecraft', 'careerpilot', 'ideaforge', 'lingualeap'],
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      default: 'New Conversation',
    },
    messages: {
      type: [MessageSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

ConversationSchema.index({ userId: 1, chatbotId: 1, updatedAt: -1 });
ConversationSchema.index({ 'messages._id': 1 });

export const Conversation =
  (mongoose.models.Conversation as mongoose.Model<IConversation>) ||
  mongoose.model<IConversation>('Conversation', ConversationSchema);

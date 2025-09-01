import mongoose, { Document } from 'mongoose';

// Chat message roles
export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  SYSTEM = 'system'
}

// Supported AI models
export enum AIModel {
  CLAUDE_3_5_SONNET = 'claude-3-5-sonnet-20241022',
  GPT_4O = 'gpt-4o',
  GPT_4O_MINI = 'gpt-4o-mini'
}

// Interface for database Session document
export interface SessionDocument extends mongoose.Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  title: string;
  aiModel: AIModel;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Interface for Message document
export interface MessageDocument extends Document {
  _id: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  role: MessageRole;
  content: string;
  timestamp: Date;
  metadata?: {
    model?: AIModel;
    tokens?: number;
    temperature?: number;
    [key: string]: any;
  };
}

// Mongoose schema for Session
const sessionSchema = new mongoose.Schema<SessionDocument>({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  title: {
    type: String,
    maxlength: 200,
    default: '新对话'
  },
  aiModel: {
    type: String,
    enum: Object.values(AIModel),
    default: AIModel.CLAUDE_3_5_SONNET
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Indexes for performance
sessionSchema.index({ userId: 1, createdAt: -1 });
sessionSchema.index({ userId: 1, isActive: 1 });
sessionSchema.index({ createdAt: -1 });

// Mongoose schema for Message
const messageSchema = new mongoose.Schema<MessageDocument>({
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'Session',
    index: true
  },
  role: {
    type: String,
    enum: Object.values(MessageRole),
    required: true
  },
  content: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  metadata: {
    type: Object,
    default: {}
  }
}, {
  timestamps: true
});

// Indexes for Message performance
messageSchema.index({ sessionId: 1, timestamp: -1 });
messageSchema.index({ sessionId: 1, role: 1 });

// Update session updatedAt when message is added
messageSchema.pre('save', async function(next) {
  try {
    await mongoose.model('Session').updateOne(
      { _id: this.sessionId },
      { updatedAt: new Date() }
    );
    next();
  } catch (error) {
    next(error as Error);
  }
});

// Create models
const Session = mongoose.models.Session || mongoose.model<SessionDocument>('Session', sessionSchema);
const Message = mongoose.models.Message || mongoose.model<MessageDocument>('Message', messageSchema);

export { Session, Message };

// Enhanced Session model operations
export class SessionModel {
  static async create(sessionData: Partial<SessionDocument>): Promise<SessionDocument> {
    try {
      const newSessionData = {
        ...sessionData,
        title: sessionData.title || '新对话',
        aiModel: sessionData.aiModel || AIModel.CLAUDE_3_5_SONNET,
        isActive: sessionData.isActive !== undefined ? sessionData.isActive : true,
      };
      const session = await Session.create(newSessionData);
      return session;
    } catch (error) {
      console.error('Error creating session:', error);
      throw error;
    }
  }

  static async findById(id: string): Promise<SessionDocument | null> {
    try {
      return await Session.findById(id);
    } catch (error) {
      console.error('Error finding session by ID:', id, error);
      return null;
    }
  }

  static async findByUserId(userId: string, options?: { activeOnly?: boolean; limit?: number }): Promise<SessionDocument[]> {
    try {
      const query: any = { userId: new mongoose.Types.ObjectId(userId) };

      if (options?.activeOnly) {
        query.isActive = true;
      }

      return await Session.find(query)
        .sort({ updatedAt: -1 })
        .limit(options?.limit || 50);
    } catch (error) {
      console.error('Error finding sessions by user ID:', userId, error);
      return [];
    }
  }

  static async updateById(id: string, updates: Partial<SessionDocument>): Promise<SessionDocument | null> {
    try {
      const result = await Session.findOneAndUpdate(
        { _id: new mongoose.Types.ObjectId(id) },
        {
          ...updates,
          updatedAt: new Date()
        },
        {
          new: true,
          runValidators: true
        }
      );
      return result;
    } catch (error) {
      console.error('Error updating session by ID:', id, error);
      return null;
    }
  }

  static async deleteById(id: string): Promise<boolean> {
    try {
      // Delete session and all its messages
      await Session.deleteOne({ _id: new mongoose.Types.ObjectId(id) });
      await Message.deleteMany({ sessionId: new mongoose.Types.ObjectId(id) });
      return true;
    } catch (error) {
      console.error('Error deleting session by ID:', id, error);
      return false;
    }
  }

  static async deactivateById(id: string): Promise<boolean> {
    try {
      const result = await Session.updateOne(
        { _id: new mongoose.Types.ObjectId(id) },
        {
          isActive: false,
          updatedAt: new Date()
        }
      );
      return result.modifiedCount > 0;
    } catch (error) {
      console.error('Error deactivating session by ID:', id, error);
      return false;
    }
  }

  // Message operations
  static async addMessage(sessionId: string, messageData: Omit<MessageDocument, '_id' | 'sessionId'>): Promise<MessageDocument | null> {
    try {
      const newMessageData = {
        sessionId: new mongoose.Types.ObjectId(sessionId),
        ...messageData,
        metadata: messageData.metadata || {},
      };

      const message = await Message.create(newMessageData);
      return message;
    } catch (error) {
      console.error('Error adding message:', error);
      return null;
    }
  }

  static async getMessages(sessionId: string, options?: { limit?: number; role?: MessageRole }): Promise<MessageDocument[]> {
    try {
      const query: any = { sessionId: new mongoose.Types.ObjectId(sessionId) };

      if (options?.role) {
        query.role = options.role;
      }

      return await Message.find(query)
        .sort({ timestamp: 1 })
        .limit(options?.limit || 100);
    } catch (error) {
      console.error('Error getting messages:', error);
      return [];
    }
  }

  static async getRecentMessages(sessionId: string, limit: number = 10): Promise<MessageDocument[]> {
    try {
      return await Message.find({ sessionId: new mongoose.Types.ObjectId(sessionId) })
        .sort({ timestamp: -1 })
        .limit(limit)
        .sort({ timestamp: 1 }); // Re-sort to chronological order
    } catch (error) {
      console.error('Error getting recent messages:', error);
      return [];
    }
  }

  static async deleteMessage(sessionId: string, messageId: string): Promise<boolean> {
    try {
      const result = await Message.deleteOne({
        _id: new mongoose.Types.ObjectId(messageId),
        sessionId: new mongoose.Types.ObjectId(sessionId)
      });
      return result.deletedCount > 0;
    } catch (error) {
      console.error('Error deleting message:', error);
      return false;
    }
  }

  static async getMessageCount(sessionId: string): Promise<number> {
    try {
      return await Message.countDocuments({
        sessionId: new mongoose.Types.ObjectId(sessionId)
      });
    } catch (error) {
      console.error('Error counting messages:', error);
      return 0;
    }
  }

  static async updateMessageMetadata(messageId: string, metadata: any): Promise<boolean> {
    try {
      const result = await Message.updateOne(
        { _id: new mongoose.Types.ObjectId(messageId) },
        {
          'metadata': metadata,
          updatedAt: new Date()
        }
      );
      return result.modifiedCount > 0;
    } catch (error) {
      console.error('Error updating message metadata:', error);
      return false;
    }
  }
}
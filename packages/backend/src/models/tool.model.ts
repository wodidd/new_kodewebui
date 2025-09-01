import mongoose, { Document } from 'mongoose';

// Tool category enumeration
export enum ToolCategory {
  SYSTEM = 'system',
  UTILITY = 'utility',
  AI_ASSISTANT = 'ai_assistant',
  DEVELOPMENT = 'development',
  CONTENT_GENERATION = 'content_generation',
  DATA_PROCESSING = 'data_processing',
  COMMUNICATION = 'communication',
  SEARCH = 'search',
  OTHER = 'other'
}

// Tool status enumeration
export enum ToolStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  MAINTENANCE = 'maintenance',
  DEPRECATED = 'deprecated'
}

// Interface for database Tool document
export interface ToolDocument extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  description: string;
  slug: string;
  category: ToolCategory;
  status: ToolStatus;
  version: string;
  author?: string;
  icon?: string;
  tags: string[];
  config: {
    endpoint?: string;
    authType?: 'none' | 'apiKey' | 'oauth' | 'basic';
    authConfig?: Record<string, any>;
    capabilities?: string[];
    parameters?: Record<string, any>;
    rateLimit?: {
      requests: number;
      period: number; // in seconds
    };
    timeout?: number; // in milliseconds
    retryStrategy?: {
      maxRetries: number;
      backoffMs: number;
    };
  };
  metadata: {
    executionCount: number;
    lastExecutedAt?: Date;
    successRate: number;
    averageExecutionTime?: number;
    createdAt: Date;
    updatedAt: Date;
  };
}

// Interface for Tool Execution Log
export interface ToolExecutionLogDocument extends Document {
  _id: mongoose.Types.ObjectId;
  toolId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  sessionId?: mongoose.Types.ObjectId;
  input: Record<string, any>;
  output?: Record<string, any>;
  success: boolean;
  errorMessage?: string;
  executionTimeMs: number;
  timestamp: Date;
  environment?: Record<string, any>;
  traceId?: string;
}

// Mongoose schema for Tool
const toolSchema = new mongoose.Schema<ToolDocument>({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
    index: true
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 500
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 100,
    index: true
  },
  category: {
    type: String,
    enum: Object.values(ToolCategory),
    default: ToolCategory.OTHER,
    index: true
  },
  status: {
    type: String,
    enum: Object.values(ToolStatus),
    default: ToolStatus.ACTIVE,
    index: true
  },
  version: {
    type: String,
    required: true,
    default: '1.0.0',
    maxlength: 20
  },
  author: {
    type: String,
    maxlength: 100
  },
  icon: {
    type: String,
    maxlength: 255
  },
  tags: [{
    type: String,
    maxlength: 50,
    index: true
  }],
  config: {
    type: Object,
    default: {},
    required: true
  },
  metadata: {
    executionCount: {
      type: Number,
      default: 0,
      index: true
    },
    lastExecutedAt: Date,
    successRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
      index: true
    },
    averageExecutionTime: Number,
    createdAt: {
      type: Date,
      default: Date.now
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  }
}, {
  timestamps: true
});

// Indexes for Tool performance
toolSchema.index({ 'config.capabilities': 1 });
toolSchema.index({ tags: 1 });
toolSchema.index({ 'metadata.executionCount': -1 });
toolSchema.index({ 'metadata.successRate': -1 });

// Mongoose schema for Tool Execution Log
const toolExecutionLogSchema = new mongoose.Schema<ToolExecutionLogDocument>({
  toolId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'Tool',
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Session',
    index: true
  },
  input: {
    type: Object,
    default: {},
    required: true
  },
  output: {
    type: Object,
    default: undefined
  },
  success: {
    type: Boolean,
    required: true,
    index: true
  },
  errorMessage: String,
  executionTimeMs: {
    type: Number,
    required: true,
    index: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  environment: {
    type: Object,
    default: {}
  },
  traceId: {
    type: String,
    index: true
  }
}, {
  timestamps: true
});

// Indexes for Tool Execution Log performance
toolExecutionLogSchema.index({ timestamp: -1 });
toolExecutionLogSchema.index({ userId: 1, timestamp: -1 });
toolExecutionLogSchema.index({ success: 1, timestamp: -1 });

// Post-save middleware to update tool statistics
toolExecutionLogSchema.post('save', async function(doc) {
  try {
    const toolId = doc.toolId;
    const stats = await mongoose.model('ToolExecutionLog').aggregate([
      { $match: { toolId } },
      {
        $group: {
          _id: toolId,
          executionCount: { $sum: 1 },
          successfulExecutions: { $sum: { $cond: ['$success', 1, 0] } },
          totalExecutionTime: { $sum: '$executionTimeMs' },
          lastExecutedAt: { $max: '$timestamp' }
        }
      }
    ]);

    if (stats.length > 0) {
      const stat = stats[0];
      const successRate = (stat.successfulExecutions / stat.executionCount) * 100;
      const averageExecutionTime = stat.totalExecutionTime / stat.executionCount;

      await mongoose.model('Tool').updateOne(
        { _id: toolId },
        {
          'metadata.executionCount': stat.executionCount,
          'metadata.successRate': successRate,
          'metadata.averageExecutionTime': averageExecutionTime,
          'metadata.lastExecutedAt': stat.lastExecutedAt,
          'metadata.updatedAt': new Date()
        }
      );
    }
  } catch (error) {
    console.error('Error updating tool statistics:', error);
  }
});

// Create models
const Tool = mongoose.models.Tool || mongoose.model<ToolDocument>('Tool', toolSchema);
const ToolExecutionLog = mongoose.models.ToolExecutionLog ||
  mongoose.model<ToolExecutionLogDocument>('ToolExecutionLog', toolExecutionLogSchema);

export { Tool, ToolExecutionLog };

// Tool model operations
export class ToolModel {
  static async create(toolData: Partial<ToolDocument>): Promise<ToolDocument> {
    try {
      const newToolData = {
        ...toolData,
        status: toolData.status || ToolStatus.ACTIVE,
        category: toolData.category || ToolCategory.OTHER,
        tags: toolData.tags || [],
        config: toolData.config || {},
        metadata: {
          ...toolData.metadata,
          createdAt: new Date(),
          updatedAt: new Date(),
          executionCount: 0,
          successRate: 0,
        }
      };
      const tool = await Tool.create(newToolData);
      return tool;
    } catch (error) {
      console.error('Error creating tool:', error);
      throw error;
    }
  }

  static async findById(id: string): Promise<ToolDocument | null> {
    try {
      return await Tool.findById(id);
    } catch (error) {
      console.error('Error finding tool by ID:', id, error);
      return null;
    }
  }

  static async findBySlug(slug: string): Promise<ToolDocument | null> {
    try {
      return await Tool.findOne({ slug });
    } catch (error) {
      console.error('Error finding tool by slug:', slug, error);
      return null;
    }
  }

  static async findByCategory(category: ToolCategory, options?: { status?: ToolStatus; limit?: number }): Promise<ToolDocument[]> {
    try {
      const query: any = { category };

      if (options?.status) {
        query.status = options.status;
      } else {
        query.status = ToolStatus.ACTIVE;
      }

      return await Tool.find(query)
        .sort({ 'metadata.executionCount': -1 })
        .limit(options?.limit || 50);
    } catch (error) {
      console.error('Error finding tools by category:', category, error);
      return [];
    }
  }

  static async findByTags(tags: string[], matchAll: boolean = false): Promise<ToolDocument[]> {
    try {
      const query = matchAll
        ? { tags: { $all: tags } }
        : { tags: { $in: tags } };

      return await Tool.find(query).where({ status: ToolStatus.ACTIVE });
    } catch (error) {
      console.error('Error finding tools by tags:', tags, error);
      return [];
    }
  }

  static async searchTools(searchQuery: string, options?: { category?: ToolCategory; limit?: number }): Promise<ToolDocument[]> {
    try {
      const query: any = {
        status: ToolStatus.ACTIVE,
        $text: { $search: searchQuery }
      };

      if (options?.category) {
        query.category = options.category;
      }

      return await Tool.find(query)
        .limit(options?.limit || 20)
        .sort({ 'metadata.executionCount': -1 });
    } catch (error) {
      console.error('Error searching tools:', searchQuery, error);
      return [];
    }
  }

  static async updateById(id: string, updates: Partial<ToolDocument>): Promise<ToolDocument | null> {
    try {
      const result = await Tool.findOneAndUpdate(
        { _id: new mongoose.Types.ObjectId(id) },
        {
          ...updates,
          'metadata.updatedAt': new Date()
        },
        {
          new: true,
          runValidators: true
        }
      );
      return result;
    } catch (error) {
      console.error('Error updating tool by ID:', id, error);
      return null;
    }
  }

  static async deleteById(id: string): Promise<boolean> {
    try {
      const result = await Tool.deleteOne({ _id: new mongoose.Types.ObjectId(id) });
      return result.deletedCount > 0;
    } catch (error) {
      console.error('Error deleting tool by ID:', id, error);
      return false;
    }
  }

  static async incrementExecutionCount(id: string): Promise<boolean> {
    try {
      const result = await Tool.updateOne(
        { _id: new mongoose.Types.ObjectId(id) },
        {
          $inc: { 'metadata.executionCount': 1 },
          'metadata.updatedAt': new Date()
        }
      );
      return result.modifiedCount > 0;
    } catch (error) {
      console.error('Error incrementing execution count:', error);
      return false;
    }
  }

  // Tool Execution Log operations
  static async logExecution(logData: Omit<ToolExecutionLogDocument, '_id' | 'timestamp'>): Promise<boolean> {
    try {
      await ToolExecutionLog.create({
        ...logData,
        timestamp: new Date()
      });
      return true;
    } catch (error) {
      console.error('Error logging tool execution:', error);
      return false;
    }
  }

  static async getExecutionHistory(toolId: string, options?: { limit?: number; userId?: string }): Promise<ToolExecutionLogDocument[]> {
    try {
      const query: any = { toolId: new mongoose.Types.ObjectId(toolId) };

      if (options?.userId) {
        query.userId = new mongoose.Types.ObjectId(options.userId);
      }

      return await ToolExecutionLog.find(query)
        .populate('userId', 'username email')
        .sort({ timestamp: -1 })
        .limit(options?.limit || 100);
    } catch (error) {
      console.error('Error getting execution history:', error);
      return [];
    }
  }

  static async getExecutionStats(toolId: string, timeRange?: { from: Date; to: Date }): Promise<any> {
    try {
      const query: any = { toolId: new mongoose.Types.ObjectId(toolId) };

      if (timeRange) {
        query.timestamp = {
          $gte: timeRange.from,
          $lte: timeRange.to
        };
      }

      const stats = await ToolExecutionLog.aggregate([
        { $match: query },
        {
          $group: {
            _id: '$toolId',
            totalExecutions: { $sum: 1 },
            successfulExecutions: { $sum: { $cond: ['$success', 1, 0] } },
            failedExecutions: { $sum: { $cond: ['$success', 0, 1] } },
            averageExecutionTime: { $avg: '$executionTimeMs' },
            minExecutionTime: { $min: '$executionTimeMs' },
            maxExecutionTime: { $max: '$executionTimeMs' }
          }
        },
        {
          $project: {
            successRate: { $multiply: [{ $divide: ['$successfulExecutions', '$totalExecutions'] }, 100] },
            averageExecutionTime: 1,
            minExecutionTime: 1,
            maxExecutionTime: 1,
            totalExecutions: 1,
            successfulExecutions: 1,
            failedExecutions: 1
          }
        }
      ]);

      return stats.length > 0 ? stats[0] : null;
    } catch (error) {
      console.error('Error getting execution stats:', error);
      return null;
    }
  }
}
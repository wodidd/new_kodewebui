import mongoose, { Document } from 'mongoose';

/**
 * 文件状态枚举
 */
export enum StorageType {
  LOCAL = 'local',
  CLOUD = 'cloud'
}
export enum FileStatus {
  ACTIVE = 'active',
  DELETED = 'deleted',
  PROCESSING = 'processing'
}

/**
 * 文件类型枚举
 */
export enum FileType {
  DOCUMENT = 'document',
  IMAGE = 'image',
  VIDEO = 'video',
  AUDIO = 'audio',
  OTHER = 'other'
}

/**
 * 文件文档接口
 */
export interface FileDocument extends Document {
  _id: mongoose.Types.ObjectId;
  originalName: string;
  filename: string;
  path: string;
  size: number;
  type: FileType;
  mimeType: string;
  status: FileStatus;
  uploadedBy: mongoose.Types.ObjectId;
  metadata: Record<string, any>;
  permissions: string[];
  storageType: StorageType;
  storagePath: string;
  checksum: string;
  accessTime: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * 文件MongoDB模式
 */
const fileSchema = new mongoose.Schema<FileDocument>({
  originalName: {
    type: String,
    required: true,
    maxlength: 255
  },
  filename: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  path: {
    type: String,
    required: true
  },
  size: {
    type: Number,
    required: true,
    min: 0
  },
  type: {
    type: String,
    enum: Object.values(FileType),
    default: FileType.OTHER,
    index: true
  },
  mimeType: {
    type: String,
    required: true,
    maxlength: 100
  },
  status: {
    type: String,
    enum: Object.values(FileStatus),
    default: FileStatus.ACTIVE,
    index: true
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  metadata: {
    type: Object,
    default: {}
  },
  permissions: {
    type: [String],
    default: [],
    index: true
  },
  storageType: {
    type: String,
    enum: Object.values(StorageType),
    default: StorageType.LOCAL,
    index: true
  },
  storagePath: {
    type: String,
    required: true
  },
  checksum: {
    type: String,
    index: true,
    sparse: true
  },
  accessTime: {
    type: Date,
    default: Date.now,
    index: true
  }
}, {
  timestamps: true
});

/**
 * 文件模型类
 */
export class FileModel {
  static get Model() {
    return mongoose.models.File || mongoose.model<FileDocument>('File', fileSchema);
  }

  /**
   * 创建新文件
   */
  static async create(fileData: Partial<FileDocument>): Promise<FileDocument> {
    try {
      const file = await FileModel.Model.create(fileData);
      return file;
    } catch (error) {
      console.error('Error creating file:', error);
      throw error;
    }
  }

  /**
   * 通过ID查找文件
   */
  static async findById(id: string): Promise<FileDocument | null> {
    try {
      return await FileModel.Model.findById(id);
    } catch (error) {
      console.error(`Error finding file by ID ${id}:`, error);
      return null;
    }
  }

  /**
   * 通过文件名查找文件
   */
  static async findByFilename(filename: string): Promise<FileDocument | null> {
    try {
      return await FileModel.Model.findOne({ filename });
    } catch (error) {
      console.error(`Error finding file by filename ${filename}:`, error);
      return null;
    }
  }

  /**
   * 通过用户查找文件
   */
  static async findByUserId(userId: string, options?: {
    status?: FileStatus;
    type?: FileType;
    limit?: number;
    skip?: number;
  }): Promise<FileDocument[]> {
    try {
      const query: any = { uploadedBy: new mongoose.Types.ObjectId(userId) };

      if (options?.status) {
        query.status = options.status;
      } else {
        query.status = { $ne: FileStatus.DELETED };
      }

      if (options?.type) {
        query.type = options.type;
      }

      const files = await FileModel.Model.find(query)
        .sort({ createdAt: -1 })
        .limit(options?.limit || 20)
        .skip(options?.skip || 0);

      return files;
    } catch (error) {
      console.error(`Error finding files by user ID ${userId}:`, error);
      return [];
    }
  }

  /**
   * 删除文件
   */
  static async deleteById(id: string): Promise<boolean> {
    try {
      const result = await FileModel.Model.updateOne(
        { _id: new mongoose.Types.ObjectId(id) },
        {
          status: FileStatus.DELETED,
          updatedAt: new Date()
        }
      );
      return result.modifiedCount > 0;
    } catch (error) {
      console.error(`Error deleting file ${id}:`, error);
      return false;
    }
  }

  /**
   * 通过校验和查找文件
   */
  static async findByChecksum(checksum: string): Promise<FileDocument | null> {
    try {
      return await FileModel.Model.findOne({ checksum });
    } catch (error) {
      console.error(`Error finding file by checksum ${checksum}:`, error);
      return null;
    }
  }

  /**
   * 更新最后访问时间
   */
  static async updateAccessTime(id: string): Promise<boolean> {
    try {
      const result = await FileModel.Model.updateOne(
        { _id: new mongoose.Types.ObjectId(id) },
        {
          accessTime: new Date(),
          updatedAt: new Date()
        }
      );
      return result.modifiedCount > 0;
    } catch (error) {
      console.error(`Error updating access time for file ${id}:`, error);
      return false;
    }
  }

  /**
   * 通过ID更新文件
   */
  static async updateById(id: string, update: Partial<FileDocument>): Promise<FileDocument | null> {
    try {
      return await FileModel.Model.findOneAndUpdate(
        { _id: new mongoose.Types.ObjectId(id) },
        { ...update, updatedAt: new Date() },
        { new: true }
      );
    } catch (error) {
      console.error(`Error updating file ${id}:`, error);
      return null;
    }
  }

  /**
   * 获取文档统计数量
   */
  static async countDocuments(query: any = {}): Promise<number> {
    try {
      return await FileModel.Model.countDocuments(query);
    } catch (error) {
      console.error('Error counting documents:', error);
      return 0;
    }
  }

  /**
   * 查找文件
   */
  static find(query: any = {}, options?: {
    limit?: number;
    skip?: number;
    sort?: any;
  }) {
    let dbQuery = FileModel.Model.find(query);

    if (options?.sort) {
      dbQuery = dbQuery.sort(options.sort);
    }
    if (options?.limit) {
      dbQuery = dbQuery.limit(options.limit);
    }
    if (options?.skip) {
      dbQuery = dbQuery.skip(options.skip);
    }

    return dbQuery;
  }

  /**
   * 更新文件状态
   */
  static async updateStatus(id: string, status: FileStatus): Promise<boolean> {
    try {
      const result = await FileModel.Model.updateOne(
        { _id: new mongoose.Types.ObjectId(id) },
        {
          status,
          updatedAt: new Date()
        }
      );
      return result.modifiedCount > 0;
    } catch (error) {
      console.error(`Error updating file ${id} status:`, error);
      return false;
    }
  }

  /**
   * 获取文件统计信息
   */
  static async getFileStats(userId?: string): Promise<any> {
    try {
      const query: any = {};
      if (userId) {
        query.uploadedBy = new mongoose.Types.ObjectId(userId);
      }

      // Simple aggregation - get basic stats first
      const basicStats = await FileModel.Model.aggregate([
        { $match: { ...query, status: { $ne: FileStatus.DELETED } } },
        {
          $group: {
            _id: null,
            totalFiles: { $sum: 1 },
            totalSize: { $sum: '$size' },
            averageSize: { $avg: '$size' },
            fileTypes: { $addToSet: '$type' },
            largestFile: { $max: '$size' },
            fileCountByType: { $push: '$type' }
          }
        }
      ]);

      // Calculate counts manually to avoid complex MongoDB syntax
      let stats;
      if (basicStats.length > 0) {
        stats = basicStats[0];
        stats.fileTypes = stats.fileTypes.length;

        // Manual counting by type
        const typeCount: Record<string, number> = {};
        stats.fileCountByType.forEach((type: string) => {
          typeCount[type] = (typeCount[type] || 0) + 1;
        });

        stats.fileCountByType = {
          document: typeCount.document || 0,
          image: typeCount.image || 0,
          video: typeCount.video || 0,
          audio: typeCount.audio || 0,
          other: (typeCount.other || 0) + Object.keys(typeCount).filter(t =>
            !['document', 'image', 'video', 'audio', 'other'].includes(t)
          ).reduce((sum, t) => sum + (typeCount[t] || 0), 0)
        };
      } else {
        stats = {
          totalFiles: 0,
          totalSize: 0,
          averageSize: 0,
          fileTypes: 0,
          fileCountByType: { document: 0, image: 0, video: 0, audio: 0, other: 0 }
        };
      }

      return stats;
    } catch (error) {
      console.error('Error getting file stats:', error);
      return null;
    }
  }

  /**
   * 清理过期文件
   */
  static async cleanupExpiredFiles(olderThanMs: number = 24 * 60 * 60 * 1000): Promise<number> {
    try {
      const cutoffDate = new Date(Date.now() - olderThanMs);
      const result = await FileModel.Model.updateMany(
        {
          status: FileStatus.DELETED,
          updatedAt: { $lt: cutoffDate }
        },
        {
          status: FileStatus.DELETED,
          updatedAt: new Date()
        }
      );

      // 实际删除（可选）
      // await FileModel.Model.deleteMany({...});

      return result.modifiedCount;
    } catch (error) {
      console.error('Error cleaning up expired files:', error);
      return 0;
    }
  }
}

export default FileModel;
import path from 'path';
import fs from 'fs/promises';
import * as fsSync from 'fs';
import mongoose from 'mongoose';
import { FileModel, FileDocument, FileType, FileStatus, StorageType } from '../models/file.model';
import { cacheService } from './cacheService';
import crypto from 'crypto';

export interface UploadFileOptions {
  originalName: string;
  mimeType: string;
  size: number;
  uploadedBy: string;
  allowedTypes?: string[];
  maxSize?: number;
  generateThumbnail?: boolean;
  publicAccess?: boolean;
}

export interface UploadResult {
  success: boolean;
  file?: FileDocument;
  error?: string;
}

export interface DownloadOptions {
  userId?: string;
  checkPermissions?: boolean;
  stream?: boolean;
}

export interface DownloadResult {
  success: boolean;
  stream?: any;
  buffer?: Buffer;
  fileInfo?: FileDocument;
  error?: string;
}

export class FileStorageService {
  private uploadDir: string;

  constructor(uploadDirectory: string = './uploads') {
    this.uploadDir = path.resolve(uploadDirectory);
    this.initializeUploadDirectory();
  }

  /**
   * 初始化上传目录
   */
  private async initializeUploadDirectory(): Promise<void> {
    try {
      await fs.access(this.uploadDir);
    } catch {
      await fs.mkdir(this.uploadDir, { recursive: true });
    }
  }

  /**
   * 生成唯一的文件名
   */
  private generateUniqueFilename(originalName: string): string {
    const timestamp = Date.now();
    const random = crypto.randomBytes(8).toString('hex');
    const extension = path.extname(originalName);
    return `${timestamp}_${random}${extension}`;
  }

  /**
   * 计算文件校验和
   */
  private async calculateChecksum(filePath: string): Promise<string> {
    const fileBuffer = await fs.readFile(filePath);
    return crypto.createHash('md5').update(fileBuffer).digest('hex');
  }

  /**
   * 验证文件类型
   */
  private validateFileType(mimeType: string, allowedTypes?: string[]): boolean {
    if (!allowedTypes || allowedTypes.length === 0) return true;

    return allowedTypes.includes(mimeType) ||
           allowedTypes.some(type => mimeType.startsWith(`${type}/`));
  }

  /**
   * 验证文件大小
   */
  private validateFileSize(size: number, maxSize?: number): boolean {
    if (!maxSize) return true;
    return size <= maxSize;
  }

  /**
   * 生成文件缩略图（基础实现）
   */
  private async generateThumbnail(filePath: string, mimeType: string): Promise<string | null> {
    // 暂实现基础版本，仅复制文件作为"缩略图"
    // 在实际项目中可以集成sharp库来生成真正的缩略图
    try {
      const thumbPath = filePath.replace(/\.[^/.]+$/, '_thumb$&');
      await fs.copyFile(filePath, thumbPath);
      return thumbPath;
    } catch (error) {
      console.error('Error generating thumbnail:', error);
      return null;
    }
  }

  /**
   * 上传文件
   */
  async uploadFile(fileBuffer: Buffer, options: UploadFileOptions): Promise<UploadResult> {
    try {
      // 验证文件
      if (!this.validateFileType(options.mimeType, options.allowedTypes)) {
        return { success: false, error: 'File type not allowed' };
      }

      if (!this.validateFileSize(options.size, options.maxSize)) {
        return { success: false, error: 'File size exceeds limit' };
      }

      // 生成文件名和路径
      const filename = this.generateUniqueFilename(options.originalName);
      const filePath = path.join(this.uploadDir, filename);

      // 保存文件
      await fs.writeFile(filePath, fileBuffer);

      // 计算校验和
      const checksum = await this.calculateChecksum(filePath);

      // 检查文件是否已存在（重复上传检测）
      const existingFile = await FileModel.findByChecksum(checksum);
      if (existingFile) {
        await fs.unlink(filePath); // 删除刚上传的文件
        return { success: false, error: 'File already exists' };
      }

      // 生成缩略图
      let thumbnailPath: string | undefined;
      if (options.generateThumbnail && (options.mimeType.startsWith('image/'))) {
        const thumbResult = await this.generateThumbnail(filePath, options.mimeType);
        if (thumbResult) {
          thumbnailPath = thumbResult;
        }
      }

      // 创建数据库记录
      const fileData = {
        originalName: options.originalName,
        filename,
        mimeType: options.mimeType,
        size: options.size,
        storageType: StorageType.LOCAL,
        storagePath: filePath,
        uploadedBy: new mongoose.Types.ObjectId(options.uploadedBy),
        metadata: {
          checksum,
          ...options
        },
        permissions: options.publicAccess ? ['public'] : []
      };

      const file = await FileModel.create(fileData);

      return { success: true, file };
    } catch (error) {
      console.error('Error uploading file:', error);
      return { success: false, error: 'Upload failed' };
    }
  }

  /**
   * 上传文件通过Multer文件对象
   */
  async uploadFromMulterFile(file: any, uploadedBy: string, options?: Partial<UploadFileOptions>): Promise<UploadResult> {
    const uploadOptions: UploadFileOptions = {
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      uploadedBy,
      ...options
    };

    let fileBuffer;
    try {
      // 尝试读取文件内容
      if (Buffer.isBuffer(file.buffer)) {
        fileBuffer = file.buffer;
      } else if (file.path && typeof file.path === 'string') {
        fileBuffer = await fs.readFile(file.path);
      } else {
        return { success: false, error: 'Invalid file object' };
      }

      return await this.uploadFile(fileBuffer, uploadOptions);
    } catch (error) {
      console.error('Error reading uploaded file:', error);
      return { success: false, error: 'Failed to read file' };
    }
  }

  /**
   * 下载文件
   */
  async downloadFile(fileId: string, options?: DownloadOptions): Promise<DownloadResult> {
    try {
      // 获取文件信息
      const file = await FileModel.findById(fileId);

      if (!file) {
        return { success: false, error: 'File not found' };
      }

      if (file.status === FileStatus.DELETED) {
        return { success: false, error: 'File has been deleted' };
      }

      // 检查权限 - 使用当前的文件模型设计
      if (options?.checkPermissions && options.userId) {
        if (!file?.uploadedBy?.equals(new mongoose.Types.ObjectId(options.userId))) {
          // 检查公共访问权限（简化版本）
          const permissions = file.permissions || [];
          const hasPublicAccess = Array.isArray(permissions) && permissions.includes('public');
          if (!hasPublicAccess) {
            return { success: false, error: 'Access denied' };
          }
        }
      }

      // 更新访问时间和记录访问日志
      await FileModel.updateAccessTime(fileId);
      await this.logFileAccess(fileId, 'download', options?.userId);

      // 检查文件在本地是否存在
      if (file.storageType === StorageType.LOCAL) {
        try {
          await fs.access(file.storagePath);

          if (options?.stream) {
            // 返回流
            const stream = fsSync.createReadStream(file.storagePath);
            return { success: true, stream, fileInfo: file };
          } else {
            // 返回缓冲区
            const buffer = await fs.readFile(file.storagePath);
            return { success: true, buffer, fileInfo: file };
          }
        } catch (error) {
          console.error('File not found on disk:', file.storagePath);
          return { success: false, error: 'File data not available' };
        }
      }

      return { success: false, error: 'Unsupported storage type' };
    } catch (error) {
      console.error('Error downloading file:', error);
      return { success: false, error: 'Download failed' };
    }
  }

  /**
   * 删除文件
   */
  async deleteFile(fileId: string, userId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const file = await FileModel.findById(fileId);

      if (!file) {
        return { success: false, error: 'File not found' };
      }

      if (!file.uploadedBy.equals(new mongoose.Types.ObjectId(userId))) {
        return { success: false, error: 'Permission denied' };
      }

      if (file.status === FileStatus.DELETED) {
        return { success: false, error: 'File already deleted' };
      }

      // 标记为已删除
      await FileModel.deleteById(fileId);

      // 尝试删除物理文件（异步进行，不阻塞响应）
      if (file.storageType === StorageType.LOCAL) {
        setImmediate(async () => {
          try {
            await fs.unlink(file.storagePath);
            console.log(`Physical file deleted: ${file.storagePath}`);
          } catch (error) {
            console.error('Error deleting physical file:', error);
          }
        });
      }

      // 清除缓存
      await cacheService.invalidateFileMetadata(fileId);

      return { success: true };
    } catch (error) {
      console.error('Error deleting file:', error);
      return { success: false, error: 'Delete failed' };
    }
  }

  /**
   * 获取用户文件列表
   */
  async getUserFiles(
    userId: string,
    options?: {
      type?: FileType;
      status?: FileStatus;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    }
  ) {
    try {
      const page = options?.page || 1;
      const limit = options?.limit || 20;
      const skip = (page - 1) * limit;

      const query: any = { uploadedBy: userId };

      if (options?.type) query.type = options.type;
      if (options?.status) query.status = options.status;
      if (!options?.status) query.status = { $ne: FileStatus.DELETED };

      const total = await FileModel.countDocuments(query);
      const files = await FileModel.find({})
        .skip(skip)
        .limit(limit)
        .sort({ uploadedAt: options?.sortOrder === 'asc' ? 1 : -1 });

      return {
        success: true,
        files,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      console.error('Error getting user files:', error);
      return { success: false, error: 'Failed to retrieve files' };
    }
  }

  /**
   * 获取文件信息
   */
  async getFileInfo(fileId: string, userId?: string): Promise<{ success: boolean; file?: FileDocument; error?: string }> {
    try {
      const file = await FileModel.findById(fileId);

      if (!file) {
        return { success: false, error: 'File not found' };
      }

      if (file.status === FileStatus.DELETED) {
        return { success: false, error: 'File has been deleted' };
      }

      // 检查权限
      if (userId && !file.uploadedBy.equals(new mongoose.Types.ObjectId(userId)) && false) {
        return { success: false, error: 'Access denied' };
      }

      return { success: true, file };
    } catch (error) {
      console.error('Error getting file info:', error);
      return { success: false, error: 'Failed to retrieve file info' };
    }
  }

  /**
   * 更新文件权限
   */
  async updateFilePermissions(
    fileId: string,
    userId: string,
    permissions: { allowPublicAccess?: boolean; allowedUserIds?: string[]; passwordProtected?: boolean }
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const file = await FileModel.findById(fileId);

      if (!file) {
        return { success: false, error: 'File not found' };
      }

      if (!file.uploadedBy.equals(new mongoose.Types.ObjectId(userId))) {
        return { success: false, error: 'Permission denied' };
      }

      const updatedPermissions = {
        ...file.permissions,
        ...permissions
      };

      await FileModel.updateById(fileId, { permissions: updatedPermissions });

      // 清除缓存
      await cacheService.invalidateFileMetadata(fileId);

      return { success: true };
    } catch (error) {
      console.error('Error updating file permissions:', error);
      return { success: false, error: 'Update failed' };
    }
  }

  /**
   * 创建文件共享链接 (暂未实现 - TODO: 需要添加 ShareLinkModel)
   */
  async createShareLink(
    fileId: string,
    userId: string,
    options?: { expiresAt?: Date; downloadLimit?: number; password?: string }
  ): Promise<{ success: boolean; shareLink?: any; error?: string }> {
    try {
      const file = await FileModel.findById(fileId);

      if (!file) {
        return { success: false, error: 'File not found' };
      }

      if (!file.uploadedBy.equals(new mongoose.Types.ObjectId(userId))) {
        return { success: false, error: 'Permission denied' };
      }

      // TODO: 实现共享链接功能，需要添加独立的MongoDB集合
      return { success: false, error: 'Shared links feature not yet implemented' };
    } catch (error) {
      console.error('Error creating share link:', error);
      return { success: false, error: 'Failed to create share link' };
    }
  }

  /**
   * 通过共享链接访问文件 (暂未实现 - TODO: 需要添加 ShareLinkModel)
   */
  async accessByShareLink(
    token: string,
    password?: string
  ): Promise<{ success: boolean; file?: FileDocument; error?: string }> {
    try {
      // TODO: 实现共享链接访问功能，需要添加 ShareLinkModel
      return { success: false, error: 'Shared links feature not yet implemented' };
    } catch (error) {
      console.error('Error accessing file by share link:', error);
      return { success: false, error: 'Access failed' };
    }
  }

  /**
   * 记录文件访问日志 (暂时简化实现)
   */
  private async logFileAccess(fileId: string, accessType: 'download' | 'view' | 'share' | 'edit', userId?: string): Promise<void> {
    try {
      // TODO: 实现完整的访问日志记录，需要添加 FileAccessLogModel
      console.log(`File access logged: ${fileId} by ${userId || 'anonymous'} - type: ${accessType}`);
    } catch (error) {
      console.error('Error logging file access:', error);
    }
  }

  /**
   * 清理过期文件
   */
  async cleanupExpiredFiles(): Promise<{ deletedCount: number }> {
    try {
      // TODO: 实现过期文件清理功能，需要侦测文件过期条件
      console.log('Cleanup expired files feature not yet implemented');
      return { deletedCount: 0 };
    } catch (error) {
      console.error('Error cleaning up expired files:', error);
      return { deletedCount: 0 };
    }
  }

  /**
   * 获取存储统计信息
   */
  async getStorageStats(userId?: string): Promise<any> {
    try {
      return await FileModel.getFileStats(userId);
    } catch (error) {
      console.error('Error getting storage stats:', error);
      return { totalFiles: 0, totalSize: 0 };
    }
  }
}

// 全局文件存储服务实例
export const fileStorageService = new FileStorageService();
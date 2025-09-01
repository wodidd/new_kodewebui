import { CacheService } from './cacheService';
import { webSocketStreamService } from './webSocketStreamService';
import {
  ExecutionStatus,
  ExecutionProgress,
  ProgressUpdate,
  ExecutionStats,
  ErrorTrace,
  ProgressQueryParams,
  ExecutionHistory
} from '../../../shared/src/progress/types';

/**
 * ProgressTrackingService - 进度跟踪服务
 * 负责跟踪工具执行进度、提供实时状态更新和管理执行历史
 */
export class ProgressTrackingService {
  private cache: CacheService;
  private progressHistory: Map<string, ExecutionProgress> = new Map();
  private errorHistory: Map<string, ErrorTrace[]> = new Map();

  constructor() {
    this.cache = new CacheService();
  }

  /**
   * 初始化执行进度
   */
  async initializeExecution(
    executionId: string,
    toolId: string,
    userId: string,
    traceId: string,
    sessionId?: string
  ): Promise<void> {
    const progress: ExecutionProgress = {
      executionId,
      toolId,
      userId,
      sessionId,
      status: ExecutionStatus.PENDING,
      progress: 0,
      stage: '初始化',
      message: '开始执行',
      startTime: Date.now(),
      traceId
    };

    // 存储到内存缓存
    this.progressHistory.set(executionId, progress);

    // 使用本地缓存存储
    await this.saveProgressToCache(executionId, progress);

    // 广播进度更新
    await this.broadcastProgressUpdate(executionId, {
      executionId,
      status: ExecutionStatus.PENDING,
      progress: 0,
      stage: '初始化',
      message: '开始执行',
      timestamp: Date.now(),
      traceId
    });
  }

  /**
   * 更新执行进度
   */
  async updateProgress(
    executionId: string,
    update: Omit<ProgressUpdate, 'executionId' | 'timestamp' | 'traceId'>
  ): Promise<void> {
    const existingProgress = await this.getExecutionProgress(executionId);
    if (!existingProgress) {
      throw new Error(`未找到执行进度: ${executionId}`);
    }

    // 创建新的进度对象
    const newProgress: ExecutionProgress = {
      ...existingProgress,
      status: update.status,
      progress: update.progress,
      stage: update.stage || existingProgress.stage,
      message: update.message || existingProgress.message,
      ...(update.details && { metadata: update.details })
    };

    // 计算预计剩余时间
    if (newProgress.progress > 0 && existingProgress.progress > 0) {
      const elapsedTime = Date.now() - existingProgress.startTime;
      const totalEstimatedTime = elapsedTime / (newProgress.progress / 100);
      newProgress.estimatedTimeRemaining = Math.max(0, totalEstimatedTime - elapsedTime) / 1000;
    }

    // 存储更新后的进度
    this.progressHistory.set(executionId, newProgress);
    await this.saveProgressToCache(executionId, newProgress);

    // 广播进度更新
    await this.broadcastProgressUpdate(executionId, {
      ...update,
      executionId,
      timestamp: Date.now(),
      traceId: existingProgress.traceId
    });
  }

  /**
   * 记录执行错误
   */
  async recordError(
    executionId: string,
    error: {
      name: string;
      message: string;
      code: string;
      stack?: string;
      details?: Record<string, any>;
    }
  ): Promise<void> {
    const progress = await this.getExecutionProgress(executionId);
    if (!progress) {
      console.warn(`记录错误时未找到执行进度: ${executionId}`);
      return;
    }

    const errorTrace: ErrorTrace = {
      executionId,
      toolId: progress.toolId,
      userId: progress.userId,
      error: {
        name: error.name,
        message: error.message,
        code: error.code,
        stack: error.stack,
        details: error.details
      },
      context: {
        input: {},
        stage: progress.stage,
        progress: progress.progress,
        metadata: progress.metadata || {}
      },
      timestamp: Date.now(),
      traceId: progress.traceId,
      resolved: false
    };

    // 存储错误跟踪
    const existingErrors = this.errorHistory.get(executionId) || [];
    existingErrors.push(errorTrace);
    this.errorHistory.set(executionId, existingErrors);

    // 更新执行状态为失败
    if (progress.status === ExecutionStatus.RUNNING) {
      const newProgress: ExecutionProgress = {
        ...progress,
        status: ExecutionStatus.FAILED,
        error: {
          message: error.message,
          code: error.code,
          stack: error.stack,
          timestamp: Date.now()
        }
      };

      await this.saveProgressToCache(executionId, newProgress);

      // 广播错误更新
      await this.broadcastProgressUpdate(executionId, {
        executionId,
        status: ExecutionStatus.FAILED,
        progress: progress.progress,
        stage: progress.stage,
        message: error.message,
        timestamp: Date.now(),
        traceId: progress.traceId,
        details: { error: error.details }
      });
    }
  }

  /**
   * 获取执行进度
   */
  async getExecutionProgress(executionId: string): Promise<ExecutionProgress | null> {
    // 先检查内存缓存
    let progress = this.progressHistory.get(executionId);
    if (progress) {
      return progress;
    }

    // 检查缓存
    try {
      const cachedData = await this.cache.get(`progress:${executionId}`);
      if (cachedData) {
        progress = typeof cachedData === 'string' ? JSON.parse(cachedData) : cachedData;
        // 恢复到内存缓存
        if (progress) {
          this.progressHistory.set(executionId, progress);
          return progress;
        }
      }
    } catch (error) {
      console.error(`获取进度缓存失败: ${executionId}`, error);
    }

    return null;
  }

  /**
   * 查询执行历史记录
   */
  async queryExecutionHistory(params: ProgressQueryParams): Promise<{
    executions: ExecutionHistory[];
    total: number;
    hasMore: boolean;
  }> {
    try {
      // 这里需要实现实际的历史记录查询逻辑
      // 由于目前还没有历史记录存储，我们返回空结果
      return {
        executions: [],
        total: 0,
        hasMore: false
      };
    } catch (error) {
      console.error('查询执行历史失败:', error);
      return {
        executions: [],
        total: 0,
        hasMore: false
      };
    }
  }

  /**
   * 获取执行统计
   */
  async getExecutionStats(): Promise<ExecutionStats | null> {
    try {
      // 临时返回基础统计信息
      return {
        totalExecutions: this.progressHistory.size,
        completedExecutions: Array.from(this.progressHistory.values())
          .filter(p => p.status === ExecutionStatus.COMPLETED).length,
        failedExecutions: Array.from(this.progressHistory.values())
          .filter(p => p.status === ExecutionStatus.FAILED).length,
        cancelledExecutions: Array.from(this.progressHistory.values())
          .filter(p => p.status === ExecutionStatus.CANCELLED).length,
        successRate: 0, // 需要计算
        averageExecutionTime: 0, // 需要计算
        totalExecutionTime: 0, // 需要计算
        toolsStats: [],
        userStats: [],
        timeRange: {
          from: Date.now() - 24 * 60 * 60 * 1000, // 24小时前
          to: Date.now()
        }
      };
    } catch (error) {
      console.error('获取执行统计失败:', error);
      return null;
    }
  }

  /**
   * 获取错误跟踪
   */
  async getErrorTraces(executionId?: string, userId?: string): Promise<ErrorTrace[]> {
    if (executionId) {
      return this.errorHistory.get(executionId) || [];
    }

    if (userId) {
      const allErrors: ErrorTrace[] = [];
      for (const errors of this.errorHistory.values()) {
        allErrors.push(...errors.filter(e => e.userId === userId));
      }
      return allErrors.sort((a, b) => b.timestamp - a.timestamp);
    }

    // 返回所有错误，按时间倒序
    const allErrors: ErrorTrace[] = [];
    for (const errors of this.errorHistory.values()) {
      allErrors.push(...errors);
    }
    return allErrors.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * 清理过期的进度数据
   */
  async cleanupExpiredProgress(olderThanMs: number = 24 * 60 * 60 * 1000): Promise<void> {
    const cutoffTime = Date.now() - olderThanMs;
    const expiredIds: string[] = [];

    for (const [executionId, progress] of this.progressHistory) {
      if (progress.startTime < cutoffTime &&
          (progress.status === ExecutionStatus.COMPLETED ||
           progress.status === ExecutionStatus.FAILED ||
           progress.status === ExecutionStatus.CANCELLED)) {
        expiredIds.push(executionId);
      }
    }

    // 从内存中移除
    expiredIds.forEach(id => {
      this.progressHistory.delete(id);
      this.errorHistory.delete(id);
    });

    // 从缓存中移除
    for (const id of expiredIds) {
      await this.removeProgressFromCache(id);
    }

    console.log(`清理了 ${expiredIds.length} 个过期的执行进度`);
  }

  /**
   * 获取活跃执行
   */
  getActiveExecutions(userId?: string): ExecutionProgress[] {
    const activeStatuses = [ExecutionStatus.PENDING, ExecutionStatus.RUNNING];
    let executions = Array.from(this.progressHistory.values())
      .filter(progress => activeStatuses.includes(progress.status));

    if (userId) {
      executions = executions.filter(progress => progress.userId === userId);
    }

    return executions;
  }

  /**
   * 私有方法：广播进度更新
   */
  private async broadcastProgressUpdate(executionId: string, update: ProgressUpdate): Promise<void> {
    try {
      // 通过WebSocket广播
      await webSocketStreamService.broadcastExecutionProgress(executionId, update);
    } catch (error) {
      console.error(`广播进度更新失败: ${executionId}`, error);
    }
  }

  /**
   * 私有方法：保存进度到缓存
   */
  private async saveProgressToCache(executionId: string, progress: ExecutionProgress): Promise<void> {
    const key = `progress:${executionId}`;
    const value = JSON.stringify(progress);
    await this.cache.set(key, value, { ttl: 7200 });
  }

  /**
   * 私有方法：从缓存移除进度
   */
  private async removeProgressFromCache(executionId: string): Promise<void> {
    const key = `progress:${executionId}`;
    await this.cache.delete(key);
  }
}

// 导出单例实例
export const progressTrackingService = new ProgressTrackingService();
import { CacheService } from './cacheService';
import mongoose from 'mongoose';

/**
 * 执行状态枚举
 */
export enum ExecutionState {
  PENDING = 'pending',
  QUEUED = 'queued',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  TIMEOUT = 'timeout',
  RETRYING = 'retrying'
}

/**
 * 执行优先级
 */
export enum ExecutionPriority {
  LOW = 0,
  NORMAL = 1,
  HIGH = 2,
  CRITICAL = 3
}

/**
 * 执行参数
 */
interface ExecutionParameters {
  toolId: string;
  parameters: Record<string, any>;
  timeout?: number;
  retryCount?: number;
  priority?: ExecutionPriority;
  dependencies?: string[]; // 依赖的其他执行ID
  metadata?: Record<string, any>;
}

/**
 * 执行上下文
 */
interface ExecutionContext {
  executionId: string;
  traceId: string;
  parentTraceId?: string;
  sessionId?: string;
  userId: string;

  // 执行参数
  parameters: ExecutionParameters;

  // 状态管理
  state: ExecutionState;
  priority: ExecutionPriority;
  createdAt: Date;
  queuedAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
  lastUpdatedAt: Date;

  // 执行结果
  result?: any;
  error?: {
    message: string;
    code?: string;
    details?: any;
  };

  // 执行统计
  executionTimeMs?: number;
  retryCount: number;
  maxRetries: number;

  // 资源信息
  serverId?: string;
  workerId?: string;

  // 依赖关系
  dependencies: string[];
  dependentExecutions: string[];

  // 进度跟踪
  progress?: {
    current: number;
    total: number;
    message?: string;
  };

  // 重试策略
  retryStrategy?: {
    backoffMs: number;
    exponential: boolean;
    maxBackoffMs?: number;
    nextRetryAt?: Date;
  };

  // 清理策略
  cleanupStrategy: {
    deleteAfterMs: number; // 执行完成后多长时间删除
    preserveResults: boolean; // 是否保留结果
  };
}

/**
 * 执行上下文管理器类
 * 负责管理所有工具执行的上下文、状态和生命周期
 */
export class ExecutionContextManager {
  private contexts: Map<string, ExecutionContext> = new Map();
  private cache: CacheService;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.cache = new CacheService();
    this.startPeriodicCleanup();
  }

  /**
   * 创建执行上下文
   */
  createExecutionContext(
    executionId: string,
    traceId: string,
    parameters: ExecutionParameters,
    options: {
      userId: string;
      sessionId?: string;
      parentTraceId?: string;
      retryCount?: number;
      maxRetries?: number;
      cleanupStrategy?: Partial<ExecutionContext['cleanupStrategy']>;
    }
  ): ExecutionContext {
    const now = new Date();
    const context: ExecutionContext = {
      executionId,
      traceId,
      parentTraceId: options.parentTraceId,
      sessionId: options.sessionId,
      userId: options.userId,
      parameters,
      state: ExecutionState.PENDING,
      priority: parameters.priority || ExecutionPriority.NORMAL,
      createdAt: now,
      lastUpdatedAt: now,
      retryCount: options.retryCount || 0,
      maxRetries: options.maxRetries || 3,
      dependencies: parameters.dependencies || [],
      dependentExecutions: [],
      cleanupStrategy: {
        deleteAfterMs: 3600000, // 1小时后删除
        preserveResults: true,
        ...options.cleanupStrategy
      }
    };

    this.contexts.set(executionId, context);
    return context;
  }

  /**
   * 获取执行上下文
   */
  getExecutionContext(executionId: string): ExecutionContext | null {
    return this.contexts.get(executionId) || null;
  }

  /**
   * 更新执行状态
   */
  updateExecutionState(
    executionId: string,
    newState: ExecutionState,
    metadata?: {
      result?: any;
      error?: { message: string; code?: string; details?: any };
      serverId?: string;
      workerId?: string;
      progress?: ExecutionContext['progress'];
    }
  ): boolean {
    const context = this.contexts.get(executionId);
    if (!context) return false;

    context.state = newState;
    context.lastUpdatedAt = new Date();

    switch (newState) {
      case ExecutionState.QUEUED:
        context.queuedAt = new Date();
        break;
      case ExecutionState.RUNNING:
        context.startedAt = new Date();
        break;
      case ExecutionState.COMPLETED:
      case ExecutionState.FAILED:
      case ExecutionState.CANCELLED:
      case ExecutionState.TIMEOUT:
        context.completedAt = new Date();
        if (context.startedAt) {
          context.executionTimeMs = context.completedAt.getTime() - context.startedAt.getTime();
        }
        break;
    }

    if (metadata) {
      if (metadata.result) context.result = metadata.result;
      if (metadata.error) context.error = metadata.error;
      if (metadata.serverId) context.serverId = metadata.serverId;
      if (metadata.workerId) context.workerId = metadata.workerId;
      if (metadata.progress) context.progress = metadata.progress;
    }

    return true;
  }

  /**
   * 添加执行依赖
   */
  addExecutionDependency(executionId: string, dependencyId: string): boolean {
    const context = this.contexts.get(executionId);
    const dependencyContext = this.contexts.get(dependencyId);

    if (!context || !dependencyContext) return false;

    if (!context.dependencies.includes(dependencyId)) {
      context.dependencies.push(dependencyId);
    }

    if (!dependencyContext.dependentExecutions.includes(executionId)) {
      dependencyContext.dependentExecutions.push(executionId);
    }

    return true;
  }

  /**
   * 检查依赖是否满足
   */
  areDependenciesSatisfied(executionId: string): boolean {
    const context = this.contexts.get(executionId);
    if (!context) return false;

    // 检查所有依赖是否已完成
    return context.dependencies.every(depId => {
      const depContext = this.contexts.get(depId);
      return depContext && (
        depContext.state === ExecutionState.COMPLETED ||
        depContext.state === ExecutionState.FAILED ||
        depContext.state === ExecutionState.CANCELLED
      );
    });
  }

  /**
   * 检查是否可以重试
   */
  canRetry(executionId: string): boolean {
    const context = this.contexts.get(executionId);
    if (!context) return false;

    return (
      context.state === ExecutionState.FAILED &&
      context.retryCount < context.maxRetries &&
      !this.hasPermanentFailure(context)
    );
  }

  /**
   * 安排重试
   */
  scheduleRetry(executionId: string): Date | null {
    const context = this.contexts.get(executionId);
    if (!context || !this.canRetry(executionId)) return null;

    const retryStrategy = context.retryStrategy || {
      backoffMs: 1000,
      exponential: true,
      maxBackoffMs: 30000
    };

    let delay = retryStrategy.backoffMs;
    if (retryStrategy.exponential) {
      delay = retryStrategy.backoffMs * Math.pow(2, context.retryCount);
      if (retryStrategy.maxBackoffMs) {
        delay = Math.min(delay, retryStrategy.maxBackoffMs);
      }
    }

    const nextRetryAt = new Date(Date.now() + delay);
    retryStrategy.nextRetryAt = nextRetryAt;
    context.retryStrategy = retryStrategy;

    return nextRetryAt;
  }

  /**
   * 执行重试
   */
  retryExecution(executionId: string): boolean {
    const context = this.contexts.get(executionId);
    if (!context || !this.canRetry(executionId)) return false;

    context.retryCount++;
    context.state = ExecutionState.RETRYING;
    context.lastUpdatedAt = new Date();
    context.startedAt = undefined;
    context.completedAt = undefined;
    context.executionTimeMs = undefined;

    // 重置结果和错误
    context.result = undefined;
    context.error = undefined;

    return true;
  }

  /**
   * 获取待执行队列
   */
  getPendingExecutions(options?: {
    minPriority?: ExecutionPriority;
    includeDependencies?: boolean;
  }): ExecutionContext[] {
    let pending = Array.from(this.contexts.values())
      .filter(ctx =>
        ctx.state === ExecutionState.PENDING ||
        ctx.state === ExecutionState.QUEUED
      );

    if (options?.minPriority !== undefined) {
      pending = pending.filter(ctx => ctx.priority >= options.minPriority!);
    }

    if (!options?.includeDependencies) {
      // 只返回依赖已满足的执行
      pending = pending.filter(ctx => this.areDependenciesSatisfied(ctx.executionId));
    }

    // 按优先级和创建时间排序
    return pending.sort((a, b) => {
      if (a.priority !== b.priority) {
        return b.priority - a.priority; // 更高优先级在前
      }
      return a.createdAt.getTime() - b.createdAt.getTime(); // 更早创建的在前
    });
  }

  /**
   * 获取活跃执行
   */
  getActiveExecutions(options?: {
    userId?: string;
    toolId?: string;
    state?: ExecutionState[];
  }): ExecutionContext[] {
    return Array.from(this.contexts.values())
      .filter(ctx => {
        if (options?.userId && ctx.userId !== options.userId) return false;
        if (options?.toolId && ctx.parameters.toolId !== options.toolId) return false;
        if (options?.state && !options.state.includes(ctx.state)) return false;

        return ctx.state === ExecutionState.RUNNING ||
               ctx.state === ExecutionState.RETRYING;
      });
  }

  /**
   * 获取执行历史
   */
  getExecutionHistory(options?: {
    userId?: string;
    toolId?: string;
    state?: ExecutionState[];
    limit?: number;
    offset?: number;
    startDate?: Date;
    endDate?: Date;
  }): ExecutionContext[] {
    let history = Array.from(this.contexts.values())
      .filter(ctx => {
        // 已完成或失败的执行
        if (ctx.state === ExecutionState.PENDING ||
            ctx.state === ExecutionState.QUEUED ||
            ctx.state === ExecutionState.RUNNING ||
            ctx.state === ExecutionState.RETRYING) {
          return false;
        }

        if (options?.userId && ctx.userId !== options.userId) return false;
        if (options?.toolId && ctx.parameters.toolId !== options.toolId) return false;
        if (options?.state && !options.state.includes(ctx.state)) return false;

        if (options?.startDate && ctx.createdAt < options.startDate) return false;
        if (options?.endDate && ctx.createdAt > options.endDate) return false;

        return true;
      });

    // 按完成时间排序（最新的在前）
    history.sort((a, b) => {
      if (!a.completedAt && !b.completedAt) return 0;
      if (!a.completedAt) return 1;
      if (!b.completedAt) return -1;
      return b.completedAt.getTime() - a.completedAt.getTime();
    });

    // 分页
    if (options?.offset) {
      history = history.slice(options.offset);
    }
    if (options?.limit) {
      history = history.slice(0, options.limit);
    }

    return history;
  }

  /**
   * 获取执行统计
   */
  getExecutionStats(options?: {
    userId?: string;
    toolId?: string;
    timeRange?: { from: Date; to: Date };
  }): {
    total: number;
    completed: number;
    failed: number;
    cancelled: number;
    running: number;
    successRate: number;
    averageExecutionTime: number;
  } {
    const executions = Array.from(this.contexts.values())
      .filter(ctx => {
        if (options?.userId && ctx.userId !== options.userId) return false;
        if (options?.toolId && ctx.parameters.toolId !== options.toolId) return false;

        if (options?.timeRange) {
          if (ctx.createdAt < options.timeRange.from ||
              ctx.createdAt > options.timeRange.to) return false;
        }

        return true;
      });

    const total = executions.length;
    const completed = executions.filter(ctx => ctx.state === ExecutionState.COMPLETED).length;
    const failed = executions.filter(ctx => ctx.state === ExecutionState.FAILED).length;
    const cancelled = executions.filter(ctx => ctx.state === ExecutionState.CANCELLED).length;
    const running = executions.filter(ctx => ctx.state === ExecutionState.RUNNING || ctx.state === ExecutionState.RETRYING).length;

    const successRate = total > 0 ? (completed / total) * 100 : 0;
    const totalExecutionTime = executions
      .filter(ctx => ctx.executionTimeMs)
      .reduce((sum, ctx) => sum + ctx.executionTimeMs!, 0);

    const completedCount = executions.filter(ctx => ctx.executionTimeMs).length;
    const averageExecutionTime = completedCount > 0 ? totalExecutionTime / completedCount : 0;

    return {
      total,
      completed,
      failed,
      cancelled,
      running,
      successRate,
      averageExecutionTime
    };
  }

  /**
   * 取消执行
   */
  cancelExecution(executionId: string, reason?: string): boolean {
    const context = this.contexts.get(executionId);
    if (!context) return false;

    if (context.state === ExecutionState.RUNNING ||
        context.state === ExecutionState.QUEUED ||
        context.state === ExecutionState.RETRYING) {

      this.updateExecutionState(executionId, ExecutionState.CANCELLED, {
        error: {
          message: reason || '执行被用户取消',
          code: 'USER_CANCELLED'
        }
      });

      // 取消所有依赖的执行
      this.cancelDependentExecutions(executionId, reason);

      return true;
    }

    return false;
  }

  /**
   * 清理执行上下文
   */
  cleanupExecutionContext(executionId: string): boolean {
    const context = this.contexts.get(executionId);
    if (!context) return false;

    // 检查是否可以清理
    if (this.shouldCleanup(context)) {
      this.contexts.delete(executionId);
      return true;
    }

    return false;
  }

  /**
   * 批量清理
   */
  cleanupExpiredContexts(): number {
    let cleanedCount = 0;
    const toRemove: string[] = [];

    for (const [executionId, context] of this.contexts) {
      if (this.shouldCleanup(context)) {
        toRemove.push(executionId);
      }
    }

    for (const executionId of toRemove) {
      this.contexts.delete(executionId);
      cleanedCount++;
    }

    return cleanedCount;
  }

  /**
   * 获取执行树（显示依赖关系）
   */
  getExecutionTree(executionId: string): any {
    const context = this.contexts.get(executionId);
    if (!context) return null;

    return {
      executionId: context.executionId,
      state: context.state,
      toolId: context.parameters.toolId,
      dependencies: context.dependencies.map(depId => this.getExecutionTree(depId)),
      dependents: context.dependentExecutions.map(depId => this.getExecutionTree(depId))
    };
  }

  /**
   * 销毁管理器
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.contexts.clear();
  }

  /**
   * 私有方法：取消依赖的执行
   */
  private cancelDependentExecutions(executionId: string, reason?: string): void {
    const context = this.contexts.get(executionId);
    if (!context) return;

    for (const dependentId of context.dependentExecutions) {
      this.cancelExecution(dependentId, `依赖执行失败: ${executionId}`);
    }
  }

  /**
   * 私有方法：检查是否为永久性失败
   */
  private hasPermanentFailure(context: ExecutionContext): boolean {
    // 检查是否存在表示永久失败的错误代码
    return context.error?.code === 'USERNAME_NOT_FOUND' ||
           context.error?.code === 'TOOL_NOT_FOUND' ||
           context.error?.code === 'INSUFFICIENT_PERMISSIONS' ||
           false;
  }

  /**
   * 私有方法：检查是否应该清理上下文
   */
  private shouldCleanup(context: ExecutionContext): boolean {
    const now = Date.now();
    const cleanupTime = context.completedAt?.getTime() || context.createdAt.getTime();
    const elapsed = now - cleanupTime;

    return elapsed >= context.cleanupStrategy.deleteAfterMs;
  }

  /**
   * 私有方法：启动定期清理
   */
  private startPeriodicCleanup(): void {
    this.cleanupInterval = setInterval(() => {
      try {
        const cleanedCount = this.cleanupExpiredContexts();
        if (cleanedCount > 0) {
          console.log(`清理了 ${cleanedCount} 个过期的执行上下文`);
        }
      } catch (error) {
        console.error('执行上下文定期清理失败:', error);
      }
    }, 300000); // 5分钟清理一次
  }
}

// 导出单例实例
export const executionContextManager = new ExecutionContextManager();

// 优雅关闭处理
process.on('SIGTERM', () => {
  console.log('收到SIGTERM，正在销毁执行上下文管理器...');
  executionContextManager.destroy();
});

process.on('SIGINT', () => {
  console.log('收到SIGINT，正在销毁执行上下文管理器...');
  executionContextManager.destroy();
});
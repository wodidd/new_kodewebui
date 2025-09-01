import { mcpClient, MCPClientError, ConnectionStatus } from './mcpClient';
import { ToolModel, ToolExecutionLogDocument } from '../models/tool.model';
import { CacheService } from './cacheService';
import { progressTrackingService } from './progressTrackingService';
import { toolPermissionService, PermissionType } from './toolPermissionService';
import { executionContextManager } from './executionContextManager';
import mongoose from 'mongoose';
import { ExecutionStatus } from '../../../shared/src/progress/types';
import { v4 as uuidv4 } from 'uuid';

/**
 * 执行请求参数
 */
interface ExecutionRequest {
  toolId: string;
  parameters: Record<string, any>;
  userId: string;
  traceId?: string;
  sessionId?: string;
  timeout?: number;
  priority?: number;
  dependencies?: string[];
  metadata?: Record<string, any>;
}

/**
 * 执行选项
 */
interface ExecutionOptions {
  maxConcurrency?: number;
  defaultTimeout?: number;
  retryAttempts?: number;
  enableCaching?: boolean;
  enableProgressTracking?: boolean;
}

/**
 * 工具执行引擎
 * 负责管理工具的执行队列、资源分配、错误处理和重试机制
 */
export class ToolExecutionEngine {
  private executionQueue: any[] = [];
  private activeExecutions: Map<string, { context: any; timeout?: NodeJS.Timeout }> = new Map();
  private cacheService: CacheService;
  private maxConcurrency: number;
  private defaultTimeout: number;
  private retryAttempts: number;
  private processingInterval?: NodeJS.Timeout;

  constructor(options: ExecutionOptions = {}) {
    this.cacheService = new CacheService();
    this.maxConcurrency = options.maxConcurrency || 10;
    this.defaultTimeout = options.defaultTimeout || 30000; // 30秒默认超时
    this.retryAttempts = options.retryAttempts || 3;

    // 启动队列处理器
    this.startQueueProcessor();
  }

  /**
   * 执行工具
   */
  async executeTool(request: ExecutionRequest): Promise<{ executionId: string; status: ExecutionStatus }> {
    try {
      // 生成执行ID和traceId
      const executionId = uuidv4();
      const traceId = request.traceId || uuidv4();

      // 检查权限
      const permission = await toolPermissionService.checkToolPermission(
        request.userId,
        request.toolId,
        PermissionType.EXECUTE
      );

      if (!permission.allowed) {
        throw new Error(`权限不足: ${permission.reason}`);
      }

      // 创建执行上下文
      const context = executionContextManager.createExecutionContext(
        executionId,
        traceId,
        {
          toolId: request.toolId,
          parameters: request.parameters,
          timeout: request.timeout,
          priority: request.priority || 1,
          dependencies: request.dependencies || [],
          metadata: request.metadata
        },
        {
          userId: request.userId,
          sessionId: request.sessionId,
          retryCount: 0,
          maxRetries: this.retryAttempts
        }
      );

      // 设置执行状态为队列中
      executionContextManager.updateExecutionState(executionId, 'queued' as any);

      // 放入队列等待执行
      this.executionQueue.push(context);

      // 初始化进度跟踪
      if (progressTrackingService) {
        await progressTrackingService.initializeExecution(
          executionId,
          request.toolId,
          request.userId,
          traceId,
          request.sessionId
        );
      }

      // 如果队列未满且有足够的并发能力，立即开始处理
      this.processQueue();

      return {
        executionId,
        status: 'queued' as ExecutionStatus
      };
    } catch (error) {
      console.error('工具执行请求失败:', error);
      throw error;
    }
  }

  /**
   * 取消执行
   */
  async cancelExecution(executionId: string): Promise<boolean> {
    try {
      // 检查是否在活跃执行中
      const activeExecution = this.activeExecutions.get(executionId);
      if (activeExecution) {
        // 清除超时定时器
        if (activeExecution.timeout) {
          clearTimeout(activeExecution.timeout);
        }

        // 标记为已取消
        executionContextManager.updateExecutionState(executionId, 'cancelled' as any);

        // 从活跃执行中移除
        this.activeExecutions.delete(executionId);
        return true;
      }

      // 检查队列中是否有这个执行
      const queueIndex = this.executionQueue.findIndex(ctx => ctx.executionId === executionId);
      if (queueIndex >= 0) {
        this.executionQueue.splice(queueIndex, 1);
        executionContextManager.updateExecutionState(executionId, 'cancelled' as any);
        return true;
      }

      return false;
    } catch (error) {
      console.error('取消执行失败:', error);
      return false;
    }
  }

  /**
   * 获取执行状态
   */
  getExecutionStatus(executionId: string): any {
    return executionContextManager.getExecutionContext(executionId);
  }

  /**
   * 获取执行结果
   */
  async getExecutionResult(executionId: string): Promise<any> {
    const context = this.getExecutionStatus(executionId);
    if (!context) {
      throw new Error('执行ID不存在');
    }

    if (context.state !== 'completed') {
      throw new Error(`执行还未完成，当前状态: ${context.state}`);
    }

    return context.result;
  }

  /**
   * 处理执行队列
   */
  private processQueue(): void {
    const availableSlots = this.maxConcurrency - this.activeExecutions.size;
    if (availableSlots <= 0) return;

    // 按优先级排序并获取待执行项目
    this.executionQueue.sort((a, b) => b.priority - a.priority);

    for (let i = 0; i < Math.min(availableSlots, this.executionQueue.length); i++) {
      const context = this.executionQueue.shift();
      if (context && this.canExecuteContext(context)) {
        this.startExecution(context);
      }
    }
  }

  /**
   * 检查上下文是否可以执行
   */
  private canExecuteContext(context: any): boolean {
    // 检查依赖是否满足
    return executionContextManager.areDependenciesSatisfied(context.executionId);
  }

  /**
   * 开始执行
   */
  private async startExecution(context: any): Promise<void> {
    try {
      // 更新状态为运行中
      executionContextManager.updateExecutionState(context.executionId, 'running' as any);

      // 创建超时定时器
      const timeout = setTimeout(() => {
        this.handleExecutionTimeout(context.executionId);
      }, context.parameters.timeout || this.defaultTimeout);

      // 保存活跃执行
      this.activeExecutions.set(context.executionId, { context, timeout });

      // 执行工具
      const result = await this.performToolExecution(context);

      // 执行成功
      this.handleExecutionSuccess(context.executionId, result);

    } catch (error) {
      // 执行失败
      this.handleExecutionFailure(context.executionId, error);
    } finally {
      // 清理活跃执行
      const activeExecution = this.activeExecutions.get(context.executionId);
      if (activeExecution && activeExecution.timeout) {
        clearTimeout(activeExecution.timeout);
      }
      this.activeExecutions.delete(context.executionId);

      // 处理队列中的下一个任务
      this.processQueue();
    }
  }

  /**
   * 执行工具调用
   */
  private async performToolExecution(context: any): Promise<any> {
    try {
      // 获取工具信息
      const tool = await this.getToolInfo(context.parameters.toolId);
      if (!tool) {
        throw new Error(`工具不存在: ${context.parameters.toolId}`);
      }

      // 检查MCP客户端连接状态
      const connectionStatus = mcpClient.getConnectionStatus('default-server-id');
      if (connectionStatus !== ConnectionStatus.CONNECTED) {
        throw new Error('MCP客户端未连接');
      }

      // 调用MCP工具
      const result = await mcpClient.executeTool(
        'default-server-id',
        {
          toolId: (tool as any).slug || (tool as any).name || 'unknown',
          parameters: context.parameters.parameters,
          options: {
            timeout: context.parameters.timeout || this.defaultTimeout
          }
        }
      );

      // 记录执行日志
      await this.logExecution(context, result.result);

      return result.result;
    } catch (error) {
      console.error(`工具执行失败: ${context.executionId}`, error);

      // 重新抛出以便上层处理
      if (error instanceof MCPClientError) {
        throw new Error(`MCP调用失败: ${error.message}`);
      }

      throw error;
    }
  }

  /**
   * 获取工具信息
   */
  private async getToolInfo(toolId: string): Promise<ToolModel | null> {
    try {
      return await ToolModel.findById(toolId);
    } catch (error) {
      console.error('获取工具信息失败:', error);
      return null;
    }
  }

  /**
   * 处理执行成功
   */
  private handleExecutionSuccess(executionId: string, result: any): void {
    executionContextManager.updateExecutionState(executionId, 'completed' as any, {
      result
    });

    if (progressTrackingService) {
      progressTrackingService.updateProgress(executionId, {
        status: ExecutionStatus.COMPLETED,
        progress: 100,
        stage: '完成',
        message: '执行完成'
      });
    }
  }

  /**
   * 处理执行失败
   */
  private handleExecutionFailure(executionId: string, error: any): void {
    const context = executionContextManager.getExecutionContext(executionId);
    if (!context) return;

    // 检查是否可以重试
    if (executionContextManager.canRetry(executionId)) {
      executionContextManager.retryExecution(executionId);

      // 重新加入队列
      const updatedContext = executionContextManager.getExecutionContext(executionId);
      if (updatedContext) {
        this.executionQueue.push(updatedContext);
      }

      if (progressTrackingService) {
        progressTrackingService.updateProgress(executionId, {
          status: ExecutionStatus.RUNNING,
          progress: 0,
          stage: '重试',
          message: `重试 ${context.retryCount + 1}/${context.maxRetries}`
        });
      }
    } else {
      // 无法重试，标记为失败
      executionContextManager.updateExecutionState(executionId, 'failed' as any, {
        error: {
          message: error.message || '执行失败',
          code: error.code,
          details: error.details
        }
      });

      if (progressTrackingService) {
        progressTrackingService.updateProgress(executionId, {
          status: ExecutionStatus.FAILED,
          progress: 0,
          stage: '失败',
          message: '执行失败'
        });
      }
    }
  }

  /**
   * 处理执行超时
   */
  private handleExecutionTimeout(executionId: string): void {
    executionContextManager.updateExecutionState(executionId, 'timeout' as any, {
      error: {
        message: '执行超时',
        code: 'TIMEOUT'
      }
    });

    // 从活跃执行中移除
    this.activeExecutions.delete(executionId);

    // 处理队列中的下一个任务
    this.processQueue();

    if (progressTrackingService) {
      progressTrackingService.updateProgress(executionId, {
        status: ExecutionStatus.FAILED,
        progress: 0,
        stage: '超时',
        message: '执行超时'
      });
    }
  }

  /**
   * 记录执行日志
   */
  private async logExecution(context: any, result: any): Promise<void> {
    try {
      const log: Partial<ToolExecutionLogDocument> = {
        toolId: new mongoose.Types.ObjectId(context.parameters.toolId),
        userId: new mongoose.Types.ObjectId(context.userId),
        sessionId: context.sessionId ? new mongoose.Types.ObjectId(context.sessionId) : undefined,
        input: context.parameters.parameters,
        output: result,
        success: true,
        executionTimeMs: context.executionTimeMs || 0,
        environment: context.metadata,
        traceId: context.traceId
      };

      // Remove undefined sessionId if not provided
      if (log.sessionId === undefined) {
        delete log.sessionId;
      }

      try {
        await (ToolModel as any).logExecution({
          toolId: log.toolId!,
          userId: log.userId!,
          input: log.input!,
          success: log.success!,
          errorMessage: undefined,
          executionTimeMs: log.executionTimeMs!
        });
      } catch (error) {
        console.error('Failed to log execution:', error);
      }
    } catch (error) {
      console.error('记录执行日志失败:', error);
    }
  }

  /**
   * 启动队列处理器
   */
  private startQueueProcessor(): void {
    this.processingInterval = setInterval(() => {
      if (this.executionQueue.length > 0) {
        this.processQueue();
      }
    }, 1000); // 每秒检查一次队列
  }

  /**
   * 停止引擎
   */
  shutdown(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
    }

    // 取消所有活跃执行
    for (const [executionId, execution] of this.activeExecutions) {
      if (execution.timeout) {
        clearTimeout(execution.timeout);
      }
      this.cancelExecution(executionId);
    }
  }

  /**
   * 获取引擎统计信息
   */
  getStats(): {
    queueLength: number;
    activeExecutions: number;
    maxConcurrency: number;
  } {
    return {
      queueLength: this.executionQueue.length,
      activeExecutions: this.activeExecutions.size,
      maxConcurrency: this.maxConcurrency
    };
  }
}

// 导出单例实例
export const toolExecutionEngine = new ToolExecutionEngine();

// 优雅关闭处理
process.on('SIGTERM', () => {
  console.log('收到SIGTERM，正在关闭工具执行引擎...');
  toolExecutionEngine.shutdown();
});

process.on('SIGINT', () => {
  console.log('收到SIGINT，正在关闭工具执行引擎...');
  toolExecutionEngine.shutdown();
});
/**
 * 执行状态枚举
 */
export enum ExecutionStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

/**
 * 进度更新接口
 */
export interface ProgressUpdate {
  executionId: string;
  status: ExecutionStatus;
  progress: number; // 0-100
  stage?: string; // 当前执行阶段
  message?: string; // 进度消息
  details?: Record<string, any>; // 详细信息
  timestamp: number;
  traceId: string;
}

/**
 * 执行进度信息
 */
export interface ExecutionProgress {
  executionId: string;
  toolId: string;
  userId: string;
  sessionId?: string;
  status: ExecutionStatus;
  progress: number; // 0-100
  stage: string;
  message?: string;
  startTime: number;
  estimatedTimeRemaining?: number; // 预计剩余时间（秒）
  metadata?: Record<string, any>;
  traceId: string;
  error?: {
    message: string;
    code: string;
    stack?: string;
    timestamp: number;
  };
}

/**
 * 执行历史记录
 */
export interface ExecutionHistory {
  executionId: string;
  toolId: string;
  userId: string;
  sessionId?: string;
  status: ExecutionStatus;
  progress: number;
  startTime: number;
  endTime?: number;
  executionTimeMs?: number;
  result?: any;
  error?: {
    message: string;
    code: string;
    stack?: string;
  };
  statistics: {
    totalSteps: number;
    completedSteps: number;
    failedSteps: number;
  };
  traceId: string;
}

/**
 * 执行统计信息
 */
export interface ExecutionStats {
  totalExecutions: number;
  completedExecutions: number;
  failedExecutions: number;
  cancelledExecutions: number;
  successRate: number; // 0-100
  averageExecutionTime: number; // 毫秒
  totalExecutionTime: number; // 毫秒
  lastExecution?: {
    executionId: string;
    status: ExecutionStatus;
    timestamp: number;
  };
  toolsStats: {
    toolId: string;
    executions: number;
    successRate: number;
    averageTime: number;
  }[];
  userStats: {
    userId: string;
    executions: number;
    successRate: number;
  }[];
  timeRange: {
    from: number;
    to: number;
  };
}

/**
 * WebSocket进度消息类型
 */
export enum ProgressMessageType {
  EXECUTION_START = 'execution.start',
  PROGRESS_UPDATE = 'progress.update',
  EXECUTION_COMPLETE = 'execution.complete',
  EXECUTION_ERROR = 'execution.error',
  EXECUTION_CANCELLED = 'execution.cancelled',
  SUBSCRIBE_PROGRESS = 'subscribe.progress',
  UNSUBSCRIBE_PROGRESS = 'unsubscribe.progress'
}

/**
 * WebSocket进度消息
 */
export interface ProgressMessage {
  type: ProgressMessageType;
  data: ExecutionProgress | ProgressUpdate;
  executionId: string;
  timestamp: number;
  traceId: string;
}

/**
 * 进度查询参数
 */
export interface ProgressQueryParams {
  executionId?: string;
  toolId?: string;
  userId?: string;
  sessionId?: string;
  status?: ExecutionStatus[];
  startTime?: number;
  endTime?: number;
  limit?: number;
  offset?: number;
}

/**
 * 订阅选项
 */
export interface ProgressSubscriptionOptions {
  executionIds?: string[];
  toolIds?: string[];
  userIds?: string[];
  includeCompleted?: boolean;
  includeFailed?: boolean;
  minProgressInterval?: number; // 最小进度更新间隔（毫秒）
}

/**
 * 错误跟踪信息
 */
export interface ErrorTrace {
  executionId: string;
  toolId: string;
  userId: string;
  error: {
    name: string;
    message: string;
    code: string;
    stack?: string;
    details?: Record<string, any>;
  };
  context: {
    input: any;
    stage: string;
    progress: number;
    metadata: Record<string, any>;
  };
  timestamp: number;
  traceId: string;
  resolved?: boolean;
  resolution?: string;
}
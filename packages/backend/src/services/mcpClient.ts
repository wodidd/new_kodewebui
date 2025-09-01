// MCP工具相关类型定义（内联以避免导入问题）
interface MCPTool {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  inputSchema: any;
  outputSchema?: any;
  tags?: string[];
  permissions?: string[];
  rateLimit?: {
    requests: number;
    period: number;
  };
  timeout?: number;
  status: string;
}

interface MCPToolExecutionRequest {
  toolId: string;
  parameters: Record<string, any>;
  options?: {
    timeout?: number;
    async?: boolean;
    context?: Record<string, any>;
  };
}

interface MCPToolExecutionResponse {
  success: boolean;
  result?: any;
  error?: string;
  executionTime: number;
  executionId: string;
  running?: boolean;
}

interface MCPServerConfig {
  name: string;
  version: string;
  capabilities: string[];
  tools: MCPTool[];
  config: Record<string, any>;
  metadata: {
    author?: string;
    repository?: string;
    documentation?: string;
    license?: string;
  };
}

import { CacheService } from './cacheService';
import axios, { AxiosResponse } from 'axios';

/**
 * MCP客户端错误类
 */
export class MCPClientError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'MCPClientError';
  }
}

/**
 * 连接状态枚举
 */
export enum ConnectionStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error'
}

/**
 * MCP服务器连接信息
 */
interface MCPServerConnection {
  config: MCPServerConfig;
  status: ConnectionStatus;
  connectedAt?: Date;
  lastHeartbeat?: Date;
  sessionId?: string;
  handlers?: {
    onMessage?: (message: any) => void;
    onError?: (error: Error) => void;
    onClose?: () => void;
  };
}

/**
 * MCP客户端配置
 */
export interface MCPClientConfig {
  timeout: number;
  retryAttempts: number;
  retryDelay: number;
  heartbeatInterval: number;
  maxConnections: number;
}

/**
 * MCP客户端类
 * 负责与MCP服务器建立连接并执行工具调用
 */
export class MCPClient {
  private connections: Map<string, MCPServerConnection> = new Map();
  private cache: CacheService;
  private config: MCPClientConfig;

  constructor(config?: Partial<MCPClientConfig>) {
    this.config = {
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 1000,
      heartbeatInterval: 30000,
      maxConnections: 10,
      ...config
    };

    this.cache = new CacheService();
  }

  /**
   * 连接到MCP服务器
   */
  async connect(serverId: string, serverConfig: MCPServerConfig): Promise<boolean> {
    try {
      if (this.connections.has(serverId)) {
        const existing = this.connections.get(serverId)!;
        if (existing.status === ConnectionStatus.CONNECTED) {
          return true;
        }
      }

      // 检查连接上限
      if (this.connections.size >= this.config.maxConnections) {
        throw new MCPClientError('达到最大连接数限制', 'MAX_CONNECTIONS_EXCEEDED', 429);
      }

      // 更新连接状态
      this.connections.set(serverId, {
        config: serverConfig,
        status: ConnectionStatus.CONNECTING
      });

      // 执行连接握手
      const connected = await this.performHandshake(serverId, serverConfig);
      if (!connected) {
        throw new MCPClientError('无法连接到MCP服务器', 'CONNECTION_FAILED', 503);
      }

      // 更新连接状态
      const connection = this.connections.get(serverId)!;
      connection.status = ConnectionStatus.CONNECTED;
      connection.connectedAt = new Date();

      // 启动心跳
      this.startHeartbeat(serverId);

      return true;
    } catch (error) {
      this.handleConnectionError(serverId, error as Error);
      return false;
    }
  }

  /**
   * 执行握手流程
   */
  private async performHandshake(serverId: string, serverConfig: MCPServerConfig): Promise<boolean> {
    try {
      // 根据服务器配置选择连接方式
      if (serverConfig.config.endpoint) {
        return await this.connectViaHttp(serverId, serverConfig);
      } else if (serverConfig.config.wsEndpoint) {
        return await this.connectViaWebSocket(serverId, serverConfig);
      } else {
        throw new MCPClientError('不支持的连接方式', 'UNSUPPORTED_CONNECTION_TYPE');
      }
    } catch (error) {
      console.error(`握手失败 (${serverId}):`, error);
      return false;
    }
  }

  /**
   * HTTP连接方式
   */
  private async connectViaHttp(serverId: string, serverConfig: MCPServerConfig): Promise<boolean> {
    try {
      const response = await axios.post(
        `${serverConfig.config.endpoint}/handshake`,
        {
          clientVersion: '1.0.0',
          capabilities: ['tools.execution', 'tools.streaming']
        },
        {
          timeout: this.config.timeout,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': serverConfig.config.authToken
          }
        }
      );

      if (response.data && response.data.sessionId) {
        const connection = this.connections.get(serverId)!;
        connection.sessionId = response.data.sessionId;
        return true;
      }

      return false;
    } catch (error) {
      console.error(`HTTP握手失败 (${serverId}):`, error);
      return false;
    }
  }

  /**
   * WebSocket连接方式
   */
  private async connectViaWebSocket(serverId: string, serverConfig: MCPServerConfig): Promise<boolean> {
    // WebSocket实现 - 预留接口
    try {
      // TODO: 实现WebSocket连接逻辑
      // const ws = new WebSocket(serverConfig.config.wsEndpoint);
      // 暂时返回false，表示不支持
      console.warn(`WebSocket连接暂未实现 (${serverId})`);
      return false;
    } catch (error) {
      console.error(`WebSocket握手失败 (${serverId}):`, error);
      return false;
    }
  }

  /**
   * 执行工具
   */
  async executeTool(
    serverId: string,
    request: MCPToolExecutionRequest
  ): Promise<MCPToolExecutionResponse> {
    const startTime = Date.now();

    try {
      const connection = this.connections.get(serverId);
      if (!connection || connection.status !== ConnectionStatus.CONNECTED) {
        throw new MCPClientError('服务器未连接', 'SERVER_NOT_CONNECTED', 503);
      }

      // 调用执行方法
      return await this.performToolExecution(serverId, request, startTime);
    } catch (error) {
      const executionTime = Date.now() - startTime;
      this.handleExecutionError(serverId, error as Error, executionTime);
      return {
        success: false,
        error: (error as Error).message,
        executionTime,
        executionId: this.generateExecutionId()
      };
    }
  }

  /**
   * 执行工具调用
   */
  private async performToolExecution(
    serverId: string,
    request: MCPToolExecutionRequest,
    startTime: number
  ): Promise<MCPToolExecutionResponse> {
    const connection = this.connections.get(serverId)!;
    const executionId = this.generateExecutionId();

    try {
      let response: AxiosResponse;

      // 根据执行选项选择同步或异步
      if (request.options?.async) {
        // 异步执行 - 提交任务并返回执行ID
        response = await axios.post(
          `${connection.config.config.endpoint}/tools/${request.toolId}/execute-async`,
          {
            parameters: request.parameters,
            executionId,
            timeout: request.options.timeout || this.config.timeout
          },
          this.getRequestConfig(connection.config)
        );

        return {
          success: true,
          executionId,
          executionTime: Date.now() - startTime,
          running: true
        };
      } else {
        // 同步执行
        response = await axios.post(
          `${connection.config.config.endpoint}/tools/${request.toolId}/execute`,
          {
            parameters: request.parameters,
            executionId,
            timeout: request.options?.timeout || this.config.timeout
          },
          this.getRequestConfig(connection.config)
        );

        const executionTime = Date.now() - startTime;
        return {
          success: true,
          result: response.data.result,
          executionTime,
          executionId
        };
      }
    } catch (error: any) {
      const executionTime = Date.now() - startTime;
      throw new MCPClientError(
        error.response?.data?.error || error.message,
        'TOOL_EXECUTION_FAILED',
        error.response?.status || 500
      );
    }
  }

  /**
   * 获取异步执行结果
   */
  async getAsyncResult(serverId: string, executionId: string): Promise<MCPToolExecutionResponse> {
    try {
      const connection = this.connections.get(serverId);
      if (!connection || connection.status !== ConnectionStatus.CONNECTED) {
        throw new MCPClientError('服务器未连接', 'SERVER_NOT_CONNECTED', 503);
      }

      const response = await axios.get(
        `${connection.config.config.endpoint}/executions/${executionId}/result`,
        this.getRequestConfig(connection.config)
      );

      return response.data;
    } catch (error: any) {
      throw new MCPClientError(
        error.response?.data?.error || error.message,
        'GET_ASYNC_RESULT_FAILED',
        error.response?.status || 500
      );
    }
  }

  /**
   * 取消执行
   */
  async cancelExecution(serverId: string, executionId: string): Promise<boolean> {
    try {
      const connection = this.connections.get(serverId);
      if (!connection || connection.status !== ConnectionStatus.CONNECTED) {
        return false;
      }

      await axios.post(
        `${connection.config.config.endpoint}/executions/${executionId}/cancel`,
        {},
        this.getRequestConfig(connection.config)
      );

      return true;
    } catch (error) {
      console.error(`取消执行失败 (${executionId}):`, error);
      return false;
    }
  }

  /**
   * 断开连接
   */
  async disconnect(serverId: string): Promise<void> {
    const connection = this.connections.get(serverId);
    if (!connection) return;

    try {
      if (connection.status === ConnectionStatus.CONNECTED) {
        // 发送断开连接请求
        await axios.post(
          `${connection.config.config.endpoint}/disconnect`,
          { sessionId: connection.sessionId },
          this.getRequestConfig(connection.config)
        );
      }

      connection.status = ConnectionStatus.DISCONNECTED;
      connection.handlers?.onClose?.();
    } catch (error) {
      console.error(`断开连接时发生错误 (${serverId}):`, error);
    } finally {
      this.connections.delete(serverId);
    }
  }

  /**
   * 获取所有连接状态
   */
  getConnections(): Map<string, MCPServerConnection> {
    return new Map(this.connections);
  }

  /**
   * 获取连接状态
   */
  getConnectionStatus(serverId: string): ConnectionStatus | null {
    const connection = this.connections.get(serverId);
    return connection ? connection.status : null;
  }

  /**
   * 启动心跳检测
   */
  private startHeartbeat(serverId: string): void {
    setInterval(async () => {
      try {
        const connection = this.connections.get(serverId);
        if (!connection || connection.status !== ConnectionStatus.CONNECTED) {
          return;
        }

        await axios.post(
          `${connection.config.config.endpoint}/heartbeat`,
          { sessionId: connection.sessionId },
          this.getRequestConfig(connection.config)
        );

        connection.lastHeartbeat = new Date();
      } catch (error) {
        console.error(`心跳检测失败 (${serverId}):`, error);
        // 如果心跳失败，标记为错误状态
        const connection = this.connections.get(serverId);
        if (connection) {
          connection.status = ConnectionStatus.ERROR;
          connection.handlers?.onError?.(error as Error);
        }
      }
    }, this.config.heartbeatInterval);
  }

  /**
   * 获取请求配置
   */
  private getRequestConfig(serverConfig: MCPServerConfig) {
    const headers: any = {
      'Content-Type': 'application/json'
    };

    if (serverConfig.config.authToken) {
      headers['Authorization'] = `Bearer ${serverConfig.config.authToken}`;
    } else if (serverConfig.config.apiKey) {
      headers['X-API-Key'] = serverConfig.config.apiKey;
    }

    return {
      timeout: this.config.timeout,
      headers
    };
  }

  /**
   * 生成执行ID
   */
  private generateExecutionId(): string {
    return `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 处理连接错误
   */
  private handleConnectionError(serverId: string, error: Error): void {
    console.error(`连接错误 (${serverId}):`, error);
    const connection = this.connections.get(serverId);
    if (connection) {
      connection.status = ConnectionStatus.ERROR;
      connection.handlers?.onError?.(error);
    }
  }

  /**
   * 处理执行错误
   */
  private handleExecutionError(serverId: string, error: Error, executionTime: number): void {
    console.error(`执行错误 (${serverId}):`, error);
  }

  /**
   * 重试机制
   */
  private async retryOperation<T>(
    operation: () => Promise<T>,
    maxAttempts: number = this.config.retryAttempts,
    delay: number = this.config.retryDelay
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;
        if (attempt < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, delay * attempt));
        }
      }
    }

    throw lastError!;
  }
}

// 导出单例实例
export const mcpClient = new MCPClient();
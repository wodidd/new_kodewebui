import { Server as HttpServer } from 'http';
import { Server as WebSocketServer, WebSocket, ServerOptions } from 'ws';
import { IncomingMessage } from 'http';
// import { logToolExecution } from './toolExecutionEngine'; // 暂未实现
import { monitoringService } from './monitoringService';

/**
 * WebSocket消息类型
 */
export enum WebSocketMessageType {
  // 执行相关
  EXECUTION_START = 'execution.start',
  EXECUTION_PROGRESS = 'execution.progress',
  EXECUTION_RESULT = 'execution.result',
  EXECUTION_ERROR = 'execution.error',
  EXECUTION_CANCEL = 'execution.cancel',

  // 订阅相关
  SUBSCRIBE_EXECUTION = 'subscribe.execution',
  SUBSCRIBE_TOOL = 'subscribe.tool',
  SUBSCRIBE_USER = 'subscribe.user',

  // 取消订阅
  UNSUBSCRIBE = 'unsubscribe',

  // 心跳
  HEARTBEAT = 'heartbeat',
  PONG = 'pong',

  // 错误
  ERROR = 'error'
}

/**
 * WebSocket消息接口
 */
interface WebSocketMessage {
  type: WebSocketMessageType;
  data?: any;
  executionId?: string;
  timestamp: number;
  traceId?: string;
}

/**
 * WebSocket客户端连接
 */
interface WebSocketClient {
  ws: WebSocket;
  userId: string; // 从JWT token中解析
  subscriptions: Set<string>; // 订阅的执行ID或工具ID
  lastActivity: Date;
  isAlive: boolean;
}

/**
 * WebSocket流服务类
 * 预留WebSocket实时流传输接口，为工具执行进度和结果提供实时传输
 */
export class WebSocketStreamService {
  private wss?: WebSocketServer;
  private clients: Map<WebSocket, WebSocketClient> = new Map();
  private heartbeatInterval?: NodeJS.Timeout;

  /**
   * 初始化WebSocket服务
   */
  initialize(server: HttpServer): void {
    const wsOptions: ServerOptions = {
      server,
      path: '/ws/tools',
      perMessageDeflate: false
    };

    this.wss = new WebSocketServer(wsOptions);

    this.wss.on('connection', (ws: WebSocket, request: IncomingMessage) => {
      this.handleConnection(ws, request);
    });

    this.wss.on('error', (error) => {
      console.error('WebSocket服务器错误:', error);
    });

    // 启动心跳检测
    this.startHeartbeat();

    console.log('WebSocket流服务已初始化，路径: /ws/tools');
  }

  /**
   * 处理WebSocket连接
   */
  private async handleConnection(ws: WebSocket, request: IncomingMessage): Promise<void> {
    try {
      // 从请求中提取用户信息
      const userId = this.extractUserId(request);
      if (!userId) {
        ws.send(JSON.stringify({
          type: WebSocketMessageType.ERROR,
          data: { message: '未授权的连接' },
          timestamp: Date.now()
        }));
        ws.close(1008, '未授权'); // Policy Violation
        return;
      }

      // 创建客户端连接
      const client: WebSocketClient = {
        ws,
        userId,
        subscriptions: new Set(),
        lastActivity: new Date(),
        isAlive: true
      };

      this.clients.set(ws, client);

      // 设置连接事件处理器
      ws.on('message', (data: Buffer) => {
        this.handleMessage(ws, data);
      });

      ws.on('close', () => {
        this.handleDisconnection(ws);
      });

      ws.on('error', (error) => {
        console.error('WebSocket连接错误:', error);
        this.handleDisconnection(ws);
      });

      ws.on('pong', () => {
        const client = this.clients.get(ws);
        if (client) {
          client.isAlive = true;
          client.lastActivity = new Date();
        }
      });

      // 发送欢迎消息
      this.sendMessage(ws, {
        type: WebSocketMessageType.HEARTBEAT,
        data: { message: '连接成功', userId },
        timestamp: Date.now()
      });

    } catch (error) {
      console.error('处理WebSocket连接失败:', error);
      ws.close(1011, '内部服务器错误'); // Internal Server Error
    }
  }

  /**
   * 处理WebSocket消息
   */
  private async handleMessage(ws: WebSocket, data: Buffer): Promise<void> {
    try {
      const message: WebSocketMessage = this.parseMessage(data);
      const client = this.clients.get(ws);

      if (!client) return;

      client.lastActivity = new Date();

      // 处理不同类型的消息
      switch (message.type) {
        case WebSocketMessageType.SUBSCRIBE_EXECUTION:
          this.handleSubscribeExecution(client, message);
          break;

        case WebSocketMessageType.SUBSCRIBE_TOOL:
          this.handleSubscribeTool(client, message);
          break;

        case WebSocketMessageType.UNSUBSCRIBE:
          this.handleUnsubscribe(client, message);
          break;

        case WebSocketMessageType.HEARTBEAT:
          this.handleHeartbeat(ws);
          break;

        case WebSocketMessageType.EXECUTION_CANCEL:
          this.handleCancelExecution(client, message);
          break;

        default:
          this.sendError(ws, '不支持的消息类型');
      }
    } catch (error) {
      console.error('处理WebSocket消息失败:', error);
      this.sendError(ws, '消息处理失败');
    }
  }

  /**
   * 处理执行订阅
   */
  private handleSubscribeExecution(client: WebSocketClient, message: WebSocketMessage): void {
    if (!message.executionId) {
      this.sendError(client.ws, '缺少执行ID');
      return;
    }

    client.subscriptions.add(`execution:${message.executionId}`);

    this.sendMessage(client.ws, {
      type: WebSocketMessageType.SUBSCRIBE_EXECUTION,
      data: { executionId: message.executionId, subscribed: true },
      timestamp: Date.now()
    });
  }

  /**
   * 处理工具订阅
   */
  private handleSubscribeTool(client: WebSocketClient, message: WebSocketMessage): void {
    if (!message.data?.toolId) {
      this.sendError(client.ws, '缺少工具ID');
      return;
    }

    client.subscriptions.add(`tool:${message.data.toolId}`);

    this.sendMessage(client.ws, {
      type: WebSocketMessageType.SUBSCRIBE_TOOL,
      data: { toolId: message.data.toolId, subscribed: true },
      timestamp: Date.now()
    });
  }

  /**
   * 处理取消订阅
   */
  private handleUnsubscribe(client: WebSocketClient, message: WebSocketMessage): void {
    if (!message.data?.subscriptionId) {
      // 取消所有订阅
      client.subscriptions.clear();
    } else {
      client.subscriptions.delete(message.data.subscriptionId);
    }

    this.sendMessage(client.ws, {
      type: WebSocketMessageType.UNSUBSCRIBE,
      data: { success: true },
      timestamp: Date.now()
    });
  }

  /**
   * 处理心跳
   */
  private handleHeartbeat(ws: WebSocket): void {
    this.sendMessage(ws, {
      type: WebSocketMessageType.PONG,
      timestamp: Date.now()
    });
  }

  /**
   * 处理执行取消
   */
  private handleCancelExecution(client: WebSocketClient, message: WebSocketMessage): void {
    if (!message.executionId) {
      this.sendError(client.ws, '缺少执行ID');
      return;
    }

    // TODO: 调用执行引擎取消执行
    // await toolExecutionEngine.cancelExecution(message.executionId);

    this.sendMessage(client.ws, {
      type: WebSocketMessageType.EXECUTION_CANCEL,
      data: { executionId: message.executionId, cancelled: true },
      timestamp: Date.now()
    });
  }

  /**
   * 发送执行进度更新
   */
  broadcastExecutionProgress(executionId: string, progress: any): void {
    this.broadcastToSubscribers(
      `execution:${executionId}`,
      WebSocketMessageType.EXECUTION_PROGRESS,
      { executionId, progress }
    );
  }

  /**
   * 发送执行结果
   */
  broadcastExecutionResult(executionId: string, result: any): void {
    this.broadcastToSubscribers(
      `execution:${executionId}`,
      WebSocketMessageType.EXECUTION_RESULT,
      { executionId, result }
    );
  }

  /**
   * 发送工具状态更新
   */
  broadcastToolUpdate(toolId: string, update: any): void {
    this.broadcastToSubscribers(
      `tool:${toolId}`,
      WebSocketMessageType.EXECUTION_PROGRESS,
      { toolId, update }
    );
  }

  /**
   * 广播消息给订阅者
   */
  private broadcastToSubscribers(
    subscriptionId: string,
    messageType: WebSocketMessageType,
    data: any,
    userId?: string
  ): void {
    const message: WebSocketMessage = {
      type: messageType,
      data,
      timestamp: Date.now()
    };

    for (const [ws, client] of this.clients) {
      // 如果指定了用户ID，只发送给该用户
      if (userId && client.userId !== userId) continue;

      // 检查是否订阅了相关内容
      if (client.subscriptions.has(subscriptionId)) {
        this.sendMessage(ws, message);
      }
    }
  }

  /**
   * 发送消息给特定用户
   */
  private sendMessage(ws: WebSocket, message: WebSocketMessage): void {
    try {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
      }
    } catch (error) {
      console.error('发送WebSocket消息失败:', error);
    }
  }

  /**
   * 发送错误消息
   */
  private sendError(ws: WebSocket, errorMessage: string): void {
    this.sendMessage(ws, {
      type: WebSocketMessageType.ERROR,
      data: { message: errorMessage },
      timestamp: Date.now()
    });
  }

  /**
   * 解析消息
   */
  private parseMessage(data: Buffer): WebSocketMessage {
    try {
      const message = JSON.parse(data.toString());

      if (!message.type || !WebSocketMessageType[message.type as keyof typeof WebSocketMessageType]) {
        throw new Error('无效的消息类型');
      }

      return {
        ...message,
        timestamp: message.timestamp || Date.now()
      };
    } catch (error) {
      throw new Error('消息解析失败');
    }
  }

  /**
   * 从请求中提取用户ID
   */
  private extractUserId(request: IncomingMessage): string | null {
    try {
      // 从查询参数或headers中提取token信息
      const url = new URL(request.url || '', 'http://localhost');
      const token = url.searchParams.get('token') || request.headers.authorization;

      if (!token) return null;

      // 解析JWT token（此处理论上应该验证token，这里简化为提取）
      // TODO: 实际实现中应该使用JWT验证服务
      const payload = this.parseJwt(token.replace('Bearer ', ''));
      return payload?.userId || null;
    } catch (error) {
      console.error('提取用户ID失败:', error);
      return null;
    }
  }

  /**
   * 解析JWT token
   */
  private parseJwt(token: string): any | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;

      const payload = Buffer.from(parts[1], 'base64').toString();
      return JSON.parse(payload);
    } catch (error) {
      return null;
    }
  }

  /**
   * 处理断开连接
   */
  private handleDisconnection(ws: WebSocket): void {
    const client = this.clients.get(ws);
    if (client) {
      client.subscriptions.clear();
    }
    this.clients.delete(ws);
  }

  /**
   * 启动心跳检测
   */
  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((client, ws) => {
        if (!client.isAlive) {
          // 连接已断开
          this.handleDisconnection(ws);
          ws.terminate();
          return;
        }

        client.isAlive = false;
        ws.ping();
      });
    }, 30000); // 30秒心跳间隔
  }

  /**
   * 停止服务
   */
  shutdown(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    if (this.wss) {
      this.wss.clients.forEach(ws => ws.close());
      this.wss.close();
    }

    this.clients.clear();
  }

  /**
   * 获取连接统计
   */
  getStats(): {
    totalConnections: number;
    activeConnections: number;
    totalSubscriptions: number;
  } {
    let totalSubscriptions = 0;
    this.clients.forEach(client => {
      totalSubscriptions += client.subscriptions.size;
    });

    return {
      totalConnections: this.clients.size,
      activeConnections: Array.from(this.clients.values()).filter(c => c.isAlive).length,
      totalSubscriptions
    };
  }
}

// 导出单例实例
export const webSocketStreamService = new WebSocketStreamService();
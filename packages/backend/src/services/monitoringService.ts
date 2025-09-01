import { cacheService } from './cacheService';
import { webSocketStreamService } from './webSocketStreamService';
import { DatabaseConfig } from '../config/database';

/**
 * 系统健康状态
 */
export enum HealthStatus {
  HEALTHY = 'healthy',
  DEGRADED = 'degraded',
  UNHEALTHY = 'unhealthy'
}

/**
 * 监控指标接口
 */
export interface SystemMetrics {
  timestamp: string;
  uptime: number;
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  cpu: {
    usage: number;
  };
  database: {
    status: HealthStatus;
    connectionCount: number;
    responseTime: number;
  };
  cache: {
    status: HealthStatus;
    hitRate: number;
    totalRequests: number;
    hitCount: number;
    missCount: number;
  };
  websocket: {
    status: HealthStatus;
    connections: number;
    activeConnections: number;
    messageCount: number;
    errorCount: number;
    connectionsEvents: {
      connects: number;
      disconnects: number;
      errors: number;
    };
    averageMessageLatency: number;
  };
  tools: {
    activeExecutions: number;
    completedExecutions: number;
    failedExecutions: number;
  };
}

/**
 * 应用监控服务
 */
export class MonitoringService {
  private startTime: Date;
  private messageCounter: number = 0;
  private errorCounter: number = 0;
  private requestMetrics = {
    total: 0,
    successful: 0,
    failed: 0,
    responseTime: {
      total: 0,
      count: 0,
      average: 0
    }
  };
  private webSocketMetrics = {
    messageLatencies: [] as number[],
    connectionEvents: {
      connects: 0,
      disconnects: 0,
      errors: 0
    },
    lastActivity: Date.now()
  };

  constructor() {
    this.startTime = new Date();
  }

  /**
   * 获取系统健康状态
   */
  async getHealth(): Promise<{
    status: HealthStatus;
    uptime: number;
    version: string;
    environment: string;
    timestamp: string;
  }> {
    const uptime = Date.now() - this.startTime.getTime();

    // 检查各组件状态
    const databaseHealth = await this.checkDatabaseHealth();
    const cacheHealth = await this.checkCacheHealth();
    const websocketHealth = await this.checkWebSocketHealth();

    const allComponents = [databaseHealth, cacheHealth, websocketHealth];
    const unhealthyCount = allComponents.filter(c => c !== HealthStatus.HEALTHY).length;

    let overallStatus: HealthStatus;
    if (unhealthyCount === 0) {
      overallStatus = HealthStatus.HEALTHY;
    } else if (unhealthyCount < allComponents.length) {
      overallStatus = HealthStatus.DEGRADED;
    } else {
      overallStatus = HealthStatus.UNHEALTHY;
    }

    return {
      status: overallStatus,
      uptime,
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString()
    };
  }

  /**
   * 获取详细系统指标
   */
  async getMetrics(): Promise<SystemMetrics> {
    const memoryUsage = process.memoryUsage();
    const cacheInfo = await cacheService.getCacheInfo();
    const wsStats = webSocketStreamService.getStats();
    const dbConnectionCount = await this.getDatabaseConnectionCount();

    // 计算缓存命中率
    const cacheHits = await cacheService.getStatsCounter('global', 'hits');
    const cacheMisses = await cacheService.getStatsCounter('global', 'misses');
    const totalCacheRequests = cacheHits + cacheMisses;
    const cacheHitRate = totalCacheRequests > 0 ? (cacheHits / totalCacheRequests) * 100 : 0;

    return {
      timestamp: new Date().toISOString(),
      uptime: Date.now() - this.startTime.getTime(),
      memory: {
        used: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
        total: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
        percentage: Math.round((memoryUsage.heapUsed / memoryUsage.heapTotal) * 100)
      },
      cpu: {
        usage: 0 // 需要额外实现
      },
      database: {
        status: await this.checkDatabaseHealth(),
        connectionCount: dbConnectionCount,
        responseTime: 0 // 需要实现查询响应时间监控
      },
      cache: {
        status: await this.checkCacheHealth(),
        hitRate: cacheHitRate,
        totalRequests: totalCacheRequests,
        hitCount: cacheHits,
        missCount: cacheMisses
      },
      websocket: {
        status: await this.checkWebSocketHealth(),
        connections: wsStats.totalConnections,
        activeConnections: wsStats.activeConnections,
        messageCount: this.messageCounter,
        errorCount: this.errorCounter,
        connectionsEvents: {
          connects: this.webSocketMetrics.connectionEvents.connects,
          disconnects: this.webSocketMetrics.connectionEvents.disconnects,
          errors: this.webSocketMetrics.connectionEvents.errors
        },
        averageMessageLatency: this.calculateAverageLatency()
      },
      tools: {
        activeExecutions: 0, // 待实现
        completedExecutions: 0,
        failedExecutions: 0
      }
    };
  }

  /**
   * 记录请求指标
   */
  public recordRequest(responseTime: number, success: boolean): void {
    this.requestMetrics.total++;
    if (success) {
      this.requestMetrics.successful++;
    } else {
      this.requestMetrics.failed++;
    }

    // 更新响应时间统计
    this.requestMetrics.responseTime.total += responseTime;
    this.requestMetrics.responseTime.count++;
    this.requestMetrics.responseTime.average =
      this.requestMetrics.responseTime.total / this.requestMetrics.responseTime.count;
  }

  /**
   * 记录WebSocket消息
   */
  public recordWebSocketMessage(): void {
    this.messageCounter++;
  }

  /**
   * 记录错误
   */
  public recordError(): void {
    this.errorCounter++;
  }

  /**
   * 检查数据库健康状态
   */
  private async checkDatabaseHealth(): Promise<HealthStatus> {
    try {
      const connection = DatabaseConfig.getConnection();
      if (connection && connection.readyState === 1) {
        return HealthStatus.HEALTHY;
      }
      return HealthStatus.UNHEALTHY;
    } catch (error) {
      console.error('Database health check failed:', error);
      return HealthStatus.UNHEALTHY;
    }
  }

  /**
   * 检查缓存健康状态
   */
  private async checkCacheHealth(): Promise<HealthStatus> {
    try {
      const pingResult = await cacheService.ping();
      return pingResult ? HealthStatus.HEALTHY : HealthStatus.UNHEALTHY;
    } catch (error) {
      console.error('Cache health check failed:', error);
      return HealthStatus.UNHEALTHY;
    }
  }

  /**
   * 检查WebSocket健康状态
   */
  private async checkWebSocketHealth(): Promise<HealthStatus> {
    try {
      const stats = webSocketStreamService.getStats();
      const successRate = stats.totalConnections > 0 ?
        (stats.activeConnections / stats.totalConnections) * 100 : 100;

      if (successRate >= 95) return HealthStatus.HEALTHY;
      if (successRate >= 80) return HealthStatus.DEGRADED;
      return HealthStatus.UNHEALTHY;
    } catch (error) {
      console.error('WebSocket health check failed:', error);
      return HealthStatus.UNHEALTHY;
    }
  }

  /**
   * 获取数据库连接数
   */
  private async getDatabaseConnectionCount(): Promise<number> {
    try {
      const connection = DatabaseConfig.getConnection();
      return connection?.readyState === 1 ? 1 : 0;
    } catch (error) {
      return 0;
    }
  }

  /**
   * 计算平均消息延迟
   */
  private calculateAverageLatency(): number {
    if (this.webSocketMetrics.messageLatencies.length === 0) return 0;
    const sum = this.webSocketMetrics.messageLatencies.reduce((a, b) => a + b, 0);
    return Math.round(sum / this.webSocketMetrics.messageLatencies.length);
  }

  /**
   * 获取请求统计
   */
  public getRequestStats(): {
    total: number;
    successful: number;
    failed: number;
    successRate: number;
    averageResponseTime: number;
  } {
    const { total, successful, failed, responseTime } = this.requestMetrics;

    return {
      total,
      successful,
      failed,
      successRate: total > 0 ? (successful / total) * 100 : 0,
      averageResponseTime: responseTime.average || 0
    };
  }

  /**
   * 重置指标计数器
   */
  public resetCounters(): void {
    this.messageCounter = 0;
    this.errorCounter = 0;
    this.requestMetrics = {
      total: 0,
      successful: 0,
      failed: 0,
      responseTime: {
        total: 0,
        count: 0,
        average: 0
      }
    };
  }
}

// 全局监控服务实例
export const monitoringService = new MonitoringService();
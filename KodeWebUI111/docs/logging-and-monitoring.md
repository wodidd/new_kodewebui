# KodeWebUI 日志记录和监控文档

基于 Kode 项目权限管理最佳实践，集成 Winston 库构建完善结构化日志系统，实现集中式日志管理和性能监控。

## 目录

1. [系统概述](#系统概述)
2. [Winston 集成配置](#winston-集成配置)
3. [结构化日志格式](#结构化日志格式)
4. [性能监控集成](#性能监控集成)
5. [审计日志系统](#审计日志系统)
6. [日志分层管理](#日志分层管理)
7. [Prometheus/Grafana 监控](#prometheusgrafana-监控)
8. [告警配置](#告警配置)
9. [实现示例](#实现示例)
10. [部署指南](#部署指南)

## 系统概述

KodeWebUI 日志记录和监控系统基于 Kode 项目的权限管理架构，实现以下核心特性：

- **多层级日志存储**：Winston 支持控制台、文件、远程服务多重输出
- **结构化日志**：基于上下文的权限管理，包含请求ID、用户轨迹、性能指标
- **审计日志**：安全审计日志记录敏感操作和访问控制
- **性能监控**：集成的 V8 垃圾回收、内存使用跟踪、请求响应时间记录
- **智能分层**：DEV/PROD 环境不同日志级别，日志轮转和压缩策略
- **实时监控**：Prometheus/Grafana 集成，日志分析和告警机制

## Winston 集成配置

### 核心依赖安装

```bash
npm install winston winston-daily-rotate-file winston-elasticsearch
npm install @prometheus-community/pro-metrics winston-transport-prometheus
```

### 基础 Winston 配置

```typescript
// src/services/logging/Logger.ts
import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { ElasticsearchTransport } from 'winston-elasticsearch';
import { PrometheusTransport } from 'winston-transport-prometheus';

// 自定义日志格式器
const customFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss.SSS'
  }),
  winston.format.errors({ stack: true }),
  winston.format.printf((info) => {
    const { timestamp, level, message, context, ...meta } = info;

    return JSON.stringify({
      timestamp,
      level: level.toUpperCase(),
      message,
      context: {
        requestId: context?.requestId || 'unknown',
        userId: context?.userId || 'anonymous',
        sessionId: context?.sessionId,
        userAgent: context?.userAgent,
        ip: context?.ip,
        permission: context?.permission,
        ...context
      },
      performance: {
        memoryUsage: context?.performance?.memoryUsage,
        responseTime: context?.performance?.responseTime,
        cacheHitRate: context?.performance?.cacheHitRate
      },
      meta,
      stack: info.stack
    });
  })
);

// 创建 Winston logger 实例
export class KodeLogger {
  private logger: winston.Logger;
  private static instance: KodeLogger;

  constructor() {
    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: customFormat,
      defaultMeta: {
        service: 'kodewebui',
        version: process.env.npm_package_version || '1.0.0'
      },
      transports: this.getTransports()
    });

    // 生产环境禁用控制台输出
    if (process.env.NODE_ENV === 'production') {
      this.logger.remove(winston.transports.Console);
    }
  }

  private getTransports() {
    const transports: winston.transport[] = [];

    // 控制台输出（开发环境）
    transports.push(new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        customFormat
      ),
      handleExceptions: true
    }));

    // 文件输出（按日期轮转）
    transports.push(new DailyRotateFile({
      filename: 'logs/kodewebui-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '14d',  // 保留14天
      format: customFormat,
      handleExceptions: true
    }));

    // 错误日志单独文件
    transports.push(new DailyRotateFile({
      filename: 'logs/error-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: '10m',
      maxFiles: '30d'
    }));

    // Elasticsearch 输出（生产环境）
    if (process.env.ELASTICSEARCH_URL) {
      transports.push(new ElasticsearchTransport({
        level: 'info',
        clientOpts: {
          node: process.env.ELASTICSEARCH_URL,
          auth: {
            username: process.env.ELASTICSEARCH_USER!,
            password: process.env.ELASTICSEARCH_PASSWORD!
          }
        },
        indexPrefix: 'kodewebui-logs'
      }));
    }

    // Prometheus 指标输出
    transports.push(new PrometheusTransport({
      level: 'info',
      prometheus: {
        collectDefaultMetrics: true,
        prefix: 'kodewebui_'
      }
    }));

    return transports;
  }

  private log(level: string, message: string, context?: any, meta?: any) {
    this.logger.log(level, message, {
      context: {
        ...context,
        timestamp: new Date().toISOString()
      },
      ...meta
    });
  }

  info(message: string, context?: any, meta?: any) {
    this.log('info', message, context, meta);
  }

  error(message: string, context?: any, meta?: any) {
    this.log('error', message, context, meta);
    // 发送告警
    this.sendAlert('error', message, context);
  }

  warn(message: string, context?: any, meta?: any) {
    this.log('warn', message, context, meta);
  }

  debug(message: string, context?: any, meta?: any) {
    this.log('debug', message, context, meta);
  }

  // 审计日志方法
  audit(action: string, details: any, context?: any) {
    this.log('info', `AUDIT: ${action}`, {
      ...context,
      auditCategory: 'security',
      sensitivity: 'high'
    }, details);
  }

  // 性能日志方法
  performance(operation: string, duration: number, context?: any) {
    this.log('info', `PERF: ${operation} completed in ${duration}ms`, {
      ...context,
      performance: {
        operation,
        duration,
        unit: 'ms'
      }
    });
  }

  private sendAlert(level: string, message: string, context?: any) {
    // 实现告警逻辑，后面章节详述
    if (level === 'error') {
      // 发送告警给监控系统
    }
  }

  static getInstance(): KodeLogger {
    if (!KodeLogger.instance) {
      KodeLogger.instance = new KodeLogger();
    }
    return KodeLogger.instance;
  }
}

// 导出单例实例
export const logger = KodeLogger.getInstance();
```

## 结构化日志格式

### 日志上下文接口定义

```typescript
// src/types/logging.ts
export interface LogContext {
  requestId: string;          // 请求唯一标识
  userId?: string;           // 用户ID（匿名用户为空）
  sessionId?: string;        // 会话ID
  userAgent?: string;        // 用户代理
  ip?: string;              // IP地址
  permission?: string;      // 权限标识符
  sensitivity?: LogSensitivity; // 日志敏感度
  correlationId?: string;   // 跟踪关联ID

  // 性能指标
  performance?: {
    memoryUsage?: number;    // 内存使用量 (MB)
    responseTime?: number;   // 响应时间 (ms)
    cacheHitRate?: number;   // 缓存命中率 (%)
    dbQueryTime?: number;    // 数据库查询时间 (ms)
    apiCallCount?: number;   // API调用次数
  };

  // 安全审计
  security?: {
    riskLevel?: RiskLevel;   // 风险等级
    operation?: string;      // 操作类型
    resource?: string;       // 访问资源
    success?: boolean;       // 操作是否成功
  };

  // 自定义元数据
  metadata?: Record<string, any>;
}

export type LogSensitivity = 'public' | 'internal' | 'sensitive' | 'critical';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

// 日志级别枚举
export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error'
}
```

### 上下文生成器

```typescript
// src/services/logging/ContextGenerator.ts
import { v4 as uuidv4 } from 'uuid';
import { LogContext } from '../types/logging';

export class ContextGenerator {
  private static requestIdCounter = 0;

  static generateRequestContext(userId?: string, permission?: string): LogContext {
    return {
      requestId: this.generateRequestId(),
      userId: userId || 'anonymous',
      permission,
      correlationId: uuidv4(),
      performance: {
        memoryUsage: this.getMemoryUsage(),
        responseTime: 0
      }
    };
  }

  static generateRequestId(): string {
    const timestamp = Date.now();
    const counter = ++this.requestIdCounter;
    return `${timestamp}-${counter}`;
  }

  static updatePerformanceContext(context: LogContext, responseTime: number): LogContext {
    return {
      ...context,
      performance: {
        ...context.performance,
        responseTime,
        memoryUsage: this.getMemoryUsage()
      }
    };
  }

  private static getMemoryUsage(): number {
    if (typeof process !== 'undefined' && process.memoryUsage) {
      return Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
    }
    if (typeof performance !== 'undefined' && 'memory' in performance) {
      return Math.round((performance as any).memory.usedJSHeapSize / 1024 / 1024);
    }
    return 0;
  }

  static getRequestInfo(): Pick<LogContext, 'userAgent' | 'ip'> {
    if (typeof window === 'undefined') {
      // 服务端获取请求信息
      return {};
    }

    // 客户端获取信息
    return {
      userAgent: navigator.userAgent,
      ip: 'client-side' // 客户端无法直接获取IP
    };
  }
}
```

## 性能监控集成

### 增强的性能监控器

```typescript
// src/services/monitoring/EnhancedPerformanceMonitor.ts
import { logger } from '../logging/Logger';
import { LogContext } from '../types/logging';

export class EnhancedPerformanceMonitor {
  private metrics = new Map<string, number[]>();
  private alerts = new Map<string, AlertRule>();
  private isProcessing = false;

  constructor() {
    this.setupWebVitals();
    this.setupMemoryMonitoring();
    this.setupResponseTimeTracking();
    this.setupAlertRules();
  }

  // Web Vitals 监控（客户端）
  private setupWebVitals() {
    if (typeof window !== 'undefined') {
      // 动态导入 web-vitals 库
      import('web-vitals').then(({ getFCP, getLCP, getCLS, getFID }) => {
        const context: Partial<LogContext> = {
          requestId: 'web-vitals-monitor',
          performance: {}
        };

        getFCP((metric) => {
          logger.info('Web Vitals - FCP', context, {
            metric: 'FCP',
            value: metric.value,
            delta: metric.delta
          });
        });

        getLCP((metric) => {
          logger.info('Web Vitals - LCP', context, {
            metric: 'LCP',
            value: metric.value,
            delta: metric.delta
          });
          this.checkLCPThreshold(metric.value);
        });

        getCLS((metric) => {
          logger.info('Web Vitals - CLS', context, {
            metric: 'CLS',
            value: metric.value,
            delta: metric.delta
          });
        });

        getFID((metric) => {
          logger.info('Web Vitals - FID', context, {
            metric: 'FID',
            value: metric.value,
            delta: metric.delta
          });
        });
      });
    }
  }

  // 内存监控（Node.js 和浏览器）
  private setupMemoryMonitoring() {
    setInterval(() => {
      const memoryUsage = this.getMemoryUsage();
      const context: Partial<LogContext> = {
        requestId: 'memory-monitor',
        performance: { memoryUsage }
      };

      logger.info('Memory usage check', context, {
        memoryUsage,
        type: typeof window === 'undefined' ? 'server' : 'client'
      });

      this.checkMemoryThreshold(memoryUsage);
    }, 30000); // 每30秒
  }

  // 响应时间跟踪
  private setupResponseTimeTracking() {
    if (typeof window !== 'undefined') {
      this.trackPageLoad();
      this.trackResourceLoad();
    }
  }

  private trackPageLoad() {
    window.addEventListener('load', () => {
      const loadTime = performance.now();
      const context: Partial<LogContext> = {
        requestId: 'page-load-monitor',
        performance: { responseTime: Math.round(loadTime) }
      };

      logger.info('Page load completed', context, {
        loadTime: Math.round(loadTime),
        domContentLoaded: this.getDomContentLoaded(),
        loadComplete: this.getLoadComplete()
      });
    });
  }

  private trackResourceLoad() {
    const observer = new PerformanceObserver((list) => {
      list.getEntries().forEach((entry) => {
        if (entry.initiatorType !== 'navigation') {
          logger.info('Resource load completed', {
            requestId: 'resource-monitor'
          }, {
            resource: entry.name,
            duration: entry.duration,
            type: entry.initiatorType,
            size: (entry as any).transferSize
          });
        }
      });
    });

    observer.observe({ entryTypes: ['resource'] });
  }

  private getMemoryUsage(): number {
    if (typeof process !== 'undefined' && process.memoryUsage) {
      return Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
    }
    if (typeof performance !== 'undefined' && 'memory' in performance) {
      return Math.round((performance as any).memory.usedJSHeapSize / 1024 / 1024);
    }
    return 0;
  }

  private getDomContentLoaded(): number {
    if (typeof performance !== 'undefined') {
      const [navigation] = performance.getEntriesByType('navigation');
      return Math.round((navigation as any).domContentLoadedEventEnd);
    }
    return 0;
  }

  private getLoadComplete(): number {
    if (typeof performance !== 'undefined') {
      const [navigation] = performance.getEntriesByType('navigation');
      return Math.round((navigation as any).loadEventEnd);
    }
    return 0;
  }

  // 阈值检查
  private checkMemoryThreshold(usage: number) {
    const threshold = process.env.MEMORY_THRESHOLD_MB ?
      parseInt(process.env.MEMORY_THRESHOLD_MB) : 500;

    if (usage > threshold) {
      logger.warn('High memory usage detected', {
        requestId: 'memory-alert',
        performance: { memoryUsage: usage }
      }, {
        alert: 'high_memory',
        threshold,
        currentUsage: usage
      });
    }
  }

  private checkLCPThreshold(value: number) {
    const threshold = 3000; // 3秒
    if (value > threshold) {
      logger.warn('Slow LCP detected', {
        requestId: 'lcp-alert',
        performance: { responseTime: value }
      }, {
        alert: 'slow_lcp',
        threshold,
        actualValue: value
      });
    }
  }

  // 告警规则设置
  private setupAlertRules() {
    this.alerts.set('high_memory', {
      type: 'performance',
      metric: 'memoryUsage',
      condition: 'gt',
      threshold: 500,
      severity: 'warning'
    });

    this.alerts.set('slow_lcp', {
      type: 'performance',
      metric: 'lcp',
      condition: 'gt',
      threshold: 3000,
      severity: 'warning'
    });

    this.alerts.set('high_error_rate', {
      type: 'error',
      metric: 'errorRate',
      condition: 'gt',
      threshold: 5,
      severity: 'critical'
    });
  }

  // 添加自定义告警规则
  addAlertRule(name: string, rule: AlertRule) {
    this.alerts.set(name, rule);
  }

  // 获取性能统计
  getPerformanceStats() {
    const stats: Record<string, any> = {};

    for (const [metric, values] of this.metrics) {
      if (values.length > 0) {
        stats[metric] = {
          avg: Math.round(values.reduce((a, b) => a + b, 0) / values.length),
          min: Math.min(...values),
          max: Math.max(...values),
          count: values.length
        };
      }
    }

    return stats;
  }
}

export const performanceMonitor = new EnhancedPerformanceMonitor();

// 日志中间件
export function createLogMiddleware() {
  return (req: any, res: any, next: any) => {
    const startTime = Date.now();
    const requestId = req.headers['x-request-id'] || ContextGenerator.generateRequestId();

    req.context = {
      requestId,
      method: req.method,
      url: req.url,
      userAgent: req.get('User-Agent'),
      ip: req.ip
    };

    res.setHeader('X-Request-ID', requestId);

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      const context: LogContext = {
        requestId,
        method: req.method,
        url: req.url,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
        performance: { responseTime: duration }
      };

      if (req.user) {
        context.userId = req.user.id;
        context.permission = req.user.role;
      }

      logger.info(`${req.method} ${req.url} completed`, context, {
        statusCode: res.statusCode,
        duration
      });

      // 更新性能监控
      performanceMonitor.trackRequest(req.method, req.url, duration, res.statusCode);
    });

    next();
  };
}
```

## 审计日志系统

### 安全审计日志器

```typescript
// src/services/logging/AuditLogger.ts
import { logger } from './Logger';
import { RiskLevel, LogSensitivity } from '../types/logging';

export class AuditLogger {
  // 用户认证相关审计
  static logAuthenticationAttempt(username: string, success: boolean, ip: string, userAgent?: string) {
    const riskLevel = success ? 'low' : 'medium';

    logger.audit('user_authentication', {
      action: 'authentication',
      actor: username,
      success,
      ip,
      userAgent,
      timestamp: new Date().toISOString()
    }, {
      requestId: ContextGenerator.generateRequestId(),
      sensitivity: success ? 'internal' : 'critical',
      security: {
        riskLevel,
        operation: 'authentication',
        success
      }
    });
  }

  // 权限访问审计
  static logPermissionCheck(userId: string, resource: string, action: string, granted: boolean, context?: any) {
    logger.audit('permission_check', {
      action: ' permission_check',
      actor: userId,
      resource,
      actionRequested: action,
      granted,
      denied: !granted,
      timestamp: new Date().toISOString()
    }, {
      requestId: ContextGenerator.generateRequestId(),
      userId,
      sensitivity: 'critical',
      security: {
        riskLevel: granted ? 'low' : 'high',
        operation: 'permission_check',
        resource,
        success: granted
      },
      ...context
    });
  }

  // 敏感数据访问审计
  static logSensitiveDataAccess(userId: string, dataType: string, fields: string[], purpose?: string) {
    logger.audit('sensitive_data_access', {
      action: 'sensitive_data_access',
      actor: userId,
      dataType,
      fields,
      purpose: purpose || 'unknown',
      timestamp: new Date().toISOString()
    }, {
      requestId: ContextGenerator.generateRequestId(),
      userId,
      sensitivity: 'critical',
      security: {
        riskLevel: 'high',
        operation: 'data_access'
      }
    });
  }

  // 配置变更审计
  static logConfigurationChange(userId: string, configType: string, changes: any, oldValue: any, newValue: any) {
    logger.audit('configuration_change', {
      action: 'configuration_change',
      actor: userId,
      configType,
      changes,
      before: oldValue,
      after: newValue,
      timestamp: new Date().toISOString()
    }, {
      requestId: ContextGenerator.generateRequestId(),
      userId,
      sensitivity: 'critical',
      security: {
        riskLevel: 'high',
        operation: 'config_change'
      }
    });
  }

  // API 访问审计
  static logApiAccess(userId: string, apiEndpoint: string, parameters: any, responseCode: number) {
    const riskLevel = responseCode >= 400 ? 'medium' : 'low';

    logger.audit('api_access', {
      action: 'api_access',
      actor: userId,
      endpoint: apiEndpoint,
      parameters: this.sanitizeParameters(parameters),
      responseCode,
      timestamp: new Date().toISOString()
    }, {
      requestId: ContextGenerator.generateRequestId(),
      userId,
      sensitivity: 'internal',
      security: {
        riskLevel,
        operation: 'api_access',
        success: responseCode < 400
      }
    });
  }

  // 文件操作审计
  static logFileOperation(userId: string, operation: string, filePath: string, success: boolean) {
    logger.audit('file_operation', {
      action: 'file_operation',
      actor: userId,
      operation,
      filePath: this.sanitizeFilePath(filePath),
      success,
      timestamp: new Date().toISOString()
    }, {
      requestId: ContextGenerator.generateRequestId(),
      userId,
      sensitivity: 'critical',
      security: {
        riskLevel: success ? 'medium' : 'high',
        operation: 'file_operation',
        success
      }
    });
  }

  // 会话管理审计
  static logSessionManagement(userId: string, action: 'create' | 'destroy' | 'timeout' | 'invalid', sessionId: string) {
    const riskLevel = action === 'destroy' || action === 'timeout' ? 'low' : 'medium';

    logger.audit('session_management', {
      action: 'session_management',
      actor: userId,
      sessionAction: action,
      sessionId,
      timestamp: new Date().toISOString()
    }, {
      requestId: ContextGenerator.generateRequestId(),
      userId,
      sensitivity: 'internal',
      security: {
        riskLevel,
        operation: 'session_management'
      }
    });
  }

  // 隐私销毁审计
  static logDataDeletion(userId: string, dataType: string, recordIds: string[], reason?: string) {
    logger.audit('data_deletion', {
      action: 'data_deletion',
      actor: userId,
      dataType,
      recordIds,
      reason: reason || 'user_request',
      timestamp: new Date().toISOString()
    }, {
      requestId: ContextGenerator.generateRequestId(),
      userId,
critical',
      security: {
        riskLevel: RiskLevel.HIGH,
        operation: 'data_deletion'
      }
    });
  }

  // 参数脱敏函数
  private static sanitizeParameters(params: any): any {
    if (!params) return params;

    const sensitive = ['password', 'token', 'secret', 'key'];
    const sanitized = { ...params };

    for (const key of Object.keys(sanitized)) {
      if (sensitive.some(s => key.toLowerCase().includes(s))) {
        sanitized[key] = '***OBFUSCATED***';
      }
    }

    return sanitized;
  }

  // 文件路径脱敏
  private static sanitizeFilePath(path: string): string {
    // 移除敏感信息，如绝对路径
    const parts = path.split('/').filter(Boolean);
    if (parts.length > 3) {
      return '.../' + parts.slice(-2).join('/');
    }
    return path;
  }
}

## 日志分层管理

### 环境配置管理

```typescript
// src/config/logger.ts
export const loggerConfig = {
  development: {
    level: 'debug',
    filename: 'logs/kodewebui-%DATE%.log',
    console: {
      level: 'debug',
      colorize: true,
      timestamp: true
    },
    files: {
      info: {
        level: 'info',
        maxSize: '50m',
        maxFiles: '7d'
      },
      error: {
        level: 'error',
        maxSize: '30m',
        maxFiles: '30d'
      }
    }
  },
  production: {
    level: 'info',
    filename: 'logs/kodewebui-%DATE%.log',
    files: {
      info: {
        level: 'info',
        maxSize: '20m',
        maxFiles: '14d'
      },
      error: {
        level: 'error',
        maxSize: '10m',
        maxFiles: '30d'
      }
    },
    elasticsearch: {
      enabled: 'ELASTICSEARCH_ENABLED' in process.env,
      url: process.env.ELASTICSEARCH_URL,
      indexPrefix: 'kodewebui-logs'
    },
    prometheus: {
      enabled: 'PROMETHEUS_ENABLED' in process.env,
      endpoint: process.env.PROMETHEUS_PUSH_GATEWAY_URL
    }
  },
  test: {
    level: 'error',
    filename: 'logs/test-%DATE%.log',
    console: {
      level: 'error',
      colorize: false,
      timestamp: false
    }
  }
};

// 根据环境获取配置
export function getLoggerConfig() {
  const env = process.env.NODE_ENV || 'development';
  return loggerConfig[env as keyof typeof loggerConfig] || loggerConfig.development;
}
```

### 日志轮转和压缩

```typescript
// src/services/logging/LogRotator.ts
import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';
import { logger } from './Logger';

export class LogRotator {
  private logDir: string;
  private maxFiles: number;
  private compressAfter: number;

  constructor(logDir = 'logs/', maxFiles = 100, compressAfter = 7) {
    this.logDir = logDir;
    this.maxFiles = maxFiles;
    this.compressAfter = compressAfter;
    this.ensureLogDirExists();
  }

  // 主动轮转日志
  async rotate() {
    try {
      const files = await this.getLogFiles();
      logger.info(`Starting log rotation, found ${files.length} log files`);

      // 压缩旧日志
      await this.compressOldLogs(files);

      // 删除过期日志
      await this.cleanupOldLogs(files);

      logger.info('Log rotation completed');
    } catch (error) {
      logger.error('Failed to rotate logs', { operation: 'log_rotation' }, error);
    }
  }

  // 获取日志文件列表
  private async getLogFiles(): Promise<fs.Dirent[]> {
    try {
      const entries = await fs.promises.readdir(this.logDir, { withFileTypes: true });
      return entries.filter(entry =>
        entry.isFile() &&
        (entry.name.endsWith('.log') || entry.name.endsWith('.gz'))
      );
    } catch (error) {
      logger.error('Failed to read log directory', { logDir: this.logDir }, error);
      return [];
    }
  }

  // 压缩旧日志文件
  private async compressOldLogs(files: fs.Dirent[]) {
    const currentDate = new Date();

    for (const file of files) {
      const filePath = path.join(this.logDir, file.name);

      // 检查文件是否需要压缩
      const stat = await fs.promises.stat(filePath);
      const daysDiff = (currentDate.getTime() - stat.mtime.getTime()) / (1000 * 60 * 60 * 24);

      if (daysDiff > this.compressAfter && file.name.endsWith('.log')) {
        await this.compressFile(filePath);
      }
    }
  }

  // 压缩单个文件
  private async compressFile(filePath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const compressedPath = `${filePath}.gz`;
      const input = fs.createReadStream(filePath);
      const output = fs.createWriteStream(compressedPath);
      const gzip = zlib.createGzip();

      input.pipe(gzip).pipe(output)
        .on('finish', async () => {
          try {
            // 删除原文件
            await fs.promises.unlink(filePath);
            logger.info('Compressed log file', {
              operation: 'log_compression',
              originalPath: filePath,
              compressedPath: compressedPath
            });
            resolve();
          } catch (error) {
            reject(error);
          }
        })
        .on('error', reject);
    });
  }

  // 清理过期日志文件
  private async cleanupOldLogs(files: fs.Dirent[]) {
    const currentDate = new Date();
    const filesWithDates = await Promise.all(
      files.map(async (file) => {
        const filePath = path.join(this.logDir, file.name);
        const stat = await fs.promises.stat(filePath);
        return {
          path: filePath,
          name: file.name,
          mtime: stat.mtime,
          size: stat.size
        };
      })
    );

    // 按修改时间排序，保留最新的文件
    filesWithDates.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

    // 删除超出限制的文件
    if (filesWithDates.length > this.maxFiles) {
      const filesToDelete = filesWithDates.slice(this.maxFiles);

      for (const file of filesToDelete) {
        try {
          await fs.promises.unlink(file.path);
          logger.info('Deleted old log file', {
            operation: 'log_cleanup',
            fileName: file.name,
            fileSize: file.size,
            lastModified: file.mtime.toISOString()
          });
        } catch (error) {
          logger.error('Failed to delete log file', {
            operation: 'log_cleanup',
            fileName: file.name
          }, error);
        }
      }
    }
  }

  // 确保日志目录存在
  private ensureLogDirExists() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }
}

// 导出单例实例
export const logRotator = new LogRotator();
```

## Prometheus/Grafana 监控

### Prometheus 配置

```yaml
# docker-compose.yml (Prometheus & Grafana 栈)
version: '3.8'
services:
  prometheus:
    image: prom/prometheus
    ports:
      - "9090:9090"
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus-data:/prometheus
    networks:
      - monitoring

  grafana:
    image: grafana/grafana
    ports:
      - "3000:3000"
    environment:
      GF_SECURITY_ADMIN_PASSWORD: admin
    volumes:
      - grafana-data:/var/lib/grafana
    networks:
      - monitoring

  pushgateway:
    image: prom/pushgateway
    ports:
      - "9091:9091"
    networks:
      - monitoring

volumes:
  prometheus-data:
  grafana-data:

networks:
  monitoring:
    driver: bridge
```

### Prometheus 配置

```yaml
# monitoring/prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - "alert_rules.yml"

alerting:
  alertmanagers:
    - static_configs:
        - targets: ["alertmanager:9093"]

scrape_configs:
  - job_name: 'kodewebui-app'
    static_configs:
      - targets: ['localhost:8080']
    metrics_path: '/metrics'
    scrape_interval: 30s

  - job_name: 'kodewebui-pushgateway'
    honor_labels: true
    static_configs:
      - targets: ['pushgateway:9091']

  - job_name: 'node-exporter'
    static_configs:
      - targets: ['localhost:9100']

remote_write:
  - url: "https://prometheus-prod-10-prod-us-central-0.grafana.net/api/prom/push"
    authorization:
      credentials: "${GRAFANA_CLOUD_API_KEY}"
```

### 指标收集器

```typescript
// src/services/monitoring/PrometheusMetrics.ts
import { register, collectDefaultMetrics, Gauge, Counter, Histogram, Pushgateway } from 'prom-client';

export class PrometheusMetrics {
  private static instance: PrometheusMetrics;
  private pushgateway?: Pushgateway;
  private metrics = new Map<string, any>();

  constructor() {
    // 收集默认指标（CPU、内存等）
    collectDefaultMetrics({
      prefix: 'kodewebui_'
    });

    this.setupCustomMetrics();
    this.setupPushgateway();
  }

  private setupPushgateway() {
    if (process.env.PROMETHEUS_PUSH_GATEWAY_URL) {
      this.pushgateway = new Pushgateway(
        process.env.PROMETHEUS_PUSH_GATEWAY_URL,
        [],
        register
      );
    }
  }

  private setupCustomMetrics() {
    // 响应时间直方图
    this.metrics.set('http_request_duration_seconds', new Histogram({
      name: 'http_request_duration_seconds',
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'endpoint', 'status_code'],
      buckets: [0.1, 0.5, 1, 2, 5, 10]
    }));

    // 请求计数器
    this.metrics.set('http_requests_total', new Counter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'endpoint', 'status_code']
    }));

    // 内存使用量
    this.metrics.set('memory_usage_bytes', new Gauge({
      name: 'memory_usage_bytes',
      help: 'Current memory usage in bytes'
    }));

    // 活跃用户数
    this.metrics.set('active_users', new Gauge({
      name: 'active_users',
      help: 'Number of active users'
    }));

    // 错误率
    this.metrics.set('error_rate', new Gauge({
      name: 'error_rate',
      help: 'Current error rate (per second)'
    }));

    // 缓存命中率
    this.metrics.set('cache_hit_rate', new Gauge({
      name: 'cache_hit_rate',
      help: 'Cache hit rate percentage',
      labelNames: ['cache_type']
    }));

    // 业务指标
    this.metrics.set('messages_processed_total', new Counter({
      name: 'messages_processed_total',
      help: 'Total number of messages processed',
      labelNames: ['type', 'status']
    }));

    // 性能指标
    this.metrics.set('performance_lcp', new Histogram({
      name: 'performance_lcp',
      help: 'Largest Contentful Paint timing',
      buckets: [1000, 2000, 3000, 5000, 10000]
    }));

    this.metrics.set('performance_fcp', new Histogram({
      name: 'performance_fcp',
      help: 'First Contentful Paint timing',
      buckets: [500, 1000, 2000, 3000, 5000]
    }));
  }

  // HTTP 请求指标更新
  updateHttpRequest(method: string, endpoint: string, statusCode: number, duration: number) {
    const durationInSeconds = duration / 1000;

    this.getMetric('http_request_duration_seconds')
      .observe({ method, endpoint, status_code: statusCode.toString() }, durationInSeconds);

    this.getMetric('http_requests_total')
      .inc({ method, endpoint, status_code: statusCode.toString() });
  }

  // 内存使用量更新
  updateMemoryUsage(usage: number) {
    this.getMetric('memory_usage_bytes').set(usage);
  }

  // 用户数更新
  updateActiveUsers(count: number) {
    this.getMetric('active_users').set(count);
  }

  // 错误率更新
  updateErrorRate(rate: number) {
    this.getMetric('error_rate').set(rate);
  }

  // 缓存命中率更新
  updateCacheHitRate(type: string, rate: number) {
    this.getMetric('cache_hit_rate').set({ cache_type: type }, rate);
  }

  // 消息处理指标
  updateMessageProcessed(type: string, status: 'success' | 'error' | 'timeout') {
    this.getMetric('messages_processed_total').inc({ type, status });
  }

  // 性能指标更新
  updatePerformanceMetrics(lcp?: number, fcp?: number) {
    if (lcp) {
      this.getMetric('performance_lcp').observe(lcp);
    }
    if (fcp) {
      this.getMetric('performance_fcp').observe(fcp);
    }
  }

  private getMetric(name: string): any {
    return this.metrics.get(name);
  }

  // 获取所有指标
  async getMetrics(): Promise<string> {
    return register.metrics();
  }

  // 推送到 Pushgateway
  async pushMetrics(identity?: string) {
    if (this.pushgateway) {
      try {
        await this.pushgateway.push(identity || 'kodewebui');
      } catch (error) {
        console.error('Failed to push metrics to Pushgateway:', error);
      }
    }
  }

  // 获取指标数据
  getRegisteredMetrics() {
    return Array.from(this.metrics.keys());
  }

  static getInstance(): PrometheusMetrics {
    if (!PrometheusMetrics.instance) {
      PrometheusMetrics.instance = new PrometheusMetrics();
    }
    return PrometheusMetrics.instance;
  }
}

export const prometheusMetrics = PrometheusMetrics.getInstance();
```

## 告警配置

### 告警规则定义

```yaml
# monitoring/alert_rules.yml
groups:
  - name: kodewebui.alerts
    rules:
      # 高错误率告警
      - alert: HighErrorRate
        expr: rate(kodewebui_http_requests_total{status_code=~"5.."}[5m]) / rate(kodewebui_http_requests_total[5m]) > 0.05
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
          description: "Error rate is {{ $value }}% of total requests in the last 5 minutes"

      # 慢响应时间告警
      - alert: SlowResponseTime
        expr: histogram_quantile(0.95, rate(kodewebui_http_request_duration_seconds_bucket[5m])) > 5
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Slow response times detected"
          description: "95th percentile response time is {{ $value }}s"

      # 高内存使用率告警
      - alert: HighMemoryUsage
        expr: kodewebui_memory_usage_bytes / 1024 / 1024 > 500
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High memory usage detected"
          description: "Memory usage is {{ $value }}MB"

      # 缓存命中率低下
      - alert: LowCacheHitRate
        expr: kodewebui_cache_hit_rate < 0.8
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Low cache hit rate detected"
          description: "Cache hit rate is {{ $value }}%"

      # LCP 性能退化
      - alert: SlowLCP
        expr: histogram_quantile(0.75, rate(kodewebui_performance_lcp_bucket[10m])) > 3000
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Slow Largest Contentful Paint detected"
          description: "75th percentile LCP is {{ $value }}ms"
```

### Grafana 仪表板配置

```json
// monitoring/grafana-dashboard.json
{
  "dashboard": {
    "title": "KodeWebUI Monitoring Dashboard",
    "tags": ["kodewebui", "monitoring"],
    "panels": [
      {
        "title": "HTTP Response Time",
        "type": "graph",
        "targets": [
          {
            "expr": "histogram_quantile(0.95, rate(kodewebui_http_request_duration_seconds_bucket{job=\"kodewebui-app\"}[5m]))",
            "legendFormat": "95th percentile"
          },
          {
            "expr": "histogram_quantile(0.50, rate(kodewebui_http_request_duration_seconds_bucket{job=\"kodewebui-app\"}[5m]))",
            "legendFormat": "Median"
          }
        ],
        "yAxes": [
          {
            "unit": "seconds",
            "label": "Response Time"
          }
        ]
      },
      {
        "title": "Memory Usage",
        "type": "graph",
        "targets": [
          {
            "expr": "kodewebui_memory_usage_bytes{job=\"kodewebui-app\"} / 1024 / 1024",
            "legendFormat": "Memory Usage (MB)"
          }
        ],
        "thresholds": [
          {
            "value": 300,
            "color": "#ffa500",
            "operator": "gt"
          },
          {
            "value": 500,
            "color": "#ff0000",
            "operator": "gt"
          }
        ]
      },
      {
        "title": "Error Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(kodewebui_http_requests_total{status_code=~\"5..\", job=\"kodewebui-app\"}[5m]) * 100",
            "legendFormat": "5xx Error Rate (%)"
          },
          {
            "expr": "rate(kodewebui_http_requests_total{status_code=~\"4..\", job=\"kodewebui-app\"}[5m]) * 100",
            "legendFormat": "4xx Error Rate (%)"
          }
        ]
      },
      {
        "title": "Cache Hit Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "kodewebui_cache_hit_rate{job=\"kodewebui-app\"} * 100",
            "legendFormat": "Cache Hit Rate (%)"
          }
        ],
        "thresholds": [
          {
            "value": 80,
            "color": "#ffa500",
            "operator": "lt"
          }
        ]
      },
      {
        "title": "Performance Metrics - LCP",
        "type": "graph",
        "targets": [
          {
            "expr": "histogram_quantile(0.75, rate(kodewebui_performance_lcp_bucket{job=\"kodewebui-app\"}[5m]))",
            "legendFormat": "75th percentile LCP"
          }
        ],
        "thresholds": [
          {
            "value": 2500,
            "color": "#ffa500",
            "operator": "gt"
          },
          {
            "value": 4000,
            "color": "#ff0000",
            "operator": "gt"
          }
        ]
      }
    ]
  }
}
```

## 实现示例

### 集成到应用中

```typescript
// src/index.ts - 应用启动配置
import express from 'express';
import { logger } from './services/logging/Logger';
import { performanceMonitor } from './services/monitoring/EnhancedPerformanceMonitor';
import { prometheusMetrics } from './services/monitoring/PrometheusMetrics';
import { createLogMiddleware } from './services/logging/middleware';

// 初始化应用
const app = express();

// 日志中间件
app.use(createLogMiddleware());

// 性能监控中间件
app.use((req: any, res: any, next: any) => {
  const startTime = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startTime) / 1000000;

    // 更新 Prometheus 指标
    prometheusMetrics.updateHttpRequest(
      req.method,
      req.route?.path || req.path,
      res.statusCode,
      durationMs
    );

    // 更新性能监控器
    performanceMonitor.recordRequest(
      req.method,
      req.route?.path || req.path,
      durationMs,
      res.statusCode
    );
  });

  next();
});

// 健康检查端点
app.get('/health', async (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Prometheus 指标端点
app.get('/metrics', async (req, res) => {
  try {
    const metrics = await prometheusMetrics.getMetrics();
    res.set('Content-Type', 'text/plain; charset=utf-8');
    res.send(metrics);
  } catch (error) {
    logger.error('Failed to get metrics', req.context, error);
    res.status(500).send('Failed to get metrics');
  }
});

// 示例 API 端点
app.get('/api/messages', async (req, res) => {
  try {
    // 模拟业务逻辑
    await new Promise(resolve => setTimeout(resolve, 50));

    res.json({
      messages: [
        { id: 1, text: 'Hello from KodeWebUI!' },
        { id: 2, text: 'Distributed tracing in action' }
      ]
    });

    prometheusMetrics.updateMessageProcessed('fetch', 'success');
  } catch (error) {
    logger.error('Failed to fetch messages', req.context, error);
    prometheusMetrics.updateMessageProcessed('fetch', 'error');
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 错误处理中间件
app.use((error: Error, req: any, res: any, next: any) => {
  logger.error('Unhandled server error', req.context, error);

  // 更新错误指标
  prometheusMetrics.getMetric('http_requests_total')
    .inc({ method: req.method, endpoint: req.path, status_code: '500' });

  res.status(500).json({
    error: 'Internal server error',
    requestId: req.context?.requestId
  });
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  logger.info(`KodeWebUI server started on port ${PORT}`);
});

// 定期推送指标
setInterval(async () => {
  await prometheusMetrics.pushMetrics();
}, 10000); // 每10秒推送一次
```

### React 组件集成

```typescript
// src/components/MonitoredComponent.tsx
import React, { useEffect, useState } from 'react';
import { logger } from '../services/logging/Logger';
import { ContextGenerator } from '../services/logging/ContextGenerator';

interface MonitoredComponentProps {
  userId?: string;
  componentName: string;
}

const MonitoredComponent: React.FC<MonitoredComponentProps> = ({ userId, componentName }) => {
  const [renderStartTime] = useState(performance.now());

  useEffect(() => {
    // 记录组件渲染性能
    const renderTime = performance.now() - renderStartTime;
    const context = ContextGenerator.generateRequestContext(userId);

    logger.info(`Component ${componentName} rendered`, context, {
      componentName,
      renderTime: Math.round(renderTime),
      operation: 'component_render'
    });

    return () => {
      // 记录组件卸载
      logger.info(`Component ${componentName} unmounted`, context, {
        componentName,
        operation: 'component_unmount'
      });
    };
  }, [componentName, renderStartTime, userId]);

  const handleUserAction = () => {
    const context = ContextGenerator.generateRequestContext(userId);

    logger.info(`User action in ${componentName}`, context, {
      componentName,
      action: 'user_click',
      operation: 'user_action'
    });
  };

  return (
    <div onClick={handleUserAction}>
      {/* 组件内容 */}
    </div>
  );
};

// 用户认证监听
export const useAuthenticationAudit = (userId?: string) => {
  useEffect(() => {
    if (userId) {
      logger.info('User authentication successful', {
        requestId: ContextGenerator.generateRequestId(),
        userId,
        operation: 'authentication_success'
      });
    }
  }, [userId]);
};

export default MonitoredComponent;
```

## 部署指南

### 环境变量配置

```bash
# .env.production
NODE_ENV=production
LOG_LEVEL=info
PORT=8080

# Winston 配置
ELASTICSEARCH_ENABLED=true
ELASTICSEARCH_URL=https://elasticsearch.example.com:9200
ELASTICSEARCH_USER=kodewebui
ELASTICSEARCH_PASSWORD=<secure-password>

# Prometheus 配置
PROMETHEUS_ENABLED=true
PROMETHEUS_PUSH_GATEWAY_URL=http://pushgateway.example.com:9091

# Grafana 配置
GRAFANA_CLOUD_API_KEY=<api-key>

# 内存监控阈值
MEMORY_THRESHOLD_MB=400
```

### 部署步骤

1. **构建 Docker 镜像**
```dockerfile
# Dockerfile
FROM node:18-alpine

WORKDIR /app

# 安装依赖
COPY package*.json ./
RUN npm ci --only=production

# 复制应用代码
COPY . .

# 创建日志目录
RUN mkdir -p logs

# 执行权限设置
RUN chmod +x scripts/*.js

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:8080/health || exit 1

CMD ["npm", "start"]
```

2. **部署到 Kubernetes**
```yaml
# k8s/deployment.yml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: kodewebui
spec:
  replicas: 3
  selector:
    matchLabels:
      app: kodewebui
  template:
    metadata:
      labels:
        app: kodewebui
    spec:
      containers:
      - name: kodewebui
        image: kodewebui:latest
        ports:
        - containerPort: 8080
        envFrom:
          - configMapRef:
              name: kodewebui-config
          - secretRef:
              name: kodewebui-secrets
        resources:
          requests:
            memory: "256Mi"
            cpu: "100m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        volumeMounts:
        - name: logs
          mountPath: /app/logs
        - name: cache
          mountPath: /app/cache
      volumes:
      - name: logs
        emptyDir: {}
      - name: cache
        emptyDir: {}
```

3. **监控栈部署**
```bash
# 使用 Docker Compose 部署完整监控栈
docker-compose -f monitoring/docker-compose.yml up -d

# 或使用 Helm 在 Kubernetes 中部署
helm install prometheus stable/prometheus --namespace monitoring
helm install grafana stable/grafana --namespace monitoring
```

### 验证部署

1. **检查日志输出**
```bash
# 查看应用日志
kubectl logs -f deployment/kodewebui

# 查看 최근 로그 파일
tail -f logs/kodewebui-$(date +%Y-%m-%d).log
```

2. **验证监控指标**
```bash
# 检查 Prometheus 目标状态
curl http://prometheus:9090/targets

# 检查应用指标
curl http://kodewebui:8080/metrics
```

3. **Grafana 仪表板**
- 访问 http://grafana:3000
- 导入监控面板进行可视化监控

---

## 总结

本日志记录和监控文档为 KodeWebUI 项目建立了完善的日志系统，通过以下方式实现：

✅ **Winston集成**：多层级日志存储，支持控制台、文件、Elasticsearch、Prometheus 输出  
✅ **结构化日志**：包含请求ID、用户轨迹、性能指标的用户权限上下文  
✅ **性能监控**：集成的 Web Vitals、内存监控、响应时间跟踪  
✅ **审计日志**：基于权限管理的敏感操作记录和风险评估  
✅ **日志分层**：DEV/PROD 环境的日志级别和轮转策略  
✅ **实时监控**：Prometheus/Grafana 集成和告警配置  

系统提供了完整的实现代码、可配置的环境支持和部署指导，确保应用的可靠性和可观察性。通过集成 Kode 项目的权限管理实践，实现了安全高效的日志管理和性能监控方案。
      sensitivity: '
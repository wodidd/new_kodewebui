import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';

/**
 * 日志级别
 */
export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  DEBUG = 'debug'
}

/**
 * 日志配置接口
 */
export interface LogConfig {
  level: LogLevel;
  enableConsole: boolean;
  enableFile: boolean;
  logDirectory: string;
  maxFiles: number;
  maxSize: string;
}

/**
 * 日志记录器服务
 */
export class LoggingService {
  private logger: winston.Logger;
  private static instance: LoggingService;

  private constructor() {
    this.logger = this.createLogger();
  }

  public static getInstance(): LoggingService {
    if (!LoggingService.instance) {
      LoggingService.instance = new LoggingService();
    }
    return LoggingService.instance;
  }

  /**
   * 创建日志记录器
   */
  private createLogger(): winston.Logger {
    const config: LogConfig = {
      level: (process.env.LOG_LEVEL as LogLevel) || LogLevel.INFO,
      enableConsole: process.env.NODE_ENV !== 'test',
      enableFile: process.env.NODE_ENV !== 'test',
      logDirectory: process.env.LOG_DIR || './logs',
      maxFiles: 30,
      maxSize: '20m'
    };

    const transports: winston.transport[] = [];

    // 控制台传输
    if (config.enableConsole) {
      transports.push(new winston.transports.Console({
        format: winston.format.combine(
          winston.format.colorize(),
          winston.format.timestamp(),
          winston.format.printf(({ timestamp, level, message, ...meta }) => {
            const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
            return `${timestamp} [${level}]: ${message}${metaStr}`;
          })
        )
      }));
    }

    // 文件传输 - 错误日志
    if (config.enableFile) {
      const errorTransporter = new DailyRotateFile({
        filename: 'error-%DATE%.log',
        dirname: config.logDirectory,
        datePattern: 'YYYY-MM-DD',
        level: LogLevel.ERROR,
        maxSize: config.maxSize,
        maxFiles: config.maxFiles,
        zippedArchive: true,
        format: winston.format.combine(
          winston.format.timestamp(),
          winston.format.errors({ stack: true }),
          winston.format.json()
        )
      });

      // 文件传输 - 组合日志
      const combinedTransporter = new DailyRotateFile({
        filename: 'combined-%DATE%.log',
        dirname: config.logDirectory,
        datePattern: 'YYYY-MM-DD',
        maxSize: config.maxSize,
        maxFiles: config.maxFiles,
        zippedArchive: true,
        format: winston.format.combine(
          winston.format.timestamp(),
          winston.format.errors({ stack: true }),
          winston.format.json()
        )
      });

      transports.push(errorTransporter, combinedTransporter);
    }

    return winston.createLogger({
      level: config.level,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
      transports,
      exceptionHandlers: config.enableFile ? [
        new DailyRotateFile({
          filename: 'exceptions-%DATE%.log',
          dirname: config.logDirectory,
          datePattern: 'YYYY-MM-DD'
        })
      ] : undefined,
      rejectionHandlers: config.enableFile ? [
        new DailyRotateFile({
          filename: 'rejections-%DATE%.log',
          dirname: config.logDirectory,
          datePattern: 'YYYY-MM-DD'
        })
      ] : undefined
    });
  }

  /**
   * 记录错误日志
   */
  public error(message: string, meta?: any): void {
    this.logger.log(LogLevel.ERROR, message, meta);
  }

  /**
   * 记录警告日志
   */
  public warn(message: string, meta?: any): void {
    this.logger.log(LogLevel.WARN, message, meta);
  }

  /**
   * 记录信息日志
   */
  public info(message: string, meta?: any): void {
    this.logger.log(LogLevel.INFO, message, meta);
  }

  /**
   * 记录调试日志
   */
  public debug(message: string, meta?: any): void {
    this.logger.log(LogLevel.DEBUG, message, meta);
  }

  /**
   * 记录HTTP请求
   */
  public logRequest(method: string, url: string, statusCode: number, duration: number, userAgent: string, ip: string): void {
    this.info('HTTP Request', {
      method,
      url,
      statusCode,
      duration,
      userAgent,
      ip,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 记录WebSocket事件
   */
  public logWebSocketEvent(event: string, userId: string, sessionId?: string, data?: any): void {
    this.info('WebSocket Event', {
      event,
      userId,
      sessionId,
      data,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 记录工具执行
   */
  public logToolExecution(toolId: string, userId: string, executionId: string, startTime: Date, duration: number, success: boolean, error?: string): void {
    if (success) {
      this.info('Tool Execution Success', {
        toolId,
        userId,
        executionId,
        startTime,
        duration,
        success: true,
        timestamp: new Date().toISOString()
      });
    } else {
      this.error('Tool Execution Failed', {
        toolId,
        userId,
        executionId,
        startTime,
        duration,
        success: false,
        error,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 记录性能指标
   */
  public logPerformanceMetrics(position: string, duration: number, metadata?: any): void {
    this.info('Performance Metric', {
      position,
      duration,
      metadata,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 记录安全事件
   */
  public logSecurityEvent(event: string, severity: 'low' | 'medium' | 'high' | 'critical', details: any): void {
    const level = severity === 'critical' ? LogLevel.ERROR :
                  severity === 'high' ? LogLevel.ERROR :
                  severity === 'medium' ? LogLevel.WARN : LogLevel.INFO;

    this.logger.log(level, `Security Event: ${event}`, {
      security: true,
      severity,
      details,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 记录业务指标
   */
  public logBusinessMetric(event: string, value: number, metadata?: any): void {
    this.info('Business Metric', {
      event,
      value,
      metadata,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 获取日志统计信息
   */
  public getLogStats(): { level: LogLevel; count: number }[] {
    // Implementation would require counting logs by level
    // Return dummy stats for now
    return [
      { level: LogLevel.ERROR, count: 0 },
      { level: LogLevel.WARN, count: 0 },
      { level: LogLevel.INFO, count: 0 },
      { level: LogLevel.DEBUG, count: 0 }
    ];
  }
}

// 全局日志服务实例
export const loggingService = LoggingService.getInstance();
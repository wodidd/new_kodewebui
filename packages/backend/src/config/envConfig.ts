import dotenv from 'dotenv';
import path from 'path';

// 加载环境变量
dotenv.config();

// 环境配置接口
interface EnvironmentConfig {
  // 应用配置
  NODE_ENV: string;
  PORT: number;
  API_PREFIX: string;
  CORS_ORIGINS: string[];

  // 数据库配置
  MONGODB_URI: string;

  // Redis配置
  REDIS_URL?: string;
  REDIS_HOST: string;
  REDIS_PORT: number;
  REDIS_PASSWORD?: string;
  REDIS_DB: number;

  // JWT配置
  JWT_SECRET_KEY: string;
  JWT_REFRESH_SECRET_KEY: string;
  JWT_EXPIRE_IN: number;
  JWT_REFRESH_EXPIRE_IN: number;
  JWT_ISSUER: string;
  JWT_AUDIENCE: string;

  // 文件上传配置
  UPLOAD_DEST: string;
  MAX_FILE_SIZE: number;
  MAX_FILES_COUNT: number;
  FILE_TYPES_ALLOWED: string[];

  // 外部API配置
  AI_API_KEY?: string;
  AI_API_BASE_URL: string;
  SEARCH_API_KEY?: string;
  SEARCH_API_BASE_URL: string;
  TOOL_API_BASE_URL: string;
  TOOL_API_TIMEOUT: number;
  TOOL_API_MAX_RETRIES: number;
  TOOL_API_RETRY_DELAY: number;

  // 安全配置
  ENCRYPTION_KEY: string;
  ENCRYPTION_IV: string;
  BCRYPT_ROUNDS: number;

  // 会话配置
  SESSION_TTL: number;
  SESSION_MAX_AGE: number;

  // 缓存配置
  CACHE_DEFAULT_TTL: number;
  CACHE_USER_DATA_TTL: number;
  CACHE_SESSION_TTL: number;
  CACHE_TOOL_CONFIG_TTL: number;
  CACHE_FILE_METADATA_TTL: number;
  CACHE_STATS_TTL: number;

  // 限流配置
  RATE_LIMIT_WINDOW_MS: number;
  RATE_LIMIT_MAX_REQUESTS: number;

  // 日志配置
  LOG_LEVEL: string;
  LOG_FORMAT: string;
  LOG_DESTINATION: string;
  LOG_MAX_FILE_SIZE: number;
  LOG_MAX_FILES: number;

  // 邮件配置
  EMAIL_SMTP_HOST?: string;
  EMAIL_SMTP_PORT?: number;
  EMAIL_SMTP_SECURE: boolean;
  EMAIL_SMTP_USER?: string;
  EMAIL_SMTP_PASS?: string;
  EMAIL_FROM?: string;
  EMAIL_FROM_NAME: string;

  // 存储配置
  AWS_S3_ACCESS_KEY_ID?: string;
  AWS_S3_SECRET_ACCESS_KEY?: string;
  AWS_S3_REGION: string;
  AWS_S3_BUCKET_NAME: string;
  AWS_S3_ENDPOINT?: string;

  GCS_PROJECT_ID?: string;
  GCS_BUCKET_NAME?: string;
  GCS_KEY_FILENAME?: string;

  // 监控和分析
  METRICS_ENABLED: boolean;
  METRICS_PORT: number;
  ANALYTICS_ENABLED: boolean;
  ANALYTICS_TRACKING_ID?: string;

  // 开发配置
  DEBUG_MODE: boolean;
  DEBUG_DATABASE_QUERIES: boolean;
  DEBUG_CACHE_OPERATIONS: boolean;
  DEBUG_FILE_OPERATIONS: boolean;
  DEV_CORS_ENABLED: boolean;
  DEV_ERROR_STACK_TRACES: boolean;
  DEV_DATABASE_AUTO_SYNC: boolean;

  // 生产配置
  PRODUCTION_CACHE_DISABLE: boolean;
  PRODUCTION_LOG_LEVEL: string;
  PRODUCTION_RATE_LIMIT_ENABLED: boolean;
  PRODUCTION_FILE_COMPRESSION_ENABLED: boolean;
  PRODUCTION_SSL_REDIRECT_ENABLED: boolean;
  PRODUCTION_AUTO_RESTART_ENABLED: boolean;
  PRODUCTION_MEMORY_MONITORING_ENABLED: boolean;
  PRODUCTION_HEALTH_CHECKS_ENABLED: boolean;

  // 备份配置
  BACKUP_ENABLED: boolean;
  BACKUP_SCHEDULE: string;
  BACKUP_RETENTION_DAYS: number;
  BACKUP_OUTPUT_DIR: string;

  // 第三方集成
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  GITHUB_OAUTH_CALLBACK_URL: string;

  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_OAUTH_REDIRECT_URI: string;

  DISCORD_WEBHOOK_URL?: string;
  SLACK_WEBHOOK_URL?: string;
  SLACK_CHANNEL: string;
}

class EnvironmentConfigurationManager {
  private config: EnvironmentConfig;
  private loaded: boolean = false;

  constructor() {
    this.config = this.loadConfiguration();
    this.loaded = true;
  }

  /**
   * 加载并验证环境配置
   */
  private loadConfiguration(): EnvironmentConfig {
    return {
      // 应用配置
      NODE_ENV: this.getEnv('NODE_ENV', 'development'),
      PORT: this.getEnvNumber('PORT', 3000),
      API_PREFIX: this.getEnv('API_PREFIX', '/api'),
      CORS_ORIGINS: this.getEnvArray('CORS_ORIGINS', ['http://localhost:3000', 'http://127.0.0.1:3000']),

      // 数据库配置
      MONGODB_URI: this.getEnvRequired('MONGODB_URI', 'mongodb://localhost:27017/kodewebui'),
      REDIS_URL: this.getEnv('REDIS_URL'),
      REDIS_HOST: this.getEnv('REDIS_HOST', 'localhost'),
      REDIS_PORT: this.getEnvNumber('REDIS_PORT', 6379),
      REDIS_PASSWORD: this.getEnv('REDIS_PASSWORD'),
      REDIS_DB: this.getEnvNumber('REDIS_DB', 0),

      // JWT配置
      JWT_SECRET_KEY: this.getEnvRequired('JWT_SECRET_KEY'),
      JWT_REFRESH_SECRET_KEY: this.getEnvRequired('JWT_REFRESH_SECRET_KEY'),
      JWT_EXPIRE_IN: this.getEnvNumber('JWT_EXPIRE_IN', 3600),
      JWT_REFRESH_EXPIRE_IN: this.getEnvNumber('JWT_REFRESH_EXPIRE_IN', 2592000),
      JWT_ISSUER: this.getEnv('JWT_ISSUER', 'kodewebui-backend'),
      JWT_AUDIENCE: this.getEnv('JWT_AUDIENCE', 'kodewebui-clients'),

      // 文件上传配置
      UPLOAD_DEST: this.getEnv('UPLOAD_DEST', './uploads'),
      MAX_FILE_SIZE: this.getEnvNumber('MAX_FILE_SIZE', 104857600), // 100MB
      MAX_FILES_COUNT: this.getEnvNumber('MAX_FILES_COUNT', 10),
      FILE_TYPES_ALLOWED: this.getEnvArray('FILE_TYPES_ALLOWED', [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'application/pdf', 'text/plain', 'application/json', 'application/zip'
      ]),

      // 外部API配置
      AI_API_KEY: this.getEnv('AI_API_KEY'),
      AI_API_BASE_URL: this.getEnv('AI_API_BASE_URL', 'https://api.anthropic.com'),
      SEARCH_API_KEY: this.getEnv('SEARCH_API_KEY'),
      SEARCH_API_BASE_URL: this.getEnv('SEARCH_API_BASE_URL', 'https://api.google.com/customsearch'),
      TOOL_API_BASE_URL: this.getEnv('TOOL_API_BASE_URL', 'http://localhost:3001/api/tools'),
      TOOL_API_TIMEOUT: this.getEnvNumber('TOOL_API_TIMEOUT', 30000),
      TOOL_API_MAX_RETRIES: this.getEnvNumber('TOOL_API_MAX_RETRIES', 3),
      TOOL_API_RETRY_DELAY: this.getEnvNumber('TOOL_API_RETRY_DELAY', 1000),

      // 安全配置
      ENCRYPTION_KEY: this.getEnvRequired('ENCRYPTION_KEY'),
      ENCRYPTION_IV: this.getEnvRequired('ENCRYPTION_IV'),
      BCRYPT_ROUNDS: this.getEnvNumber('BCRYPT_ROUNDS', 12),

      // 会话配置
      SESSION_TTL: this.getEnvNumber('SESSION_TTL', 3600),
      SESSION_MAX_AGE: this.getEnvNumber('SESSION_MAX_AGE', 2592000),

      // 缓存配置
      CACHE_DEFAULT_TTL: this.getEnvNumber('CACHE_DEFAULT_TTL', 3600),
      CACHE_USER_DATA_TTL: this.getEnvNumber('CACHE_USER_DATA_TTL', 1800),
      CACHE_SESSION_TTL: this.getEnvNumber('CACHE_SESSION_TTL', 3600),
      CACHE_TOOL_CONFIG_TTL: this.getEnvNumber('CACHE_TOOL_CONFIG_TTL', 7200),
      CACHE_FILE_METADATA_TTL: this.getEnvNumber('CACHE_FILE_METADATA_TTL', 3600),
      CACHE_STATS_TTL: this.getEnvNumber('CACHE_STATS_TTL', 1800),

      // 限流配置
      RATE_LIMIT_WINDOW_MS: this.getEnvNumber('RATE_LIMIT_WINDOW_MS', 900000),
      RATE_LIMIT_MAX_REQUESTS: this.getEnvNumber('RATE_LIMIT_MAX_REQUESTS', 100),

      // 日志配置
      LOG_LEVEL: this.getEnv('LOG_LEVEL', 'info'),
      LOG_FORMAT: this.getEnv('LOG_FORMAT', 'json'),
      LOG_DESTINATION: this.getEnv('LOG_DESTINATION', 'stdout'),
      LOG_MAX_FILE_SIZE: this.getEnvNumber('LOG_MAX_FILE_SIZE', 10485760),
      LOG_MAX_FILES: this.getEnvNumber('LOG_MAX_FILES', 5),

      // 邮件配置
      EMAIL_SMTP_HOST: this.getEnv('EMAIL_SMTP_HOST'),
      EMAIL_SMTP_PORT: this.getEnvNumber('EMAIL_SMTP_PORT', 587),
      EMAIL_SMTP_SECURE: this.getEnvBoolean('EMAIL_SMTP_SECURE', false),
      EMAIL_SMTP_USER: this.getEnv('EMAIL_SMTP_USER'),
      EMAIL_SMTP_PASS: this.getEnv('EMAIL_SMTP_PASS'),
      EMAIL_FROM: this.getEnv('EMAIL_FROM'),
      EMAIL_FROM_NAME: this.getEnv('EMAIL_FROM_NAME', 'KodeWebUI'),

      // 存储配置
      AWS_S3_ACCESS_KEY_ID: this.getEnv('AWS_S3_ACCESS_KEY_ID'),
      AWS_S3_SECRET_ACCESS_KEY: this.getEnv('AWS_S3_SECRET_ACCESS_KEY'),
      AWS_S3_REGION: this.getEnv('AWS_S3_REGION', 'us-east-1'),
      AWS_S3_BUCKET_NAME: this.getEnv('AWS_S3_BUCKET_NAME', 'kodewebui-files'),
      AWS_S3_ENDPOINT: this.getEnv('AWS_S3_ENDPOINT'),

      // GCS 配置
      GCS_PROJECT_ID: this.getEnv('GCS_PROJECT_ID'),
      GCS_BUCKET_NAME: this.getEnv('GCS_BUCKET_NAME', 'kodewebui-files'),
      GCS_KEY_FILENAME: this.getEnv('GCS_KEY_FILENAME'),

      // 监控和分析
      METRICS_ENABLED: this.getEnvBoolean('METRICS_ENABLED', false),
      METRICS_PORT: this.getEnvNumber('METRICS_PORT', 9090),
      ANALYTICS_ENABLED: this.getEnvBoolean('ANALYTICS_ENABLED', false),
      ANALYTICS_TRACKING_ID: this.getEnv('ANALYTICS_TRACKING_ID'),

      // 开发配置
      DEBUG_MODE: this.getEnvBoolean('DEBUG_MODE', false),
      DEBUG_DATABASE_QUERIES: this.getEnvBoolean('DEBUG_DATABASE_QUERIES', false),
      DEBUG_CACHE_OPERATIONS: this.getEnvBoolean('DEBUG_CACHE_OPERATIONS', false),
      DEBUG_FILE_OPERATIONS: this.getEnvBoolean('DEBUG_FILE_OPERATIONS', false),
      DEV_CORS_ENABLED: this.getEnvBoolean('DEV_CORS_ENABLED', true),
      DEV_ERROR_STACK_TRACES: this.getEnvBoolean('DEV_ERROR_STACK_TRACES', true),
      DEV_DATABASE_AUTO_SYNC: this.getEnvBoolean('DEV_DATABASE_AUTO_SYNC', false),

      // 生产配置
      PRODUCTION_CACHE_DISABLE: this.getEnvBoolean('PRODUCTION_CACHE_DISABLE', false),
      PRODUCTION_LOG_LEVEL: this.getEnv('PRODUCTION_LOG_LEVEL', 'warn'),
      PRODUCTION_RATE_LIMIT_ENABLED: this.getEnvBoolean('PRODUCTION_RATE_LIMIT_ENABLED', true),
      PRODUCTION_FILE_COMPRESSION_ENABLED: this.getEnvBoolean('PRODUCTION_FILE_COMPRESSION_ENABLED', true),
      PRODUCTION_SSL_REDIRECT_ENABLED: this.getEnvBoolean('PRODUCTION_SSL_REDIRECT_ENABLED', true),
      PRODUCTION_AUTO_RESTART_ENABLED: this.getEnvBoolean('PRODUCTION_AUTO_RESTART_ENABLED', true),
      PRODUCTION_MEMORY_MONITORING_ENABLED: this.getEnvBoolean('PRODUCTION_MEMORY_MONITORING_ENABLED', true),
      PRODUCTION_HEALTH_CHECKS_ENABLED: this.getEnvBoolean('PRODUCTION_HEALTH_CHECKS_ENABLED', true),

      // 备份配置
      BACKUP_ENABLED: this.getEnvBoolean('BACKUP_ENABLED', true),
      BACKUP_SCHEDULE: this.getEnv('BACKUP_SCHEDULE', '0 2 * * *'),
      BACKUP_RETENTION_DAYS: this.getEnvNumber('BACKUP_RETENTION_DAYS', 30),
      BACKUP_OUTPUT_DIR: this.getEnv('BACKUP_OUTPUT_DIR', './backups'),

      // 第三方集成
      GITHUB_CLIENT_ID: this.getEnv('GITHUB_CLIENT_ID'),
      GITHUB_CLIENT_SECRET: this.getEnv('GITHUB_CLIENT_SECRET'),
      GITHUB_OAUTH_CALLBACK_URL: this.getEnv('GITHUB_OAUTH_CALLBACK_URL', 'http://localhost:3000/api/auth/github/callback'),

      GOOGLE_CLIENT_ID: this.getEnv('GOOGLE_CLIENT_ID'),
      GOOGLE_CLIENT_SECRET: this.getEnv('GOOGLE_CLIENT_SECRET'),
      GOOGLE_OAUTH_REDIRECT_URI: this.getEnv('GOOGLE_OAUTH_REDIRECT_URI', 'http://localhost:3000/api/auth/google/callback'),

      DISCORD_WEBHOOK_URL: this.getEnv('DISCORD_WEBHOOK_URL'),
      SLACK_WEBHOOK_URL: this.getEnv('SLACK_WEBHOOK_URL'),
      SLACK_CHANNEL: this.getEnv('SLACK_CHANNEL', '#notifications')
    };
  }

  /**
   * 获取环境变量值（字符串）
   */
  private getEnv(key: string, defaultValue?: string): string {
    const value = process.env[key];
    if (value === undefined || value === null) {
      if (defaultValue !== undefined) {
        return defaultValue;
      }
      throw new Error(`Required environment variable ${key} is not set`);
    }
    return value;
  }

  /**
   * 获取必需的环境变量
   */
  private getEnvRequired(key: string, defaultValue?: string): string {
    const value = process.env[key];
    if (value === undefined || value === null) {
      if (defaultValue !== undefined) {
        return defaultValue;
      }
      throw new Error(`Required environment variable ${key} is not set. Please check your .env file.`);
    }
    return value;
  }

  /**
   * 获取环境变量值（数字）
   */
  private getEnvNumber(key: string, defaultValue?: number): number {
    const value = process.env[key];
    if (value === undefined || value === null) {
      return defaultValue || 0;
    }
    const parsed = parseInt(value, 10);
    if (isNaN(parsed)) {
      console.warn(`Environment variable ${key} is not a valid number. Using default value: ${defaultValue}`);
      return defaultValue || 0;
    }
    return parsed;
  }

  /**
   * 获取环境变量值（布尔值）
   */
  private getEnvBoolean(key: string, defaultValue: boolean = false): boolean {
    const value = process.env[key];
    if (value === undefined || value === null) {
      return defaultValue;
    }
    return value.toLowerCase() === 'true' || value === '1';
  }

  /**
   * 获取环境变量值（数组）
   */
  private getEnvArray(key: string, defaultValue?: string[]): string[] {
    const value = process.env[key];
    if (value === undefined || value === null) {
      return defaultValue || [];
    }
    return value.split(',').map(item => item.trim());
  }

  /**
   * 获取配置实例
   */
  getConfig(): EnvironmentConfig {
    return { ...this.config };
  }

  /**
   * 验证配置完整性
   */
  validateConfiguration(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // 检查必需的环境变量
    const requiredVars = [
      'JWT_SECRET_KEY',
      'JWT_REFRESH_SECRET_KEY',
      'ENCRYPTION_KEY',
      'ENCRYPTION_IV'
    ];

    requiredVars.forEach(varName => {
      if (!process.env[varName]) {
        errors.push(`Missing required environment variable: ${varName}`);
      }
    });

    // 检查密钥长度
    if (this.config.ENCRYPTION_KEY && this.config.ENCRYPTION_KEY.length !== 64) {
      errors.push('ENCRYPTION_KEY must be 256 bits (64 hex characters) long');
    }

    if (this.config.ENCRYPTION_IV && this.config.ENCRYPTION_IV.length !== 32) {
      errors.push('ENCRYPTION_IV must be 128 bits (32 hex characters) long');
    }

    // 检查端口范围
    if (this.config.PORT < 1 || this.config.PORT > 65535) {
      errors.push('PORT must be between 1 and 65535');
    }

    // 检查文件大小限制
    if (this.config.MAX_FILE_SIZE < 0) {
      errors.push('MAX_FILE_SIZE cannot be negative');
    }

    // 检查MongoDB URI格式
    if (!this.config.MONGODB_URI.startsWith('mongodb://') && !this.config.MONGODB_URI.startsWith('mongodb+srv://')) {
      errors.push('MONGODB_URI must be a valid MongoDB connection string');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 检查是否为生产环境
   */
  isProduction(): boolean {
    return this.config.NODE_ENV === 'production';
  }

  /**
   * 检查是否为开发环境
   */
  isDevelopment(): boolean {
    return this.config.NODE_ENV === 'development';
  }

  /**
   * 检查是否为测试环境
   */
  isTest(): boolean {
    return this.config.NODE_ENV === 'test';
  }

  /**
   * 获取安全的配置副本（隐藏敏感信息）
   */
  getSafeConfig(): Partial<EnvironmentConfig> {
    const config = { ...this.config };

    // 隐藏敏感信息
    const sensitiveKeys = [
      'JWT_SECRET_KEY',
      'JWT_REFRESH_SECRET_KEY',
      'ENCRYPTION_KEY',
      'ENCRYPTION_IV',
      'AI_API_KEY',
      'SEARCH_API_KEY',
      'GITHUB_CLIENT_SECRET',
      'GOOGLE_CLIENT_SECRET',
      'EMAIL_SMTP_PASS',
      'AWS_S3_SECRET_ACCESS_KEY',
      'REDIS_PASSWORD'
    ];

    sensitiveKeys.forEach(key => {
      if ((config as any)[key]) {
        (config as any)[key] = '*** HIDDEN ***';
      }
    });

    return config;
  }

  /**
   * 获取配置摘要
   */
  getConfigSummary(): any {
    return {
      environment: this.config.NODE_ENV,
      port: this.config.PORT,
      database: {
        mongoDB: !!this.config.MONGODB_URI,
        redis: !!this.config.REDIS_URL
      },
      security: {
        jwtEnabled: !!this.config.JWT_SECRET_KEY,
        encryptionEnabled: !!this.config.ENCRYPTION_KEY && !!this.config.ENCRYPTION_IV,
        bcryptRounds: this.config.BCRYPT_ROUNDS
      },
      features: {
        analytics: this.config.ANALYTICS_ENABLED,
        metrics: this.config.METRICS_ENABLED,
        backups: this.config.BACKUP_ENABLED,
        fileUploads: this.config.MAX_FILE_SIZE > 0
      },
      cache: {
        defaultTTL: this.config.CACHE_DEFAULT_TTL,
        enabled: !this.config.PRODUCTION_CACHE_DISABLE
      },
      limits: {
        rateLimit: this.config.RATE_LIMIT_MAX_REQUESTS,
        fileUpload: `${Math.round(this.config.MAX_FILE_SIZE / 1024 / 1024)}MB`
      }
    };
  }

  /**
   * 重新加载配置（通常用在测试中）
   */
  reload(): void {
    // 重新加载 .env 文件
    dotenv.config({ override: true });
    this.config = this.loadConfiguration();
  }

  /**
   * 转换为环境变量格式
   */
  toEnvironmentVariables(): Record<string, string> {
    const env: Record<string, string> = {};

    Object.entries(this.config).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        if (Array.isArray(value)) {
          env[key] = value.join(',');
        } else if (typeof value === 'boolean') {
          env[key] = value.toString();
        } else if (typeof value === 'number') {
          env[key] = value.toString();
        } else {
          env[key] = value;
        }
      }
    });

    return env;
  }

  /**
   * 检查节点环境变量一致性
   */
  checkConsistency(): { consistent: boolean; issues: string[] } {
    const issues: string[] = [];

    // 检查密钥长度一致性
    if (this.config.ENCRYPTION_KEY && this.config.ENCRYPTION_IV) {
      const keyBytes = Buffer.from(this.config.ENCRYPTION_KEY, 'hex').length;
      const ivBytes = Buffer.from(this.config.ENCRYPTION_IV, 'hex').length;

      if (keyBytes !== 32) {
        issues.push('Encryption key must be exactly 32 bytes (256 bits)');
      }

      if (ivBytes !== 16) {
        issues.push('Encryption IV must be exactly 16 bytes (128 bits)');
      }
    }

    // 检查JWT过期时间合理性
    if (this.config.JWT_REFRESH_EXPIRE_IN <= this.config.JWT_EXPIRE_IN) {
      issues.push('JWT refresh token expiry must be greater than access token expiry');
    }

    // 检查文件上传目录是否存在
    const uploadPath = path.resolve(this.config.UPLOAD_DEST);
    // 在实际应用中，这里可以检查路径是否存在

    return {
      consistent: issues.length === 0,
      issues
    };
  }
}

// 全局配置实例
const envConfig = new EnvironmentConfigurationManager();

export default envConfig;
export { EnvironmentConfigurationManager };

// 便捷访问器函数
export function getConfig(): EnvironmentConfig {
  return envConfig.getConfig();
}

export function isProduction(): boolean {
  return envConfig.isProduction();
}

export function isDevelopment(): boolean {
  return envConfig.isDevelopment();
}

export function isTest(): boolean {
  return envConfig.isTest();
}

export function getSafeConfig(): Partial<EnvironmentConfig> {
  return envConfig.getSafeConfig();
}

export function validateConfig(): { isValid: boolean; errors: string[] } {
  return envConfig.validateConfiguration();
}

export function getConfigSummary(): any {
  return envConfig.getConfigSummary();
}

// 导出常用的配置值
export const config = envConfig.getConfig();
export const {
  NODE_ENV,
  PORT,
  MONGODB_URI,
  JWT_SECRET_KEY,
  JWT_REFRESH_SECRET_KEY,
  REDIS_URL,
  UPLOAD_DEST,
  MAX_FILE_SIZE,
  CACHE_DEFAULT_TTL
} = config;
import { DatabaseConfig, getGlobalRedis } from '../config/database';

export interface CacheConfig {
  ttl: number; // Time to live in seconds
  keyPrefix?: string;
}

export class CacheService {
  private redis: any | null = null;
  private defaultTTL: number = 3600; // 1 hour default
  private keyPrefixes = {
    user: 'user:',
    session: 'session:',
    tool: 'tool:',
    file: 'file:',
    token: 'token:',
    config: 'config:',
    stats: 'stats:'
  };

  constructor() {
    this.initializeRedis();
  }

  /**
   * 初始化Redis连接
   */
  private async initializeRedis(): Promise<void> {
    try {
      this.redis = await DatabaseConfig.connectRedis();
      console.log('Cache service Redis initialized');
    } catch (error) {
      console.error('Cache service Redis initialization failed:', error);
    }
  }

  /**
   * 获取Redis客户端
   */
  private getRedis(): any {
    if (!this.redis) {
      this.redis = getGlobalRedis();
    }
    return this.redis;
  }

  /**
   * 设置缓存数据
   */
  async set(key: string, value: any, config?: CacheConfig): Promise<boolean> {
    try {
      const redis = this.getRedis();
      if (!redis) return false;

      const fullKey = this.buildKey(key);
      const ttl = config?.ttl || this.defaultTTL;

      // 序列化对象为JSON字符串
      const serializedValue = typeof value === 'string' ? value : JSON.stringify(value);

      await redis.setEx(fullKey, ttl, serializedValue);
      return true;
    } catch (error) {
      console.error('Cache set error:', error);
      return false;
    }
  }

  /**
   * 获取缓存数据
   */
  async get<T = any>(key: string): Promise<T | null> {
    try {
      const redis = this.getRedis();
      if (!redis) {
        await this.incrementStats('global', 'misses');
        return null;
      }

      const fullKey = this.buildKey(key);
      const value = await redis.get(fullKey);

      if (!value) {
        await this.incrementStats('global', 'misses');
        return null;
      }

      // 记录命中
      await this.incrementStats('global', 'hits');

      // 尝试解析JSON字符串
      try {
        return JSON.parse(value) as T;
      } catch {
        // 如果不是JSON格式，直接返回字符串
        return value as T;
      }
    } catch (error) {
      console.error('Cache get error:', error);
      await this.incrementStats('global', 'misses');
      return null;
    }
  }

  /**
   * 删除缓存数据
   */
  async delete(key: string): Promise<boolean> {
    try {
      const redis = this.getRedis();
      if (!redis) return false;

      const fullKey = this.buildKey(key);
      const result = await redis.del(fullKey);
      return result > 0;
    } catch (error) {
      console.error('Cache delete error:', error);
      return false;
    }
  }

  /**
   * 检查键是否存在
   */
  async exists(key: string): Promise<boolean> {
    try {
      const redis = this.getRedis();
      if (!redis) return false;

      const fullKey = this.buildKey(key);
      const result = await redis.exists(fullKey);
      return result === 1;
    } catch (error) {
      console.error('Cache exists error:', error);
      return false;
    }
  }

  /**
   * 设置过期时间
   */
  async expire(key: string, ttlSeconds: number): Promise<boolean> {
    try {
      const redis = this.getRedis();
      if (!redis) return false;

      const fullKey = this.buildKey(key);
      const result = await redis.expire(fullKey, ttlSeconds);
      return result === 1;
    } catch (error) {
      console.error('Cache expire error:', error);
      return false;
    }
  }

  /**
   * 批量删除键
   */
  async deletePattern(pattern: string): Promise<number> {
    try {
      const redis = this.getRedis();
      if (!redis) return 0;

      const keys = await redis.keys(this.buildKey(pattern));
      if (keys.length === 0) return 0;

      const result = await redis.del(keys);
      return result;
    } catch (error) {
      console.error('Cache deletePattern error:', error);
      return 0;
    }
  }

  /**
   * 构建缓存键
   */
  private buildKey(key: string): string {
    return key; // 已有前缀的键直接使用，否则直接返回
  }

  /**
   * 获取剩余过期时间
   */
  async getTTL(key: string): Promise<number> {
    try {
      const redis = this.getRedis();
      if (!redis) return -1;

      const fullKey = this.buildKey(key);
      return await redis.ttl(fullKey);
    } catch (error) {
      console.error('Cache getTTL error:', error);
      return -1;
    }
  }

  // 用户缓存操作
  async getUserSession(userId: string, sessionId: string): Promise<any> {
    return this.get(`${this.keyPrefixes.session}${userId}:${sessionId}`);
  }

  async setUserSession(userId: string, sessionId: string, sessionData: any, ttl: number = 3600): Promise<boolean> {
    return this.set(`${this.keyPrefixes.session}${userId}:${sessionId}`, sessionData, { ttl });
  }

  async deleteUserSession(userId: string, sessionId: string): Promise<boolean> {
    return this.delete(`${this.keyPrefixes.session}${userId}:${sessionId}`);
  }

  async clearUserSessions(userId: string): Promise<number> {
    return this.deletePattern(`${this.keyPrefixes.session}${userId}:*`);
  }

  // 用户数据缓存
  async getUserData(userId: string): Promise<any> {
    return this.get(`${this.keyPrefixes.user}${userId}`);
  }

  async setUserData(userId: string, userData: any, ttl: number = 1800): Promise<boolean> {
    return this.set(`${this.keyPrefixes.user}${userId}`, userData, { ttl });
  }

  async invalidateUserData(userId: string): Promise<boolean> {
    return this.delete(`${this.keyPrefixes.user}${userId}`);
  }

  // 工具缓存操作
  async getToolConfig(toolId: string): Promise<any> {
    return this.get(`${this.keyPrefixes.tool}config:${toolId}`);
  }

  async setToolConfig(toolId: string, config: any, ttl: number = 7200): Promise<boolean> {
    return this.set(`${this.keyPrefixes.tool}config:${toolId}`, config, { ttl });
  }

  async getToolStats(toolId: string): Promise<any> {
    return this.get(`${this.keyPrefixes.tool}stats:${toolId}`);
  }

  async setToolStats(toolId: string, stats: any, ttl: number = 3600): Promise<boolean> {
    return this.set(`${this.keyPrefixes.tool}stats:${toolId}`, stats, { ttl });
  }

  // 文件缓存操作
  async getFileMetadata(fileId: string): Promise<any> {
    return this.get(`${this.keyPrefixes.file}metadata:${fileId}`);
  }

  async setFileMetadata(fileId: string, metadata: any, ttl: number = 3600): Promise<boolean> {
    return this.set(`${this.keyPrefixes.file}metadata:${fileId}`, metadata, { ttl });
  }

  async invalidateFileMetadata(fileId: string): Promise<boolean> {
    return this.delete(`${this.keyPrefixes.file}metadata:${fileId}`);
  }

  // Token缓存操作
  async getTokenData(token: string): Promise<any> {
    return this.get(`${this.keyPrefixes.token}${token}`);
  }

  async setTokenData(token: string, tokenData: any, ttl: number): Promise<boolean> {
    return this.set(`${this.keyPrefixes.token}${token}`, tokenData, { ttl });
  }

  async invalidateToken(token: string): Promise<boolean> {
    return this.delete(`${this.keyPrefixes.token}${token}`);
  }

  async getActiveTokens(userId: string): Promise<string[]> {
    try {
      const redis = this.getRedis();
      if (!redis) return [];

      const pattern = `${this.keyPrefixes.token}user:${userId}:*`;
      const keys = await redis.keys(pattern);
      return keys.map((key: string) => key.replace(this.keyPrefixes.token, ''));
    } catch (error) {
      console.error('Error getting active tokens:', error);
      return [];
    }
  }

  // 配置缓存操作
  async getAppConfig(key: string): Promise<any> {
    return this.get(`${this.keyPrefixes.config}${key}`);
  }

  async setAppConfig(key: string, value: any, ttl: number = 86400): Promise<boolean> {
    return this.set(`${this.keyPrefixes.config}${key}`, value, { ttl });
  }

  async getAllAppConfig(): Promise<Record<string, any>> {
    try {
      const redis = this.getRedis();
      if (!redis) return {};

      const pattern = `${this.keyPrefixes.config}*`;
      const keys = await redis.keys(pattern);

      if (keys.length === 0) return {};

      const values = await redis.mget(keys);

      const result: Record<string, any> = {};
      keys.forEach((key: string, index: number) => {
        const configKey = key.replace(this.keyPrefixes.config, '');
        try {
          result[configKey] = JSON.parse(values[index]);
        } catch {
          result[configKey] = values[index];
        }
      });

      return result;
    } catch (error) {
      console.error('Error getting all app config:', error);
      return {};
    }
  }

  async clearAppConfig(key?: string): Promise<number> {
    if (key) {
      return (await this.delete(`${this.keyPrefixes.config}${key}`)) ? 1 : 0;
    } else {
      return this.deletePattern(`${this.keyPrefixes.config}*`);
    }
  }

  // 统计数据缓存
  async getStats(key: string): Promise<any> {
    return this.get(`${this.keyPrefixes.stats}${key}`);
  }

  async setStats(key: string, stats: any, ttl: number = 1800): Promise<boolean> {
    return this.set(`${this.keyPrefixes.stats}${key}`, stats, { ttl });
  }

  async incrementStats(key: string, field: string, increment: number = 1): Promise<boolean> {
    try {
      const redis = this.getRedis();
      if (!redis) return false;

      const fullKey = this.buildKey(`${this.keyPrefixes.stats}${key}:${field}`);
      await redis.incrBy(fullKey, increment);
      return true;
    } catch (error) {
      console.error('Cache increment stats error:', error);
      return false;
    }
  }

  async getStatsCounter(key: string, field: string): Promise<number> {
    try {
      const redis = this.getRedis();
      if (!redis) return 0;

      const fullKey = this.buildKey(`${this.keyPrefixes.stats}${key}:${field}`);
      const value = await redis.get(fullKey);
      return parseInt(value) || 0;
    } catch (error) {
      console.error('Cache get stats counter error:', error);
      return 0;
    }
  }

  // 批量操作
  async setMultiple(data: Record<string, { value: any; ttl?: number }>): Promise<boolean> {
    try {
      const redis = this.getRedis();
      if (!redis) return false;

      const pipeline = redis.multi();

      for (const [key, { value, ttl }] of Object.entries(data)) {
        const fullKey = this.buildKey(key);
        const serializedValue = typeof value === 'string' ? value : JSON.stringify(value);
        if (ttl) {
          pipeline.setEx(fullKey, ttl, serializedValue);
        } else {
          pipeline.set(fullKey, serializedValue);
        }
      }

      await pipeline.exec();
      return true;
    } catch (error) {
      console.error('Cache set multiple error:', error);
      return false;
    }
  }

  async getMultiple<T = any>(keys: string[]): Promise<Record<string, T | null>> {
    try {
      const redis = this.getRedis();
      if (!redis) return {};

      const fullKeys = keys.map(key => this.buildKey(key));
      const values = await redis.mget(fullKeys);

      const result: Record<string, T | null> = {};
      keys.forEach((key, index) => {
        const value = values[index];
        if (value === null || value === undefined) {
          result[key] = null;
        } else {
          try {
            result[key] = JSON.parse(value) as T;
          } catch {
            result[key] = value as T;
          }
        }
      });

      return result;
    } catch (error) {
      console.error('Cache get multiple error:', error);
      return {};
    }
  }

  // 清理操作
  async clearAll(): Promise<number> {
    try {
      const redis = this.getRedis();
      if (!redis) return 0;

      const result = await redis.flushall();
      return result === 'OK' ? 1 : 0;
    } catch (error) {
      console.error('Cache clear all error:', error);
      return 0;
    }
  }

  async clearByPrefix(...prefixes: string[]): Promise<number> {
    let totalDeleted = 0;
    for (const prefix of prefixes) {
      totalDeleted += await this.deletePattern(prefix);
    }
    return totalDeleted;
  }

  // 性能监控
  async getCacheInfo(): Promise<any> {
    try {
      const redis = this.getRedis();
      if (!redis) return { available: false };

      const info = await redis.info('ALL');
      const stats = await redis.dbsize();

      return {
        available: true,
        dbSize: stats,
        info: info
      };
    } catch (error) {
      console.error('Cache get info error:', error);
      return { available: false, error: error instanceof Error ? error.message : 'unknown error' };
    }
  }

  // 健康检查
  async ping(): Promise<boolean> {
    try {
      const redis = this.getRedis();
      if (!redis) return false;

      const result = await redis.ping();
      return result === 'PONG';
    } catch (error) {
      console.error('Cache ping error:', error);
      return false;
    }
  }
}

// 全局缓存服务实例
export const cacheService = new CacheService();
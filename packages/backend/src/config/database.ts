import mongoose from 'mongoose';
import { createClient as createRedisClient } from 'redis';

export class DatabaseConfig {
  private static mongoConnected: boolean = false;
  private static redisConnected: boolean = false;

  /**
   * 连接到MongoDB数据库
   */
  static async connectMongoDB(): Promise<void> {
    try {
      const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/kodewebui';

      await mongoose.connect(mongoUri, {
        // 优化的连接池设置
        maxPoolSize: 20, // 增加最大连接数
        minPoolSize: 5,  // 增加最小连接数
        maxIdleTimeMS: 60000, // 增加空闲连接生存时间
        serverSelectionTimeoutMS: 3000, // 减少选择超时时间
        socketTimeoutMS: 45000,
        heartbeatFrequencyMS: 10000, // 心跳频率
        // 性能优化的设置
        bufferCommands: false,
        readPreference: 'secondaryPreferred' as const,
      });

      this.mongoConnected = true;
      console.log('MongoDB connected successfully');
    } catch (error) {
      console.error('MongoDB connection error:', error);
      throw error;
    }
  }

  /**
   * 断开MongoDB连接
   */
  static async disconnectMongoDB(): Promise<void> {
    try {
      await mongoose.disconnect();
      this.mongoConnected = false;
      console.log('MongoDB disconnected successfully');
    } catch (error) {
      console.error('MongoDB disconnection error:', error);
      throw error;
    }
  }

  /**
   * 连接到Redis缓存
   */
  static async connectRedis(): Promise<any> {
    try {
      const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

      const redis = createRedisClient({
        url: redisUrl
      });

      redis.on('connect', () => {
        console.log('Redis connected successfully');
        this.redisConnected = true;
      });

      redis.on('error', (error: any) => {
        console.error('Redis connection error:', error.message);
      });

      redis.on('ready', () => {
        console.log('Redis client ready');
      });

      return redis;
    } catch (error) {
      console.error('Error creating Redis client:', error);
      throw error;
    }
  }

  /**
   * 断开Redis连接
   */
  static async disconnectRedis(redis: any): Promise<void> {
    try {
      await redis.quit();
      this.redisConnected = false;
      console.log('Redis disconnected successfully');
    } catch (error) {
      console.error('Redis disconnection error:', error);
      throw error;
    }
  }

  /**
   * 获取数据库连接状态
   */
  static getConnectionStatus(): { mongoDB: boolean; redis: boolean } {
    return {
      mongoDB: this.mongoConnected,
      redis: this.redisConnected,
    };
  }

  /**
   * 获取MongoDB连接对象 (用于监控服务)
   */
  static getConnection(): any {
    try {
      return mongoose.connection;
    } catch (error) {
      console.error('Error getting MongoDB connection:', error);
      return null;
    }
  }

  /**
   * 健康检查
   */
  static async healthCheck(): Promise<{
    mongoDB: boolean;
    redis: boolean;
    timestamp: Date;
  }> {
    const status = this.getConnectionStatus();
    const timestamp = new Date();

    // 检查MongoDB健康状态
    try {
      const mongoState = mongoose.connection.readyState;
      status.mongoDB = mongoState === 1; // 1 = connected
    } catch (error) {
      console.error('MongoDB health check failed:', error);
      status.mongoDB = false;
    }

    return { ...status, timestamp };
  }
}

// 全局Redis实例（可选，在app级别管理）
let globalRedis: any = null;

// 获取全局Redis实例
export function getGlobalRedis(): any {
  return globalRedis;
}

// 设置全局Redis实例
export function setGlobalRedis(redis: any): void {
  globalRedis = redis;
}

// 清理全局Redis实例
export async function closeGlobalRedis(): Promise<void> {
  if (globalRedis) {
    const redis = globalRedis;
    globalRedis = null;
    await redis.quit();
  }
}
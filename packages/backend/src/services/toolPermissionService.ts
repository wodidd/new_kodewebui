import { CacheService } from './cacheService';
import mongoose from 'mongoose';

/**
 * 权限类型枚举
 */
export enum PermissionType {
  EXECUTE = 'execute',
  CONFIGURE = 'configure',
  DELETE = 'delete',
  VIEW = 'view',
  MODIFY = 'modify'
}

/**
 * 权限策略枚举
 */
export enum PermissionStrategy {
  ALLOW_ALL = 'allow_all',
  DENY_ALL = 'deny_all',
  ROLE_BASED = 'role_based',
  USER_SPECIFIC = 'user_specific',
  ATTRIBUTE_BASED = 'attribute_based'
}

/**
 * 权限规则
 */
interface PermissionRule {
  userId?: string;
  roleId?: string;
  toolId: string;
  permission: PermissionType;
  strategy: PermissionStrategy;
  conditions?: Record<string, any>;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * 工具权限配置
 */
interface ToolPermissionConfig {
  toolId: string;
  defaultStrategy: PermissionStrategy;
  allowedRoles: string[];
  allowedUsers: string[];
  blockedUsers: string[];
  rateLimit?: {
    requests: number;
    period: number;
  };
  timeRestrictions?: {
    allowedDays: number[];
    allowedHours: { start: number; end: number };
  };
  attributeRestrictions?: Record<string, any>;
}

/**
 * 权限检查上下文
 */
interface PermissionContext {
  userId: string;
  userRoles: string[];
  userAttributes: Record<string, any>;
  toolId: string;
  permissionType: PermissionType;
  toolAttributes?: Record<string, any>;
  timestamp: Date;
}

/**
 * 权限检查结果
 */
interface PermissionCheckResult {
  allowed: boolean;
  reason?: string;
  strategy: PermissionStrategy;
  restrictions?: any;
}

/**
 * 工具权限服务类
 * 管理工具的权限验证和访问控制
 */
export class ToolPermissionService {
  private cache: CacheService;
  private permissionCacheTTL: number = 300; // 5分钟缓存

  constructor() {
    this.cache = new CacheService();
  }

  /**
   * 检查用户对工具的权限
   */
  async checkToolPermission(
    userId: string,
    toolId: string,
    permission: PermissionType = PermissionType.EXECUTE,
    context?: Partial<PermissionContext>
  ): Promise<PermissionCheckResult> {
    try {
      // 获取用户角色和属性
      const userInfo = await this.getUserInfo(userId);
      const toolConfig = await this.getToolPermissionConfig(toolId);

      // 构建权限检查上下文
      const checkContext: PermissionContext = {
        userId,
        userRoles: userInfo.roles,
        userAttributes: userInfo.attributes,
        toolId,
        permissionType: permission,
        timestamp: new Date(),
        ...context
      };

      // 缓存键
      const cacheKey = `perm:${userId}:${toolId}:${permission}`;

      // 检查缓存
      const cachedResult = await this.cache.get<PermissionCheckResult>(cacheKey);
      if (cachedResult) {
        return cachedResult;
      }

      // 执行权限检查
      const result = await this.evaluatePermissions(checkContext, toolConfig);

      // 缓存结果
      await this.cache.set(cacheKey, result, { ttl: this.permissionCacheTTL });

      return result;
    } catch (error) {
      console.error('权限检查失败:', error);
      return {
        allowed: false,
        reason: '权限检查失败',
        strategy: PermissionStrategy.DENY_ALL
      };
    }
  }

  /**
   * 批量检查权限
   */
  async checkMultiplePermissions(
    userId: string,
    toolPermissions: Array<{ toolId: string; permission: PermissionType }>
  ): Promise<Record<string, PermissionCheckResult>> {
    const results: Record<string, PermissionCheckResult> = {};

    // 并行检查权限
    const checks = toolPermissions.map(async ({ toolId, permission }) => {
      const result = await this.checkToolPermission(userId, toolId, permission);
      results[`${toolId}:${permission}`] = result;
    });

    await Promise.all(checks);
    return results;
  }

  /**
   * 获取用户有权限的所有工具
   */
  async getAllowedTools(
    userId: string,
    permission: PermissionType = PermissionType.EXECUTE
  ): Promise<string[]> {
    try {
      const userInfo = await this.getUserInfo(userId);
      const toolConfigs = await this.getAllToolPermissionConfigs();

      const allowedTools: string[] = [];

      for (const config of toolConfigs) {
        const checkContext: PermissionContext = {
          userId,
          userRoles: userInfo.roles,
          userAttributes: userInfo.attributes,
          toolId: config.toolId,
          permissionType: permission,
          timestamp: new Date()
        };

        const result = await this.evaluatePermissions(checkContext, config);
        if (result.allowed) {
          allowedTools.push(config.toolId);
        }
      }

      return allowedTools;
    } catch (error) {
      console.error('获取允许工具列表失败:', error);
      return [];
    }
  }

  /**
   * 授予工具权限
   */
  async grantToolPermission(
    userId: string,
    toolId: string,
    permission: PermissionType,
    options?: {
      expiresAt?: Date;
      conditions?: Record<string, any>;
      grantedBy?: string;
    }
  ): Promise<boolean> {
    try {
      // 创建权限规则
      const rule: PermissionRule = {
        userId,
        toolId,
        permission,
        strategy: PermissionStrategy.USER_SPECIFIC,
        conditions: options?.conditions,
        expiresAt: options?.expiresAt,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // 保存到数据库（TODO: 实现数据库操作）
      await this.savePermissionRule(rule);

      // 清除相关缓存
      await this.clearPermissionCache(userId, toolId);

      return true;
    } catch (error) {
      console.error('授予权限失败:', error);
      return false;
    }
  }

  /**
   * 撤销工具权限
   */
  async revokeToolPermission(
    userId: string,
    toolId: string,
    permission: PermissionType
  ): Promise<boolean> {
    try {
      // 删除权限规则（TODO: 实现数据库操作）
      await this.deletePermissionRule(userId, toolId, permission);

      // 清除相关缓存
      await this.clearPermissionCache(userId, toolId);

      return true;
    } catch (error) {
      console.error('撤销权限失败:', error);
      return false;
    }
  }

  /**
   * 更新工具权限配置
   */
  async updateToolPermissionConfig(
    toolId: string,
    config: Partial<ToolPermissionConfig>
  ): Promise<boolean> {
    try {
      // 更新工具权限配置（TODO: 实现数据库操作）
      await this.saveToolPermissionConfig(toolId, config);

      // 清除所有相关缓存
      await this.clearAllToolPermissionCache(toolId);

      return true;
    } catch (error) {
      console.error('更新权限配置失败:', error);
      return false;
    }
  }

  /**
   * 检查速率限制
   */
  async checkRateLimit(
    userId: string,
    toolId: string,
    permission: PermissionType
  ): Promise<{ allowed: boolean; remainingRequests: number; resetTime: number }> {
    try {
      const toolConfig = await this.getToolPermissionConfig(toolId);
      const rateLimit = toolConfig.rateLimit;

      if (!rateLimit) {
        return { allowed: true, remainingRequests: -1, resetTime: 0 };
      }

      const cacheKey = `ratelimit:${userId}:${toolId}:${permission}`;
      const now = Date.now();
      const windowStart = Math.floor(now / 1000) * 1000; // 秒级精度
      const windowKey = `${cacheKey}:${windowStart}`;

      // 获取当前请求次数
      const currentCount = await this.cache.get<number>(windowKey) || 0;

      if (currentCount >= rateLimit.requests) {
        const resetTime = windowStart + rateLimit.period * 1000;
        return {
          allowed: false,
          remainingRequests: 0,
          resetTime
        };
      }

      // 增加计数
      await this.cache.set(windowKey, currentCount + 1, {
        ttl: rateLimit.period
      });

      return {
        allowed: true,
        remainingRequests: rateLimit.requests - currentCount - 1,
        resetTime: windowStart + rateLimit.period * 1000
      };
    } catch (error) {
      console.error('速率限制检查失败:', error);
      return { allowed: true, remainingRequests: -1, resetTime: 0 };
    }
  }

  /**
   * 获取权限审计日志
   */
  async getPermissionAuditLog(
    userId?: string,
    toolId?: string,
    options?: {
      limit?: number;
      offset?: number;
      startDate?: Date;
      endDate?: Date;
    }
  ): Promise<any[]> {
    try {
      // TODO: 实现权限审计日志查询
      return [];
    } catch (error) {
      console.error('获取权限审计日志失败:', error);
      return [];
    }
  }

  /**
   * 执行权限评估
   */
  private async evaluatePermissions(
    context: PermissionContext,
    toolConfig: ToolPermissionConfig
  ): Promise<PermissionCheckResult> {
    // 检查过期权限
    if (await this.hasExpiredPermission(context)) {
      return {
        allowed: false,
        reason: '权限已过期',
        strategy: PermissionStrategy.DENY_ALL
      };
    }

    // 检查时间限制
    if (await this.isTimeRestricted(context, toolConfig)) {
      return {
        allowed: false,
        reason: '超出允许时间范围',
        strategy: PermissionStrategy.DENY_ALL
      };
    }

    // 根据默认策略评估
    switch (toolConfig.defaultStrategy) {
      case PermissionStrategy.ALLOW_ALL:
        return this.evaluateAllowAll(context, toolConfig);

      case PermissionStrategy.DENY_ALL:
        return this.evaluateDenyAll(context, toolConfig);

      case PermissionStrategy.ROLE_BASED:
        return this.evaluateRoleBased(context, toolConfig);

      case PermissionStrategy.USER_SPECIFIC:
        return this.evaluateUserSpecific(context, toolConfig);

      case PermissionStrategy.ATTRIBUTE_BASED:
        return this.evaluateAttributeBased(context, toolConfig);

      default:
        return {
          allowed: false,
          reason: '未知权限策略',
          strategy: PermissionStrategy.DENY_ALL
        };
    }
  }

  /**
   * 评估允许所有策略
   */
  private evaluateAllowAll(
    context: PermissionContext,
    toolConfig: ToolPermissionConfig
  ): PermissionCheckResult {
    // 检查是否在黑名单中
    if (toolConfig.blockedUsers.includes(context.userId)) {
      return {
        allowed: false,
        reason: '用户已被阻止',
        strategy: PermissionStrategy.ALLOW_ALL
      };
    }

    return {
      allowed: true,
      strategy: PermissionStrategy.ALLOW_ALL
    };
  }

  /**
   * 评估拒绝所有策略
   */
  private evaluateDenyAll(
    context: PermissionContext,
    toolConfig: ToolPermissionConfig
  ): PermissionCheckResult {
    return {
      allowed: false,
      reason: '权限被拒绝',
      strategy: PermissionStrategy.DENY_ALL
    };
  }

  /**
   * 评估基于角色的策略
   */
  private evaluateRoleBased(
    context: PermissionContext,
    toolConfig: ToolPermissionConfig
  ): PermissionCheckResult {
    // 检查用户角色是否在允许列表中
    const hasAllowedRole = context.userRoles.some(role =>
      toolConfig.allowedRoles.includes(role)
    );

    if (hasAllowedRole) {
      return {
        allowed: true,
        strategy: PermissionStrategy.ROLE_BASED
      };
    }

    // 检查是否在允许用户列表中
    if (toolConfig.allowedUsers.includes(context.userId)) {
      return {
        allowed: true,
        strategy: PermissionStrategy.ROLE_BASED
      };
    }

    return {
      allowed: false,
      reason: '用户角色或身份不受允许',
      strategy: PermissionStrategy.ROLE_BASED
    };
  }

  /**
   * 评估用户特定策略
   */
  private evaluateUserSpecific(
    context: PermissionContext,
    toolConfig: ToolPermissionConfig
  ): PermissionCheckResult {
    if (toolConfig.allowedUsers.includes(context.userId)) {
      return {
        allowed: true,
        strategy: PermissionStrategy.USER_SPECIFIC
      };
    }

    return {
      allowed: false,
      reason: '用户特定权限不允许',
      strategy: PermissionStrategy.USER_SPECIFIC
    };
  }

  /**
   * 评估基于属性的策略
   */
  private evaluateAttributeBased(
    context: PermissionContext,
    toolConfig: ToolPermissionConfig
  ): PermissionCheckResult {
    if (!toolConfig.attributeRestrictions) {
      return {
        allowed: true,
        strategy: PermissionStrategy.ATTRIBUTE_BASED
      };
    }

    // 检查属性限制
    for (const [key, expectedValue] of Object.entries(toolConfig.attributeRestrictions)) {
      const userValue = context.userAttributes[key];
      if (userValue !== expectedValue) {
        return {
          allowed: false,
          reason: `属性 ${key} 不匹配`,
          strategy: PermissionStrategy.ATTRIBUTE_BASED
        };
      }
    }

    return {
      allowed: true,
      strategy: PermissionStrategy.ATTRIBUTE_BASED
    };
  }

  /**
   * 检查是否在时间限制内
   */
  private async isTimeRestricted(
    context: PermissionContext,
    toolConfig: ToolPermissionConfig
  ): Promise<boolean> {
    const timeRestrictions = toolConfig.timeRestrictions;
    if (!timeRestrictions) return false;

    const now = context.timestamp;
    const dayOfWeek = now.getDay(); // 0-6, 0=Sunday
    const hour = now.getHours();

    // 检查是否是允许的日期
    if (!timeRestrictions.allowedDays.includes(dayOfWeek)) {
      return true;
    }

    // 检查是否在允许的小时范围内
    if (hour < timeRestrictions.allowedHours.start ||
        hour >= timeRestrictions.allowedHours.end) {
      return true;
    }

    return false;
  }

  /**
   * 检查权限是否过期
   */
  private async hasExpiredPermission(context: PermissionContext): Promise<boolean> {
    // TODO: 实现权限过期检查
    return false;
  }

  /**
   * 获取用户信息
   */
  private async getUserInfo(userId: string): Promise<{ roles: string[]; attributes: Record<string, any> }> {
    // TODO: 实现用户信息获取（角色、属性等）
    return {
      roles: ['user'], // 默认角色
      attributes: {}
    };
  }

  /**
   * 获取工具权限配置
   */
  private async getToolPermissionConfig(toolId: string): Promise<ToolPermissionConfig> {
    // TODO: 实现从数据库获取工具权限配置
    return {
      toolId,
      defaultStrategy: PermissionStrategy.ROLE_BASED,
      allowedRoles: ['admin', 'user'],
      allowedUsers: [],
      blockedUsers: []
    };
  }

  /**
   * 获取所有工具权限配置
   */
  private async getAllToolPermissionConfigs(): Promise<ToolPermissionConfig[]> {
    // TODO: 实现获取所有工具权限配置
    return [];
  }

  /**
   * 保存权限规则
   */
  private async savePermissionRule(rule: PermissionRule): Promise<void> {
    // TODO: 实现权限规则保存到数据库
  }

  /**
   * 删除权限规则
   */
  private async deletePermissionRule(userId: string, toolId: string, permission: PermissionType): Promise<void> {
    // TODO: 实现权限规则删除
  }

  /**
   * 保存工具权限配置
   */
  private async saveToolPermissionConfig(toolId: string, config: Partial<ToolPermissionConfig>): Promise<void> {
    // TODO: 实现工具权限配置保存
  }

  /**
   * 清除权限缓存
   */
  private async clearPermissionCache(userId: string, toolId: string): Promise<void> {
    const patterns = [
      `perm:${userId}:${toolId}:*`,
      `ratelimit:${userId}:${toolId}:*`
    ];

    for (const pattern of patterns) {
      await this.cache.delete(pattern);
    }
  }

  /**
   * 清除所有工具权限缓存
   */
  private async clearAllToolPermissionCache(toolId: string): Promise<void> {
    await this.cache.delete(`perm:*:${toolId}:*`);
  }
}

// 导出单例实例
export const toolPermissionService = new ToolPermissionService();
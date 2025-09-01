// MCP工具相关类型定义 - 兼容Model Context Protocol v1.0

export interface MCPTool {
  /**
   * 工具唯一标识符
   */
  id: string;

  /**
   * 工具名称
   */
  name: string;

  /**
   * 工具描述
   */
  description: string;

  /**
   * 工具分类
   */
  category: MCPToolCategory;

  /**
   * 工具版本信息
   */
  version: string;

  /**
   * 工具输入参数Schema
   */
  inputSchema: MCPToolSchema;

  /**
   * 工具输出Schema
   */
  outputSchema?: MCPToolSchema;

  /**
   * 工具标签
   */
  tags?: string[];

  /**
   * 权限要求
   */
  permissions?: string[];

  /**
   * 速率限制
   */
  rateLimit?: {
    requests: number;
    period: number; // 秒
  };

  /**
   * 超时设置（毫秒）
   */
  timeout?: number;

  /**
   * 工具状态
   */
  status: MCPToolStatus;
}

export interface MCPToolSchema {
  /**
   * 参数类型
   */
  type: 'object';

  /**
   * 参数属性定义
   */
  properties: Record<string, MCPPropertySchema>;

  /**
   * 必需参数列表
   */
  required?: string[];
}

export interface MCPPropertySchema {
  /**
   * 参数类型
   */
  type: string;

  /**
   * 参数描述
   */
  description?: string;

  /**
   * 枚举值（可选）
   */
  enum?: any[];

  /**
   * 默认值
   */
  default?: any;
}

export enum MCPToolCategory {
  SYSTEM = 'system',
  FILE_SYSTEM = 'file_system',
  GIT = 'git',
  TERMINAL = 'terminal',
  DEVELOPMENT = 'development',
  AI_ASSISTANT = 'ai_assistant',
  SEARCH = 'search',
  UTILITY = 'utility',
  OTHER = 'other'
}

export enum MCPToolStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  MAINTENANCE = 'maintenance',
  DEPRECATED = 'deprecated'
}

export interface MCPServerConfig {
  /**
   * 服务器名称
   */
  name: string;

  /**
   * 服务器版本
   */
  version: string;

  /**
   * 服务器能力描述
   */
  capabilities: string[];

  /**
   * 支持的工具列表
   */
  tools: MCPTool[];

  /**
   * 服务器配置
   */
  config: Record<string, any>;

  /**
   * 元数据
   */
  metadata: {
    author?: string;
    repository?: string;
    documentation?: string;
    license?: string;
  };
}

export interface MCPDiscoveryResult {
  /**
   * 发现的服务器列表
   */
  servers: MCPServerConfig[];

  /**
   * 发现时间戳
   */
  discoveredAt: Date;

  /**
   * 发现来源
   */
  source: 'local' | 'registry' | 'network';

  /**
   * 发现状态
   */
  status: 'success' | 'partial' | 'error';

  /**
   * 错误信息（如果有）
   */
  errors?: string[];
}

export interface MCPRegistrationRequest {
  /**
   * 服务器配置
   */
  server: MCPServerConfig;

  /**
   * 注册选项
   */
  options?: {
    /**
     * 是否自动启动
     */
    autoStart?: boolean;

    /**
     * 注册范围
     */
    scope?: 'global' | 'user' | 'session';

    /**
     * 标签
     */
    tags?: string[];
  };
}

export interface MCPRegistrationResponse {
  /**
   * 注册是否成功
   */
  success: boolean;

  /**
   * 注册的服务器ID
   */
  serverId?: string;

  /**
   * 注册的工具数量
   */
  toolsCount: number;

  /**
   * 消息
   */
  message: string;

  /**
   * 注册时间戳
   */
  registeredAt: Date;

  /**
   * 错误详情（如果失败）
   */
  error?: string;
}

export interface MCPToolExecutionRequest {
  /**
   * 工具ID
   */
  toolId: string;

  /**
   * 工具参数
   */
  parameters: Record<string, any>;

  /**
   * 执行选项
   */
  options?: {
    /**
     * 超时设置
     */
    timeout?: number;

    /**
     * 是否异步执行
     */
    async?: boolean;

    /**
     * 执行上下文
     */
    context?: Record<string, any>;
  };
}

export interface MCPToolExecutionResponse {
  /**
   * 执行是否成功
   */
  success: boolean;

  /**
   * 执行结果
   */
  result?: any;

  /**
   * 错误信息
   */
  error?: string;

  /**
   * 执行时间（毫秒）
   */
  executionTime: number;

  /**
   * 执行ID（用于跟踪）
   */
  executionId: string;

  /**
   * 工具是否仍然运行（异步模式）
   */
  running?: boolean;
}

export interface MCPToolDirectory {
  /**
   * 工具组分类
   */
  categories: Record<MCPToolCategory, MCPTool[]>;

  /**
   * 活跃工具总数
   */
  totalActive: number;

  /**
   * 最后更新时间
   */
  lastUpdated: Date;

  /**
   * 目录版本
   */
  version: string;
}

/**
 * 工具发现服务接口
 */
export interface MCPDiscoveryService {
  /**
   * 发现可用的MCP服务器
   */
  discoverServers(): Promise<MCPDiscoveryResult>;

  /**
   * 获取工具目录
   */
  getToolDirectory(): Promise<MCPToolDirectory>;

  /**
   * 检查服务器健康状态
   */
  healthCheck(serverConfig: MCPServerConfig): Promise<boolean>;
}

/**
 * 工具注册服务接口
 */
export interface MCPRegistrationService {
  /**
   * 注册MCP服务器
   */
  registerServer(request: MCPRegistrationRequest): Promise<MCPRegistrationResponse>;

  /**
   * 取消注册服务器
   */
  unregisterServer(serverId: string): Promise<boolean>;

  /**
   * 更新服务器配置
   */
  updateServerConfig(serverId: string, config: Partial<MCPServerConfig>): Promise<boolean>;

  /**
   * 获取注册的服务器列表
   */
  listRegisteredServers(): Promise<MCPServerConfig[]>;
}

/**
 * 工具执行服务接口
 */
export interface MCPToolExecutionService {
  /**
   * 执行工具
   */
  executeTool(request: MCPToolExecutionRequest): Promise<MCPToolExecutionResponse>;

  /**
   * 获取工具执行历史
   */
  getExecutionHistory(toolId: string, options?: { limit?: number }): Promise<MCPToolExecutionResponse[]>;

  /**
   * 取消正在执行的工具
   */
  cancelExecution(executionId: string): Promise<boolean>;
}

/**
 * 工具权限服务接口
 */
export interface MCPPermissionService {
  /**
   * 检查用户是否具有工具的执行权限
   */
  checkToolPermission(userId: string, toolId: string): Promise<boolean>;

  /**
   * 授予用户工具权限
   */
  grantToolPermission(userId: string, toolId: string): Promise<boolean>;

  /**
   * 撤销用户工具权限
   */
  revokeToolPermission(userId: string, toolId: string): Promise<boolean>;

  /**
   * 获取用户可用的工具列表
   */
  getUserAvailableTools(userId: string): Promise<MCPTool[]>;
}
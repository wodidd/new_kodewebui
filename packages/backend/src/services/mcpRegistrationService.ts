// 修复后的MCP注册服务 - 简化版本
import { v4 as uuidv4 } from 'uuid';
import { ToolModel, ToolCategory, ToolStatus, Tool } from '../models/tool.model';

// 简化版本，使用基本接口定义而不是shared模块
export interface MCPServerConfig {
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

export interface MCPTool {
  id: string;
  name: string;
  description: string;
  category: string;
  inputSchema: {
    type: string;
    properties: Record<string, any>;
    required?: string[];
  };
  tags?: string[];
  permissions?: string[];
  rateLimit?: {
    requests: number;
    period: number;
  };
  timeout?: number;
  status: string;
}

export interface MCPRegistrationRequest {
  server: MCPServerConfig;
  options?: {
    autoStart?: boolean;
    scope?: 'global' | 'user' | 'session';
    tags?: string[];
  };
}

export interface MCPRegistrationResponse {
  success: boolean;
  serverId?: string;
  toolsCount: number;
  message: string;
  registeredAt: Date;
  error?: string;
}

export interface MCPDiscoveryResult {
  servers: MCPServerConfig[];
  discoveredAt: Date;
  source: 'local' | 'registry' | 'network';
  status: 'success' | 'partial' | 'error';
  errors?: string[];
}

export interface MCPToolDirectory {
  categories: Record<string, MCPTool[]>;
  totalActive: number;
  lastUpdated: Date;
  version: string;
}

export interface MCPRegistrationService {
  registerServer(request: MCPRegistrationRequest): Promise<MCPRegistrationResponse>;
  unregisterServer(serverId: string): Promise<boolean>;
  updateServerConfig(serverId: string, config: Partial<MCPServerConfig>): Promise<boolean>;
  listRegisteredServers(): Promise<MCPServerConfig[]>;
}

export interface MCPDiscoveryService {
  discoverServers(): Promise<MCPDiscoveryResult>;
  getToolDirectory(): Promise<MCPToolDirectory>;
  healthCheck(serverConfig: MCPServerConfig): Promise<boolean>;
}

/**
 * MCP服务器注册服务
 * 负责MCP服务器的注册、发现和管理
 */
export class MCPRegistrationServiceImpl implements MCPRegistrationService {
  private registeredServers = new Map<string, MCPServerConfig>();

  /**
   * 注册MCP服务器
   */
  async registerServer(request: MCPRegistrationRequest): Promise<MCPRegistrationResponse> {
    try {
      const { server, options = {} } = request;

      // 生成服务器ID
      const serverId = uuidv4();

      // 验证服务器配置
      const validationResult = this.validateServerConfig(server);
      if (!validationResult.valid) {
        return {
          success: false,
          toolsCount: 0,
          message: `服务器配置无效: ${validationResult.errors.join(', ')}`,
          registeredAt: new Date(),
          error: validationResult.errors.join(', ')
        };
      }

      // 保存到内存中的注册服务器列表
      this.registeredServers.set(serverId, { ...server });

      // 将服务器工具注册到数据库
      const registeredToolsCount = await this.registerServerTools(server, serverId);

      return {
        success: true,
        serverId,
        toolsCount: registeredToolsCount,
        message: `成功注册服务器 "${server.name}"，注册了 ${registeredToolsCount} 个工具`,
        registeredAt: new Date()
      };
    } catch (error) {
      console.error('注册MCP服务器失败:', error);
      return {
        success: false,
        toolsCount: 0,
        message: '注册服务器时发生错误',
        registeredAt: new Date(),
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 取消注册服务器
   */
  async unregisterServer(serverId: string): Promise<boolean> {
    try {
      // 从内存中移除
      const server = this.registeredServers.get(serverId);
      if (!server) {
        return false;
      }

      this.registeredServers.delete(serverId);

      // 从数据库中移除相关的工具
      const toolsToDelete = await Tool.find({ slug: { $regex: `^${serverId}_` } });
      for (const tool of toolsToDelete) {
        await Tool.deleteOne({ _id: tool._id });
      }

      console.log(`成功取消注册服务器: ${server.name} (${serverId})`);
      return true;
    } catch (error) {
      console.error('取消注册服务器失败:', error);
      return false;
    }
  }

  /**
   * 更新服务器配置
   */
  async updateServerConfig(serverId: string, config: Partial<MCPServerConfig>): Promise<boolean> {
    try {
      const existingServer = this.registeredServers.get(serverId);
      if (!existingServer) {
        return false;
      }

      const updatedServer = { ...existingServer, ...config };
      this.registeredServers.set(serverId, updatedServer);

      console.log(`成功更新服务器配置: ${updatedServer.name}`);
      return true;
    } catch (error) {
      console.error('更新服务器配置失败:', error);
      return false;
    }
  }

  /**
   * 获取注册的服务器列表
   */
  async listRegisteredServers(): Promise<MCPServerConfig[]> {
    return Array.from(this.registeredServers.values());
  }

  /**
   * 验证服务器配置
   */
  private validateServerConfig(server: MCPServerConfig): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!server.name || server.name.trim() === '') {
      errors.push('服务器名称不能为空');
    }

    if (!server.version || server.version.trim() === '') {
      errors.push('服务器版本不能为空');
    }

    if (!server.capabilities || !Array.isArray(server.capabilities)) {
      errors.push('服务器能力不能为空');
    }

    if (!server.tools || !Array.isArray(server.tools)) {
      errors.push('服务器工具不能为空');
    } else {
      for (const tool of server.tools) {
        if (!tool.name || !tool.description || !tool.inputSchema) {
          errors.push(`工具 "${tool.name}" 配置不完整`);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 将服务器工具注册到数据库
   */
  private async registerServerTools(server: MCPServerConfig, serverId: string): Promise<number> {
    let registeredCount = 0;

    for (const mcpTool of server.tools) {
      try {
        const dbTool = {
          name: mcpTool.name,
          description: mcpTool.description,
          slug: `${serverId}_${mcpTool.id}`,
          category: this.mapMCPToToolCategory(mcpTool.category),
          status: ToolStatus.ACTIVE,
          version: server.version,
          author: server.metadata.author,
          tags: mcpTool.tags || [],
          config: {
            serverId,
            capabilities: mcpTool.permissions || [],
            parameters: mcpTool.inputSchema.properties,
            rateLimit: mcpTool.rateLimit,
            timeout: mcpTool.timeout,
            requiredParams: mcpTool.inputSchema.required
          },
          metadata: {
            executionCount: 0,
            successRate: 0,
            createdAt: new Date(),
            updatedAt: new Date()
          }
        };

        await ToolModel.create(dbTool);
        registeredCount++;
      } catch (error) {
        console.error(`注册工具失败: ${mcpTool.name}`, error);
      }
    }

    return registeredCount;
  }

  /**
   * 将MCP分类映射到内部工具分类
   */
  private mapMCPToToolCategory(mcpCategory: string): ToolCategory {
    switch (mcpCategory) {
      case 'development':
      case 'file_system':
      case 'git':
      case 'terminal':
        return ToolCategory.DEVELOPMENT;
      case 'ai_assistant':
        return ToolCategory.AI_ASSISTANT;
      case 'system':
        return ToolCategory.SYSTEM;
      case 'search':
        return ToolCategory.SEARCH;
      case 'utility':
        return ToolCategory.UTILITY;
      default:
        return ToolCategory.OTHER;
    }
  }

  /**
   * 检查服务器是否存在
   */
  existsServer(serverId: string): boolean {
    return this.registeredServers.has(serverId);
  }

  /**
   * 获取注册的服务器
   */
  getServerById(serverId: string): MCPServerConfig | undefined {
    return this.registeredServers.get(serverId);
  }
}

/**
 * MCP工具发现服务
 * 负责发现和索引MCP工具
 */
export class MCPDiscoveryServiceImpl implements MCPDiscoveryService {
  private registrationService: MCPRegistrationServiceImpl;

  constructor(registrationService: MCPRegistrationServiceImpl) {
    this.registrationService = registrationService;
  }

  /**
   * 发现可用的MCP服务器
   */
  async discoverServers(): Promise<MCPDiscoveryResult> {
    try {
      const servers = await this.registrationService.listRegisteredServers();

      return {
        servers,
        discoveredAt: new Date(),
        source: 'registry',
        status: 'success'
      };
    } catch (error) {
      console.error('发现MCP服务器失败:', error);
      return {
        servers: [],
        discoveredAt: new Date(),
        source: 'registry',
        status: 'error',
        errors: [error instanceof Error ? error.message : '未知错误']
      };
    }
  }

  /**
   * 获取工具目录
   */
  async getToolDirectory(): Promise<MCPToolDirectory> {
    try {
      const servers = await this.registrationService.listRegisteredServers();
      const categories: Record<string, MCPTool[]> = {};

      let totalActive = 0;

      for (const server of servers) {
        for (const tool of server.tools) {
          if (tool.status === 'active') {
            const category = tool.category || 'other';
            if (!categories[category]) {
              categories[category] = [];
            }
            categories[category].push(tool);
            totalActive++;
          }
        }
      }

      return {
        categories,
        totalActive,
        lastUpdated: new Date(),
        version: '1.0.0'
      };
    } catch (error) {
      console.error('获取工具目录失败:', error);
      throw error;
    }
  }

  /**
   * 检查服务器健康状态
   */
  async healthCheck(serverConfig: MCPServerConfig): Promise<boolean> {
    try {
      return !!(serverConfig.name && serverConfig.version &&
               Array.isArray(serverConfig.tools) &&
               serverConfig.tools.length > 0);
    } catch (error) {
      console.error('服务器健康检查失败:', error);
      return false;
    }
  }
}
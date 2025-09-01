import { Request, Response } from 'express';
import { ToolModel } from '../models/tool.model';
import {
  MCPRegistrationServiceImpl,
  MCPDiscoveryServiceImpl,
  MCPRegistrationRequest
} from '../services/mcpRegistrationService';

/**
 * 对接已有的ToolModel和MCP服务
 */
let registrationService: MCPRegistrationServiceImpl;
let discoveryService: MCPDiscoveryServiceImpl;

/**
 * 初始化服务实例
 */
function initializeServices() {
  if (!registrationService) {
    registrationService = new MCPRegistrationServiceImpl();
    discoveryService = new MCPDiscoveryServiceImpl(registrationService);
  }
}

/**
 * 工具控制器类
 * 处理MCP工具的注册、发现和管理相关API
 */
export class ToolController {

  /**
   * 注册新的MCP服务器
   * POST /api/tools/register
   */
  static async registerServer(req: Request, res: Response): Promise<void> {
    try {
      initializeServices();

      const request: MCPRegistrationRequest = req.body;

      if (!request.server) {
        res.status(400).json({
          success: false,
          error: '服务器配置不能为空'
        });
        return;
      }

      const result = await registrationService.registerServer(request);

      if (result.success) {
        res.status(201).json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error('注册服务器时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '注册服务器时发生内部错误'
      });
    }
  }

  /**
   * 获取所有可用工具目录
   * GET /api/tools/list
   */
  static async getToolList(req: Request, res: Response): Promise<void> {
    try {
      initializeServices();

      const directory = await discoveryService.getToolDirectory();

      res.json({
        success: true,
        data: directory
      });
    } catch (error) {
      console.error('获取工具目录时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '获取工具目录时发生内部错误'
      });
    }
  }

  /**
   * 触发工具发现流程
   * POST /api/tools/discover
   */
  static async discoverTools(req: Request, res: Response): Promise<void> {
    try {
      initializeServices();

      const discoveryResult = await discoveryService.discoverServers();

      res.json({
        success: true,
        data: discoveryResult
      });
    } catch (error) {
      console.error('工具发现过程中发生错误:', error);
      res.status(500).json({
        success: false,
        error: '工具发现过程中发生内部错误'
      });
    }
  }

  /**
   * 配置具体工具参数
   * PUT /api/tools/:id/configure
   */
  static async configureTool(req: Request, res: Response): Promise<void> {
    try {
      const toolId = req.params.id;
      const config: any = req.body;

      if (!toolId) {
        res.status(400).json({
          success: false,
          error: '工具ID不能为空'
        });
        return;
      }

      // 使用现有的ToolModel更新工具配置
      const updatedTool = await ToolModel.updateById(toolId, {
        config: {
          ...config,
          updatedAt: new Date()
        }
      });

      if (updatedTool) {
        res.json({
          success: true,
          message: '工具配置更新成功',
          data: updatedTool
        });
      } else {
        res.status(404).json({
          success: false,
          error: '未找到指定的工具'
        });
      }
    } catch (error) {
      console.error('更新工具配置时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '更新工具配置时发生内部错误'
      });
    }
  }

  /**
   * 取消注册工具
   * DELETE /api/tools/:id
   */
  static async unregisterTool(req: Request, res: Response): Promise<void> {
    try {
      const toolId = req.params.id;

      if (!toolId) {
        res.status(400).json({
          success: false,
          error: '工具ID不能为空'
        });
        return;
      }

      const deleted = await ToolModel.deleteById(toolId);

      if (deleted) {
        res.json({
          success: true,
          message: '工具取消注册成功'
        });
      } else {
        res.status(404).json({
          success: false,
          error: '未找到指定的工具'
        });
      }
    } catch (error) {
      console.error('取消注册工具时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '取消注册工具时发生内部错误'
      });
    }
  }

  /**
   * 获取工具能力描述
   * GET /api/tools/capabilities
   */
  static async getToolCapabilities(req: Request, res: Response): Promise<void> {
    try {
      const { category, search } = req.query;

      let query: any = {};

      if (category) {
        query.category = category;
      }

      if (search) {
        query.name = { $regex: search, $options: 'i' };
      }

      const tools = await ToolModel.findByCategory(query.category || 'all', { limit: 100 });

      const capabilities = tools.map(tool => ({
        id: tool._id,
        name: tool.name,
        description: tool.description,
        category: tool.category,
        version: tool.version,
        config: {
          capabilities: tool.config.capabilities || [],
          rateLimit: tool.config.rateLimit,
          timeout: tool.config.timeout,
          parameters: Object.keys(tool.config.parameters || {})
        },
        stats: {
          executionCount: tool.metadata.executionCount,
          successRate: tool.metadata.successRate,
          lastExecutedAt: tool.metadata.lastExecutedAt
        }
      }));

      res.json({
        success: true,
        data: capabilities,
        total: capabilities.length
      });
    } catch (error) {
      console.error('获取工具能力描述时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '获取工具能力描述时发生内部错误'
      });
    }
  }

  /**
   * 获取单个工具详情
   * GET /api/tools/:id
   */
  static async getToolDetail(req: Request, res: Response): Promise<void> {
    try {
      const toolId = req.params.id;

      if (!toolId) {
        res.status(400).json({
          success: false,
          error: '工具ID不能为空'
        });
        return;
      }

      const tool = await ToolModel.findById(toolId);

      if (tool) {
        res.json({
          success: true,
          data: {
            id: tool._id,
            name: tool.name,
            description: tool.description,
            category: tool.category,
            version: tool.version,
            author: tool.author,
            icon: tool.icon,
            tags: tool.tags,
            config: tool.config,
            metadata: tool.metadata
          }
        });
      } else {
        res.status(404).json({
          success: false,
          error: '未找到指定的工具'
        });
      }
    } catch (error) {
      console.error('获取工具详情时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '获取工具详情时发生内部错误'
      });
    }
  }

  /**
   * 获取注册的MCP服务器列表
   * GET /api/tools/servers
   */
  static async getRegisteredServers(req: Request, res: Response): Promise<void> {
    try {
      initializeServices();

      const servers = await registrationService.listRegisteredServers();

      res.json({
        success: true,
        data: servers,
        total: servers.length
      });
    } catch (error) {
      console.error('获取注册服务器列表时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '获取注册服务器列表时发生内部错误'
      });
    }
  }

  /**
   * 更新MCP服务器配置
   * PUT /api/tools/servers/:serverId
   */
  static async updateServerConfig(req: Request, res: Response): Promise<void> {
    try {
      initializeServices();

      const serverId = req.params.serverId;
      const config = req.body;

      if (!serverId) {
        res.status(400).json({
          success: false,
          error: '服务器ID不能为空'
        });
        return;
      }

      const success = await registrationService.updateServerConfig(serverId, config);

      if (success) {
        res.json({
          success: true,
          message: '服务器配置更新成功'
        });
      } else {
        res.status(404).json({
          success: false,
          error: '未找到指定的服务器'
        });
      }
    } catch (error) {
      console.error('更新服务器配置时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '更新服务器配置时发生内部错误'
      });
    }
  }

  /**
   * 取消注册MCP服务器
   * DELETE /api/tools/servers/:serverId
   */
  static async unregisterServer(req: Request, res: Response): Promise<void> {
    try {
      initializeServices();

      const serverId = req.params.serverId;

      if (!serverId) {
        res.status(400).json({
          success: false,
          error: '服务器ID不能为空'
        });
        return;
      }

      const success = await registrationService.unregisterServer(serverId);

      if (success) {
        res.json({
          success: true,
          message: '服务器取消注册成功'
        });
      } else {
        res.status(404).json({
          success: false,
          error: '未找到指定的服务器'
        });
      }
    } catch (error) {
      console.error('取消注册服务器时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '取消注册服务器时发生内部错误'
      });
    }
  }

  /**
   * 执行工具
   * POST /api/tools/execute
   */
  static async executeTool(req: Request, res: Response): Promise<void> {
    try {
      const { toolId, parameters, sessionId } = req.body;

      if (!toolId) {
        res.status(400).json({
          success: false,
          error: '工具ID不能为空'
        });
        return;
      }

      // TODO: 集成工具执行引擎进行实际执行
      // const result = await toolExecutionEngine.execute(toolId, parameters, sessionId);

      res.status(501).json({
        success: false,
        error: '工具执行功能尚未实现'
      });
    } catch (error) {
      console.error('执行工具时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '执行工具时发生内部错误'
      });
    }
  }

  /**
   * 获取执行历史
   * GET /api/tools/executions
   */
  static async getExecutions(req: Request, res: Response): Promise<void> {
    try {
      // TODO: 集成进度跟踪服务获取执行历史
      // const executions = await progressTrackingService.getExecutions(req.user?.id, query);

      res.status(501).json({
        success: false,
        error: '执行历史查询功能尚未实现'
      });
    } catch (error) {
      console.error('获取执行历史时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '获取执行历史时发生内部错误'
      });
    }
  }

  /**
   * 获取执行详情
   * GET /api/tools/executions/:id
   */
  static async getExecutionDetail(req: Request, res: Response): Promise<void> {
    try {
      const executionId = req.params.id;

      if (!executionId) {
        res.status(400).json({
          success: false,
          error: '执行ID不能为空'
        });
        return;
      }

      // TODO: 集成进度跟踪服务获取执行详情
      // const execution = await progressTrackingService.getExecutionDetail(executionId);

      res.status(501).json({
        success: false,
        error: '执行详情查询功能尚未实现'
      });
    } catch (error) {
      console.error('获取执行详情时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '获取执行详情时发生内部错误'
      });
    }
  }

  /**
   * 取消执行
   * POST /api/tools/cancel/:id
   */
  static async cancelExecution(req: Request, res: Response): Promise<void> {
    try {
      const executionId = req.params.id;

      if (!executionId) {
        res.status(400).json({
          success: false,
          error: '执行ID不能为空'
        });
        return;
      }

      // TODO: 集成工具执行引擎取消执行
      // const success = await toolExecutionEngine.cancel(executionId);

      res.status(501).json({
        success: false,
        error: '取消执行功能尚未实现'
      });
    } catch (error) {
      console.error('取消执行时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '取消执行时发生内部错误'
      });
    }
  }

  /**
   * 直接调用MCP工具
   * POST /api/mcp/call
   */
  static async callMCPTool(req: Request, res: Response): Promise<void> {
    try {
      const { serverId, method, parameters } = req.body;

      if (!serverId || !method) {
        res.status(400).json({
          success: false,
          error: '服务器ID和方法不能为空'
        });
        return;
      }

      // TODO: 集成MCP客户端进行直接调用
      // const result = await mcpClient.call(serverId, method, parameters);

      res.status(501).json({
        success: false,
        error: 'MCP工具调用功能尚未实现'
      });
    } catch (error) {
      console.error('调用MCP工具时发生错误:', error);
      res.status(500).json({
        success: false,
        error: '调用MCP工具时发生内部错误'
      });
    }
  }
}
import { Router } from 'express';
import { ToolController } from '../controllers/toolController';
import { jwtAuth } from '../middleware/jwtAuth';
import { PermissionMiddleware } from '../middleware/permissions';
import { UserRole } from '@kodewebui/shared';

const router = Router();

// 保护所有工具路由（需要认证）
router.use(jwtAuth.authenticate);

/**
 * MCP工具注册和管理路由
 * 所有路由都需要用户认证
 */

// 注册新的MCP服务器
// POST /api/tools/register
router.post(
  '/register',
  PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]), // 允许管理员和普通用户注册工具
  ToolController.registerServer
);

// 获取所有可用工具目录
// GET /api/tools/list
router.get(
  '/list',
  PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
  ToolController.getToolList
);

// 触发工具发现流程
// POST /api/tools/discover
router.post(
  '/discover',
  PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
  ToolController.discoverTools
);

// 获取工具能力描述
// GET /api/tools/capabilities
router.get(
  '/capabilities',
  PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
  ToolController.getToolCapabilities
);

// 获取单个工具详情
// GET /api/tools/:id
router.get(
  '/:id',
  PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
  ToolController.getToolDetail
);

// 配置具体工具参数
// PUT /api/tools/:id/configure
router.put(
  '/:id/configure',
  PermissionMiddleware.requireRole([UserRole.ADMIN]), // 只有管理员可以配置工具
  ToolController.configureTool
);

// 取消注册工具
// DELETE /api/tools/:id
router.delete(
  '/:id',
  PermissionMiddleware.requireRole([UserRole.ADMIN]), // 只有管理员可以取消注册工具
  ToolController.unregisterTool
);

/**
 * MCP服务器管理路由
 * 专门用于管理MCP服务器的注册和配置
 */

// 获取注册的MCP服务器列表
// GET /api/tools/servers
router.get(
  '/servers',
  PermissionMiddleware.requireRole([UserRole.ADMIN]), // 只有管理员可以查看服务器列表
  ToolController.getRegisteredServers
);

// 更新MCP服务器配置
// PUT /api/tools/servers/:serverId
router.put(
  '/servers/:serverId',
  PermissionMiddleware.requireRole([UserRole.ADMIN]), // 只有管理员可以更新服务器配置
  ToolController.updateServerConfig
);

// 取消注册MCP服务器
// DELETE /api/tools/servers/:serverId
router.delete(
  '/servers/:serverId',
  PermissionMiddleware.requireRole([UserRole.ADMIN]), // 只有管理员可以取消注册服务器
  ToolController.unregisterServer
);

export default router;
import { Router } from 'express';
import { jwtAuth } from '../middleware/jwtAuth';
import { PermissionMiddleware } from '../middleware/permissions';
import { ToolController } from '../controllers/toolController';
import { UserRole } from '@kodewebui/shared';

/**
 * 创建单独的执行路由文件
 * 以避免修改现有文件导致的问题
 */
export class ExecutionRouter {
  static createRoutes(): Router {
    const router = Router();

    // 保护所有执行路由（需要认证）
    router.use(jwtAuth.authenticate);

    /**
     * 工具执行路由
     * 专门用于工具执行相关的操作
     */

    // 执行工具
    // POST /api/tools/execute
    router.post(
      '/execute',
      PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
      ToolController.executeTool
    );

    // 查询执行历史
    // GET /api/tools/executions
    router.get(
      '/executions',
      PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
      ToolController.getExecutions
    );

    // 查询执行详情
    // GET /api/tools/executions/:id
    router.get(
      '/executions/:id',
      PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
      ToolController.getExecutionDetail
    );

    // 取消执行
    // POST /api/tools/cancel/:id
    router.post(
      '/cancel/:id',
      PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
      ToolController.cancelExecution
    );

    // 直接调用MCP工具（低级别）
    // POST /api/mcp/call
    router.post(
      '/mcp/call',
      PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
      ToolController.callMCPTool
    );

    return router;
  }
}

export default ExecutionRouter.createRoutes();
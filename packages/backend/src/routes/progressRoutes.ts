// Router for progress tracking operations
import { Router } from 'express';
import { jwtAuth, AuthenticatedRequest } from '../middleware/jwtAuth';
import { PermissionMiddleware } from '../middleware/permissions';
import { progressTrackingService } from '../services/progressTrackingService';
import { UserRole, ExecutionStatus } from '@kodewebui/shared';

/**
 * 进度跟踪路由类
 * 提供执行进度查询和管理相关的HTTP API接口
 */
export class ProgressRoutes {
  static createRoutes(): Router {
    const router = Router();

    // 保护所有进度路由（需要认证）
    router.use(jwtAuth.authenticate);

    /**
     * 获取指定执行的进度信息
     * GET /api/progress/executions/:id
     */
    router.get(
      '/executions/:id',
      PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
      async (req: AuthenticatedRequest, res) => {
        try {
          const { id } = req.params;
          const progress = await progressTrackingService.getExecutionProgress(id);

          if (!progress) {
            return res.status(404).json({
              success: false,
              error: '未找到执行进度',
              executionId: id
            });
          }

          res.json({
            success: true,
            data: progress
          });
        } catch (error) {
          console.error('获取执行进度失败:', error);
          res.status(500).json({
            success: false,
            error: '获取执行进度失败'
          });
        }
      }
    );

    /**
     * 查询执行历史记录
     * GET /api/progress/history
     */
    router.get(
      '/history',
      PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
      async (req: AuthenticatedRequest, res) => {
        try {
          const userId = req.user?.id; // 从JWT token中获取
          const {
            toolId,
            sessionId,
            status,
            startTime,
            endTime,
            limit = 20,
            offset = 0
          } = req.query;

          const statusArray = status ? (status as string).split(',') : undefined;
          const executionStatuses = statusArray ?
            statusArray.map(s => ExecutionStatus[s.toUpperCase() as keyof typeof ExecutionStatus]).filter(Boolean) : undefined;

          const params = {
            userId,
            toolId: toolId as string,
            sessionId: sessionId as string,
            status: executionStatuses,
            startTime: startTime ? parseInt(startTime as string) : undefined,
            endTime: endTime ? parseInt(endTime as string) : undefined,
            limit: parseInt(limit as string),
            offset: parseInt(offset as string)
          };

          const result = await progressTrackingService.queryExecutionHistory(params);

          res.json({
            success: true,
            data: result
          });
        } catch (error) {
          console.error('查询执行历史失败:', error);
          res.status(500).json({
            success: false,
            error: '查询执行历史失败'
          });
        }
      }
    );

    /**
     * 获取执行统计信息
     * GET /api/progress/stats
     */
    router.get(
      '/stats',
      PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
      async (req: AuthenticatedRequest, res) => {
        try {
          const userId = req.user?.id;
          const { toolId, startTime, endTime } = req.query;

          const params = {
            userId,
            toolId: toolId as string,
            startTime: startTime ? parseInt(startTime as string) : undefined,
            endTime: endTime ? parseInt(endTime as string) : undefined
          };

          const stats = await progressTrackingService.getExecutionStats();

          res.json({
            success: true,
            data: stats
          });
        } catch (error) {
          console.error('获取执行统计失败:', error);
          res.status(500).json({
            success: false,
            error: '获取执行统计失败'
          });
        }
      }
    );

    /**
     * 获取活跃执行列表
     * GET /api/progress/active
     */
    router.get(
      '/active',
      PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
      async (req: AuthenticatedRequest, res) => {
        try {
          const userId = req.user?.id;
          const activeExecutions = progressTrackingService.getActiveExecutions(userId);

          res.json({
            success: true,
            data: activeExecutions
          });
        } catch (error) {
          console.error('获取活跃执行失败:', error);
          res.status(500).json({
            success: false,
            error: '获取活跃执行失败'
          });
        }
      }
    );

    /**
     * 获取错误跟踪信息
     * GET /api/progress/errors
     */
    router.get(
      '/errors',
      PermissionMiddleware.requireRole([UserRole.ADMIN, UserRole.USER]),
      async (req: AuthenticatedRequest, res) => {
        try {
          const userId = req.user?.id;
          const { executionId } = req.query;

          const errors = await progressTrackingService.getErrorTraces(
            executionId as string,
            userId
          );

          res.json({
            success: true,
            data: errors
          });
        } catch (error) {
          console.error('获取错误跟踪失败:', error);
          res.status(500).json({
            success: false,
            error: '获取错误跟踪失败'
          });
        }
      }
    );

    /**
     * 清理过期的进度数据（仅管理员）
     * POST /api/progress/cleanup
     */
    router.post(
      '/cleanup',
      PermissionMiddleware.requireRole([UserRole.ADMIN]),
      async (req: AuthenticatedRequest, res) => {
        try {
          const { olderThanHours = 24 } = req.body;
          const olderThanMs = olderThanHours * 60 * 60 * 1000;

          await progressTrackingService.cleanupExpiredProgress(olderThanMs);

          res.json({
            success: true,
            message: `已清理 ${olderThanHours} 小时之前的进度数据`
          });
        } catch (error) {
          console.error('清理进度数据失败:', error);
          res.status(500).json({
            success: false,
            error: '清理进度数据失败'
          });
        }
      }
    );

    return router;
  }
}

export default ProgressRoutes.createRoutes();
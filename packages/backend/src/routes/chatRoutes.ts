import { Router } from 'express';
import { ChatController } from '../controllers/chatController';
import { jwtAuth } from '../middleware/jwtAuth';
import { PermissionMiddleware } from '../middleware/permissions';

const router = Router();

// Apply authentication to all chat routes
router.use(jwtAuth.authenticate);

// Apply chat permission requirement to all routes
router.use(PermissionMiddleware.requirePermissions(['chat:create']));

// POST /api/chat/sessions - 创建新会话
router.post('/sessions', ChatController.createSession);

// GET /api/chat/sessions - 获取用户会话列表
router.get('/sessions', ChatController.getUserSessions);

// DELETE /api/chat/sessions/{id} - 删除会话
router.delete('/sessions/:id', ChatController.deleteSession);

// GET /api/chat/sessions/{id}/messages - 获取会话消息历史
router.get('/sessions/:id/messages', ChatController.getSessionMessages);

// POST /api/chat/sessions/{id}/messages - 发送消息
router.post('/sessions/:id/messages', ChatController.sendMessage);

// POST /api/chat/agents/switch - 切换AI模型
router.post('/agents/switch', ChatController.switchModel);

export default router;
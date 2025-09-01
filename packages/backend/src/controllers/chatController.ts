import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/jwtAuth';
import { ChatService } from '../services/chatService';

// Local enum definitions
enum AIModel {
  CLAUDE_3_5_SONNET = 'claude-3-5-sonnet-20241022',
  GPT_4O = 'gpt-4o',
  GPT_4O_MINI = 'gpt-4o-mini'
}

export class ChatController {

  // POST /api/chat/sessions - 创建新会话
  static async createSession(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Not authenticated'
        });
        return;
      }

      const { title, model, contextItems } = req.body;

      // Validate model if provided
      if (model && !Object.values(AIModel).includes(model)) {
        res.status(400).json({
          success: false,
          error: 'Invalid model specified'
        });
        return;
      }

      const chatService = new ChatService();
      const session = await chatService.createSession(
        req.user.id,
        title,
        model as AIModel
      );

      res.status(201).json({
        success: true,
        session
      });
    } catch (error) {
      console.error('Error creating session:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create session'
      });
    }
  }

  // GET /api/chat/sessions - 获取用户会话列表
  static async getUserSessions(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Not authenticated'
        });
        return;
      }

      const chatService = new ChatService();
      const sessions = await chatService.getUserSessions(req.user.id);

      res.json({
        success: true,
        sessions
      });
    } catch (error) {
      console.error('Error getting sessions:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get sessions'
      });
    }
  }

  // POST /api/chat/sessions/{id}/messages - 发送消息
  static async sendMessage(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Not authenticated'
        });
        return;
      }

      const { id: sessionId } = req.params;
      const { content, model, temperature } = req.body;

      if (!content || typeof content !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Message content is required'
        });
        return;
      }

      // Validate temperature
      if (temperature !== undefined && (temperature < 0 || temperature > 1)) {
        res.status(400).json({
          success: false,
          error: 'Temperature must be between 0 and 1'
        });
        return;
      }

      // Validate model if provided
      if (model && !Object.values(AIModel).includes(model)) {
        res.status(400).json({
          success: false,
          error: 'Invalid model specified'
        });
        return;
      }

      const chatService = new ChatService();
      const result = await chatService.sendMessage(
        sessionId,
        req.user.id,
        content,
        model as AIModel,
        temperature
      );

      res.json({
        success: true,
        message: result.aiMessage,
        session: result.session
      });
    } catch (error) {
      console.error('Error sending message:', error);

      if (error instanceof Error && error.name.startsWith('ChatServiceError')) {
        const errorCode = error.name.split(':')[1];
        let status = 500;
        let message = error.message;

        if (errorCode === 'SESSION_NOT_FOUND' || errorCode === 'INVALID_SESSION_ACCESS') {
          status = 404;
        }

        res.status(status).json({
          success: false,
          error: message
        });
      } else {
        res.status(500).json({
          success: false,
          error: 'Failed to send message'
        });
      }
    }
  }

  // GET /api/chat/sessions/{id}/messages - 获取会话消息历史
  static async getSessionMessages(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Not authenticated'
        });
        return;
      }

      const { id: sessionId } = req.params;

      const chatService = new ChatService();
      const messages = await chatService.getSessionMessages(sessionId, req.user.id);

      res.json({
        success: true,
        messages
      });
    } catch (error) {
      console.error('Error getting messages:', error);

      if (error instanceof Error && error.name.startsWith('ChatServiceError')) {
        const errorCode = error.name.split(':')[1];
        let status = 500;
        let message = error.message;

        if (errorCode === 'SESSION_NOT_FOUND' || errorCode === 'INVALID_SESSION_ACCESS') {
          status = 404;
        }

        res.status(status).json({
          success: false,
          error: message
        });
      } else {
        res.status(500).json({
          success: false,
          error: 'Failed to get messages'
        });
      }
    }
  }

  // DELETE /api/chat/sessions/{id} - 删除会话
  static async deleteSession(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Not authenticated'
        });
        return;
      }

      const { id: sessionId } = req.params;

      const chatService = new ChatService();
      const success = await chatService.deleteSession(sessionId, req.user.id);

      if (success) {
        res.json({
          success: true,
          message: 'Session deleted successfully'
        });
      } else {
        res.status(404).json({
          success: false,
          error: 'Session not found'
        });
      }
    } catch (error) {
      console.error('Error deleting session:', error);

      if (error instanceof Error && error.name.startsWith('ChatServiceError')) {
        const errorCode = error.name.split(':')[1];
        let status = 404;
        let message = error.message;

        res.status(status).json({
          success: false,
          error: message
        });
      } else {
        res.status(500).json({
          success: false,
          error: 'Failed to delete session'
        });
      }
    }
  }

  // POST /api/chat/agents/switch - 切换AI模型
  static async switchModel(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Not authenticated'
        });
        return;
      }

      const { sessionId, model } = req.body;

      if (!sessionId) {
        res.status(400).json({
          success: false,
          error: 'Session ID is required'
        });
        return;
      }

      if (!model || !Object.values(AIModel).includes(model)) {
        res.status(400).json({
          success: false,
          error: 'Valid model is required'
        });
        return;
      }

      const chatService = new ChatService();
      const session = await chatService.switchModel(sessionId, req.user.id, model as AIModel);

      res.json({
        success: true,
        session,
        message: `Model switched to ${model}`
      });
    } catch (error) {
      console.error('Error switching model:', error);

      if (error instanceof Error && error.name.startsWith('ChatServiceError')) {
        const errorCode = error.name.split(':')[1];
        let status = 500;
        let message = error.message;

        if (errorCode === 'SESSION_NOT_FOUND' || errorCode === 'INVALID_SESSION_ACCESS') {
          status = 404;
        }

        res.status(status).json({
          success: false,
          error: message
        });
      } else {
        res.status(500).json({
          success: false,
          error: 'Failed to switch model'
        });
      }
    }
  }
}
import { SessionModel } from '../models/session.model';
import { AIService } from './aiService';
import mongoose from 'mongoose';

// Local type definitions to avoid import issues
enum AIModel {
  CLAUDE_3_5_SONNET = 'claude-3-5-sonnet-20241022',
  GPT_4O = 'gpt-4o',
  GPT_4O_MINI = 'gpt-4o-mini'
}

enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  SYSTEM = 'system'
}

// Service error class
export class ChatServiceError extends Error {
  constructor(code: string, message: string) {
    super(message);
    this.name = `ChatServiceError:${code}`;
  }
}

// Context manager for maintaining conversation context
class ContextManager {
  private contexts: Map<string, string[]> = new Map();

  injectContext(sessionId: string, messages: Array<{ role: MessageRole; content: string }>): Array<{ role: MessageRole; content: string }> {
    const existingContext = this.contexts.get(sessionId) || [];

    // Add system context if provided
    if (existingContext.length > 0) {
      return [
        { role: MessageRole.SYSTEM, content: existingContext.join('\n') },
        ...messages
      ];
    }

    return messages;
  }

  setContext(sessionId: string, context: string[]): void {
    this.contexts.set(sessionId, context);
  }

  getContext(sessionId: string): string[] {
    return this.contexts.get(sessionId) || [];
  }

  removeContext(sessionId: string): void {
    this.contexts.delete(sessionId);
  }
}

// Chat service singleton
export class ChatService {
  private aiService: AIService;
  private contextManager: ContextManager;

  constructor() {
    this.aiService = new AIService();
    this.contextManager = new ContextManager();
  }

  // Create new chat session
  async createSession(userId: string, title?: string, model?: AIModel): Promise<any> {
    try {
      const sessionData = {
        userId: new mongoose.Types.ObjectId(userId),
        title: title || '新对话',
        aiModel: model || AIModel.CLAUDE_3_5_SONNET,
        isActive: true
      };

      const session = await SessionModel.create(sessionData);
      console.log(`Created session: ${session._id} for user: ${userId}`);
      return session;
    } catch (error) {
      console.error('Error creating session:', error);
      throw new ChatServiceError('CREATE_SESSION_FAILED', 'Failed to create chat session');
    }
  }

  // Get user sessions
  async getUserSessions(userId: string): Promise<any[]> {
    try {
      const sessions = await SessionModel.findByUserId(userId);
      console.log(`Retrieved ${sessions.length} sessions for user: ${userId}`);
      return sessions;
    } catch (error) {
      console.error('Error getting user sessions:', error);
      throw new ChatServiceError('GET_SESSIONS_FAILED', 'Failed to retrieve sessions');
    }
  }

  // Send message and get AI response
  async sendMessage(
    sessionId: string,
    userId: string,
    content: string,
    model?: AIModel,
    temperature?: number
  ): Promise<{ userMessage: any; aiMessage: any; session: any }> {
    try {
      // Verify session exists and belongs to user
      const session = await SessionModel.findById(sessionId);
      if (!session) {
        throw new ChatServiceError('SESSION_NOT_FOUND', 'Session not found');
      }

      if (!session.userId.equals(new mongoose.Types.ObjectId(userId))) {
        throw new ChatServiceError('INVALID_SESSION_ACCESS', 'Cannot access session');
      }

      // Determine model to use
      const activeModel = model || ((session as any).aiModel || AIModel.CLAUDE_3_5_SONNET);

      // Save user message
      const userMessageData = {
        role: MessageRole.USER,
        content,
        timestamp: new Date(),
        metadata: {
          model: activeModel,
          temperature: temperature || 0.7
        }
      } as any;

      const userMessage = await SessionModel.addMessage(sessionId, userMessageData);

      // Get conversation history
      const messages = await SessionModel.getMessages(sessionId);
      const conversationMessages = messages
        .filter(m => userMessage && m.timestamp <= userMessage.timestamp) // Include only previous messages
        .map(m => ({
          role: m.role as MessageRole,
          content: m.content
        }));

      // Inject context
      const messagesWithContext = this.contextManager.injectContext(sessionId, conversationMessages);

      // Get AI response
      const aiResult = await this.aiService.sendMessage(
        messagesWithContext,
        activeModel,
        { temperature: temperature || 0.7 }
      );

      // Save AI message
      const aiMessageData = {
        role: MessageRole.ASSISTANT,
        content: aiResult.content,
        timestamp: new Date(),
        metadata: {
          model: activeModel,
          tokens: aiResult.usage.outputTokens + aiResult.usage.inputTokens,
          temperature: temperature || 0.7
        }
      } as any;

      const aiMessage = await SessionModel.addMessage(sessionId, aiMessageData);

      console.log(`Processed message in session: ${sessionId}`);

      // Update session activity
      if (session._id) {
        await SessionModel.updateById(session._id.toString(), { updatedAt: new Date(), isActive: true });
      }

      return {
        userMessage,
        aiMessage,
        session: session._id ? await SessionModel.findById(session._id.toString()) : session
      };
    } catch (error) {
      console.error('Error sending message:', error);
      throw error instanceof ChatServiceError
        ? error
        : new ChatServiceError('MESSAGE_SEND_FAILED', 'Failed to send message');
    }
  }

  // Get session messages
  async getSessionMessages(sessionId: string, userId: string): Promise<any[]> {
    try {
      // Verify session access
      const session = await SessionModel.findById(sessionId);
      if (!session) {
        throw new ChatServiceError('SESSION_NOT_FOUND', 'Session not found');
      }

      if (!session.userId.equals(new mongoose.Types.ObjectId(userId))) {
        throw new ChatServiceError('INVALID_SESSION_ACCESS', 'Cannot access session');
      }

      const messages = await SessionModel.getMessages(sessionId);
      console.log(`Retrieved ${messages.length} messages for session: ${sessionId}`);
      return messages;
    } catch (error) {
      console.error('Error getting session messages:', error);
      throw error instanceof ChatServiceError
        ? error
        : new ChatServiceError('GET_MESSAGES_FAILED', 'Failed to retrieve messages');
    }
  }

  // Delete session
  async deleteSession(sessionId: string, userId: string): Promise<boolean> {
    try {
      const session = await SessionModel.findById(sessionId);
      if (!session) {
        throw new ChatServiceError('SESSION_NOT_FOUND', 'Session not found');
      }

      if (!session.userId.equals(new mongoose.Types.ObjectId(userId))) {
        throw new ChatServiceError('INVALID_SESSION_ACCESS', 'Cannot delete session');
      }

      const result = await SessionModel.deleteById(sessionId);
      if (result) {
        this.contextManager.removeContext(sessionId);
        console.log(`Deleted session: ${sessionId}`);
      }
      return result;
    } catch (error) {
      console.error('Error deleting session:', error);
      throw error instanceof ChatServiceError
        ? error
        : new ChatServiceError('DELETE_SESSION_FAILED', 'Failed to delete session');
    }
  }

  // Switch AI model for session
  async switchModel(sessionId: string, userId: string, newModel: AIModel): Promise<any> {
    try {
      const session = await SessionModel.findById(sessionId);
      if (!session) {
        throw new ChatServiceError('SESSION_NOT_FOUND', 'Session not found');
      }

      if (!session.userId.equals(new mongoose.Types.ObjectId(userId))) {
        throw new ChatServiceError('INVALID_SESSION_ACCESS', 'Cannot modify session');
      }

      await SessionModel.updateById(sessionId, { aiModel: newModel });
      const updatedSession = await SessionModel.findById(sessionId);

      console.log(`Switched model for session ${sessionId} to ${newModel}`);
      return updatedSession;
    } catch (error) {
      console.error('Error switching model:', error);
      throw error instanceof ChatServiceError
        ? error
        : new ChatServiceError('SWITCH_MODEL_FAILED', 'Failed to switch model');
    }
  }

  // Set session context
  setSessionContext(sessionId: string, context: string[]): void {
    this.contextManager.setContext(sessionId, context);
  }

  // Get session context
  getSessionContext(sessionId: string): string[] {
    return this.contextManager.getContext(sessionId);
  }

  // Clear session context
  clearSessionContext(sessionId: string): void {
    this.contextManager.removeContext(sessionId);
  }
}
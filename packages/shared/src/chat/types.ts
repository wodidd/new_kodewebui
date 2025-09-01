// Chat message roles
export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  SYSTEM = 'system'
}

// Supported AI model providers
export enum AIModelProvider {
  CLAUDE = 'claude',
  OPENAI = 'openai'
}

// Supported AI models
export enum AIModel {
  CLAUDE_3_5_SONNET = 'claude-3-5-sonnet-20241022',
  GPT_4O = 'gpt-4o',
  GPT_4O_MINI = 'gpt-4o-mini'
}

// Chat message interface
export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  metadata?: {
    model?: AIModel;
    tokens?: number;
    temperature?: number;
    [key: string]: any;
  };
}

// Chat session interface
export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  model: AIModel;
  messages: ChatMessage[];
  contextItems: ContextItem[];
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

// Context item interface
export interface ContextItem {
  id: string;
  type: 'file' | 'function' | 'general';
  content: string;
  metadata?: Record<string, any>;
}

// Message creation request
export interface CreateMessageRequest {
  content: string;
  model?: AIModel;
  temperature?: number;
}

// Message response
export interface CreateMessageResponse {
  message: ChatMessage;
  session: ChatSession;
}

// Session creation request
export interface CreateSessionRequest {
  title?: string;
  model?: AIModel;
  contextItems?: ContextItem[];
}

// Session response
export interface SessionResponse {
  session: ChatSession;
}

// AI service configuration
export interface AIServiceConfig {
  provider: AIModelProvider;
  apiKey: string;
  baseUrl?: string;
}

// Stream response type for real-time messages
export interface StreamResponse {
  type: 'token' | 'message' | 'error';
  content?: string;
  done?: boolean;
  error?: string;
}

// WebSocket message types
export enum WSMessageType {
  SUBSCRIBE = 'subscribe',
  UNSUBSCRIBE = 'unsubscribe',
  MESSAGE = 'message',
  STREAM = 'stream',
  ERROR = 'error'
}

export interface WSMessage {
  type: WSMessageType;
  sessionId: string;
  payload?: any;
}
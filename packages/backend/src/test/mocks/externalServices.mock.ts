// External service mocks for testing

export const mockAIService = {
  // Mock Claude AI API
  claude: {
    post: jest.fn().mockResolvedValue({
      data: {
        content: 'This is a mock AI response from Claude',
        tokens: 25,
        model: 'claude-3-5-sonnet-20241022',
        finish_reason: 'stop'
      }
    })
  },

  // Mock GPT API
  gpt: {
    post: jest.fn().mockResolvedValue({
      data: {
        choices: [{
          message: {
            content: 'This is a mock AI response from GPT',
            role: 'assistant'
          },
          finish_reason: 'stop'
        }],
        usage: {
          prompt_tokens: 15,
          completion_tokens: 20,
          total_tokens: 35
        },
        model: 'gpt-4'
      }
    })
  }
};

export const mockMCPService = {
  // Mock MCP server handshake
  handshake: jest.fn().mockResolvedValue({
    sessionId: 'mock-session-123',
    capabilities: ['tools.execution', 'tools.streaming'],
    tools: [
      {
        id: 'file-reader',
        name: 'File Reader',
        description: 'Read file contents',
        inputSchema: { properties: { filePath: { type: 'string' } } }
      },
      {
        id: 'calculator',
        name: 'Calculator',
        description: 'Perform calculations',
        inputSchema: { properties: { expression: { type: 'string' } } }
      }
    ]
  }),

  // Mock tool execution
  executeTool: jest.fn().mockResolvedValue({
    success: true,
    result: 'Mock tool result',
    executionTime: 150,
    executionId: 'mock-exec-123'
  }),

  // Mock WebSocket connection
  webSocket: {
    connect: jest.fn().mockResolvedValue({
      status: 'connected',
      sessionId: 'mock-ws-session-456'
    }),
    disconnect: jest.fn().mockResolvedValue(undefined),
    send: jest.fn().mockResolvedValue({ ack: true }),
    onMessage: jest.fn(),
    onError: jest.fn(),
    onClose: jest.fn()
  }
};

export const mockRedisService = {
  // Mock Redis operations
  get: jest.fn().mockImplementation((key: string) => {
    const mockData: Record<string, any> = {
      'user:123': { id: '123', name: 'Test User', email: 'test@example.com' },
      'session:456': { id: '456', messages: [] },
      'config:app': { theme: 'dark', features: ['chat', 'tools'] }
    };
    return Promise.resolve(mockData[key] || null);
  }),

  set: jest.fn().mockResolvedValue('OK'),
  del: jest.fn().mockResolvedValue(1),
  exists: jest.fn().mockResolvedValue(1),
  expire: jest.fn().mockResolvedValue(1),
  ttl: jest.fn().mockResolvedValue(3600),
  keys: jest.fn().mockResolvedValue(['user:*', 'session:*']),
  ping: jest.fn().mockResolvedValue('PONG'),
  info: jest.fn().mockResolvedValue('redis_version:6.2.6\nused_memory:1024000\ntotal_connections_received:100'),
  flushall: jest.fn().mockResolvedValue('OK')
};

export const mockFileStorageService = {
  // Mock file operations
  upload: jest.fn().mockResolvedValue({
    fileId: 'mock-file-123',
    filename: 'test.txt',
    size: 1024,
    mimeType: 'text/plain',
    url: 'https://storage.example.com/files/mock-file-123.txt'
  }),

  download: jest.fn().mockResolvedValue({
    stream: 'mock-file-content',
    filename: 'test.txt',
    mimeType: 'text/plain'
  }),

  delete: jest.fn().mockResolvedValue(true),

  getMetadata: jest.fn().mockResolvedValue({
    fileId: 'mock-file-123',
    filename: 'test.txt',
    size: 1024,
    mimeType: 'text/plain',
    uploadedAt: new Date(),
    uploadedBy: 'user123'
  }),

  listFiles: jest.fn().mockResolvedValue([
    {
      fileId: 'file-1',
      filename: 'readme.txt',
      size: 2048,
      mimeType: 'text/plain'
    },
    {
      fileId: 'file-2',
      filename: 'config.json',
      size: 512,
      mimeType: 'application/json'
    }
  ]),

  createShareLink: jest.fn().mockResolvedValue({
    token: 'mock-share-token-abc123',
    fileId: 'mock-file-123',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
    maxDownloads: 10
  }),

  accessShareLink: jest.fn().mockResolvedValue({
    file: {
      filename: 'test.txt',
      content: 'Shared file content'
    },
    link: {
      downloads: 1,
      maxDownloads: 10
    }
  })
};

export const mockWebSocketService = {
  // Mock WebSocket server operations
  broadcast: jest.fn().mockResolvedValue(undefined),

  sendToUser: jest.fn().mockResolvedValue(undefined),

  sendToSession: jest.fn().mockResolvedValue(undefined),

  joinSession: jest.fn().mockResolvedValue(undefined),

  leaveSession: jest.fn().mockResolvedValue(undefined),

  getSessionClients: jest.fn().mockResolvedValue(['client-1', 'client-2']),

  getClientInfo: jest.fn().mockResolvedValue({
    userId: 'user123',
    sessionId: 'session456',
    connectedAt: new Date(),
    lastActivity: new Date()
  }),

  getConnectionStats: jest.fn().mockResolvedValue({
    totalConnections: 15,
    activeSessions: 8,
    messagesPerSecond: 1250,
    bytesPerSecond: 25600
  }),

  ping: jest.fn().mockResolvedValue({ pong: true, latency: 15 }),

  disconnect: jest.fn().mockResolvedValue(undefined)
};

// Setup function to apply all mocks
export function setupExternalMocks(): void {
  // Mock axios for API calls
  jest.doMock('axios', () => ({
    default: {
      ...mockAIService.claude,
      ...mockAIService.gpt,
      ...mockMCPService,
    },
    __esModule: true
  }));

  // Mock Redis
  jest.doMock('redis', () => ({
    createClient: jest.fn(() => mockRedisService),
    __esModule: true
  }));
}

// Test data generators
export const mockTestData = {
  generateUser: (overrides: any = {}) => ({
    username: 'testuser',
    email: `test${Date.now()}@example.com`,
    password: 'hashedpassword',
    role: 'user',
    preferences: { theme: 'dark' },
    createdAt: new Date(),
    ...overrides
  }),

  generateSession: (overrides: any = {}) => ({
    userId: 'user123',
    title: 'Test Chat Session',
    model: 'claude-3-5-sonnet-20241022',
    messages: [
      {
        role: 'user',
        content: 'Hello',
        timestamp: new Date(Date.now() - 300000), // 5 minutes ago
        metadata: { tokens: 1, temperature: 0.7 }
      },
      {
        role: 'assistant',
        content: 'Hi there! How can I help you?',
        timestamp: new Date(Date.now() - 240000), // 4 minutes ago
        metadata: { model: 'claude-3-5-sonnet-20241022', tokens: 10, temperature: 0.7 }
      }
    ],
    createdAt: new Date(),
    lastActivity: new Date(),
    ...overrides
  }),

  generateTool: (overrides: any = {}) => ({
    name: 'Test Tool',
    description: 'A test tool for testing purposes',
    category: 'test',
    parameters: {
      param1: { type: 'string', description: 'First parameter', required: true },
      param2: { type: 'number', description: 'Second parameter', required: false }
    },
    enabled: true,
    requiresPermission: false,
    mcpServer: 'test-server',
    version: '1.0.0',
    ...overrides
  }),

  generateFile: (overrides: any = {}) => ({
    filename: 'test-file.txt',
    content: 'This is test file content',
    size: 25,
    mimeType: 'text/plain',
    uploadedBy: 'user123',
    uploadedAt: new Date(),
    ...overrides
  })
};
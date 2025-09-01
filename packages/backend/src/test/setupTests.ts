// jest setup file
import { MongoMemoryServer } from 'mongodb-memory-server';

// Setup in-memory MongoDB for testing
let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  // Start MongoDB Memory Server
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  process.env.MONGODB_URI = mongoUri;

  // Mock other environment variables for testing
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-jwt-secret';
  process.env.REDIS_URL = 'redis://localhost:6379';
  process.env.PORT = '3001';
});

afterAll(async () => {
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(() => {
  // Clear all mocks before each test
  jest.clearAllMocks();
});

// Add custom matchers for supertest
// This will be extended as we add more tests

// Mock external dependencies
jest.mock('../services/cacheService', () => ({
  CacheService: {
    getInstance: jest.fn().mockReturnValue({
      get: jest.fn(),
      set: jest.fn(),
      delete: jest.fn(),
      exists: jest.fn(),
    }),
  },
}));

jest.mock('../services/webSocketStreamService', () => ({
  WebSocketStreamService: {
    getInstance: jest.fn().mockReturnValue({
      broadcast: jest.fn(),
      notifyClient: jest.fn(),
    }),
  },
}));

// Mock Redis
jest.mock('redis', () => ({
  createClient: jest.fn().mockReturnValue({
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn().mockResolvedValue(undefined),
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    exists: jest.fn(),
  }),
}));

// Mock bcrypt for faster testing
jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed-password'),
  compare: jest.fn().mockResolvedValue(true),
}));

// Set test timeout
jest.setTimeout(10000);
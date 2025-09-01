import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { User } from '../../models/user.model';
import { Session } from '../../models/session.model';
import { Tool } from '../../models/tool.model';

describe('Database Integration Tests', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();
    process.env.MONGODB_URI = mongoUri;
    await mongoose.connect(mongoUri);
  });

  afterAll(async () => {
    if (mongoServer) {
      await mongoose.connection.dropDatabase();
      await mongoose.connection.close();
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany({});
    }
  });

  describe('User Model Operations', () => {
    test('should create and save user', async () => {
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'hashedpassword',
        role: 'user' as const
      };

      const user = new User(userData);
      await user.save();

      expect(user.username).toBe(userData.username);
      expect(user.email).toBe(userData.email);
      expect(user.role).toBe(userData.role);
      expect(user._id).toBeDefined();
    });

    test('should find user by email', async () => {
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'hashedpassword',
        role: 'user' as const
      };

      await User.create(userData);
      const foundUser = await User.findOne({ email: userData.email });

      expect(foundUser).toBeTruthy();
      expect(foundUser!.username).toBe(userData.username);
    });

    test('should update user information', async () => {
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'hashedpassword',
        role: 'user' as const
      };

      const user = await User.create(userData);
      await User.updateOne(
        { _id: user._id },
        { username: 'updateduser' }
      );

      const updatedUser = await User.findById(user._id);
      expect(updatedUser!.username).toBe('updateduser');
    });
  });

  describe('Session Model Operations', () => {
    test('should create chat session with messages', async () => {
      const sessionData = {
        userId: 'user123',
        title: 'Test Chat Session',
        model: 'claude-3-5-sonnet-20241022',
        messages: [
          {
            role: 'user' as const,
            content: 'Hello AI',
            timestamp: new Date()
          },
          {
            role: 'assistant' as const,
            content: 'Hello! How can I help you?',
            timestamp: new Date()
          }
        ]
      };

      const session = new Session(sessionData);
      await session.save();

      expect(session.title).toBe(sessionData.title);
      expect(session.messages).toHaveLength(2);
      expect(session.messages[0].content).toBe('Hello AI');
    });

    test('should add message to existing session', async () => {
      const session = await Session.create({
        userId: 'user123',
        title: 'Test Session',
        model: 'claude-3-5-sonnet-20241022',
        messages: []
      });

      const newMessage = {
        role: 'user' as const,
        content: 'This is a new message',
        timestamp: new Date(),
        metadata: {
          tokens: 10,
          temperature: 0.7
        }
      };

      session.messages = [newMessage];
      await session.save();

      const updatedSession = await Session.findById(session._id);
      expect(updatedSession!.messages).toHaveLength(1);
      expect(updatedSession!.messages[0].content).toBe('This is a new message');
    });

    test('should query sessions by user', async () => {
      await Session.create([
        {
          userId: 'user1',
          title: 'Session 1',
          model: 'claude-3-5-sonnet-20241022',
          messages: []
        },
        {
          userId: 'user2',
          title: 'Session 2',
          model: 'gpt-4',
          messages: []
        },
        {
          userId: 'user1',
          title: 'Session 3',
          model: 'claude-3-5-sonnet-20241022',
          messages: []
        }
      ]);

      const userSessions = await Session.find({ userId: 'user1' });
      expect(userSessions).toHaveLength(2);
    });
  });

  describe('Tool Model Operations', () => {
    test('should create and save tool', async () => {
      const toolData = {
        name: 'File Reader',
        description: 'Reads file content',
        category: 'file' as const,
        parameters: {
          filePath: {
            type: 'string',
            description: 'Path to the file',
            required: true
          }
        },
        enabled: true,
        requiresPermission: false
      };

      const tool = new Tool(toolData);
      await tool.save();

      expect(tool.name).toBe(toolData.name);
      expect(tool.category).toBe(toolData.category);
      expect(tool.enabled).toBe(true);
    });

    test('should find tools by category', async () => {
      await Tool.create([
        {
          name: 'File Reader',
          description: 'Reads files',
          category: 'file' as const,
          parameters: {},
          enabled: true,
          requiresPermission: false
        },
        {
          name: 'Calculator',
          description: 'Performs calculations',
          category: 'math' as const,
          parameters: {},
          enabled: true,
          requiresPermission: false
        }
      ]);

      const fileTools = await Tool.find({ category: 'file' });
      expect(fileTools).toHaveLength(1);
      expect(fileTools[0].name).toBe('File Reader');
    });
  });

  describe('Database Relationships', () => {
    test('should maintain referential integrity', async () => {
      const user = await User.create({
        username: 'testuser',
        email: 'test@example.com',
        password: 'hashedpassword',
        role: 'user' as const
      });

      await Session.create({
        userId: user._id.toString(),
        title: 'User Session',
        model: 'claude-3-5-sonnet-20241022',
        messages: []
      });

      const userSessions = await Session.find({ userId: user._id.toString() });
      expect(userSessions).toHaveLength(1);
      expect(userSessions[0].userId).toBe(user._id.toString());
    });

    test('should handle database transactions', async () => {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          const user = await User.create([{
            username: 'transaction-user',
            email: 'transaction@example.com',
            password: 'hashedpassword',
            role: 'user' as const
          }], { session });

          const chatSession = await Session.create([{
            userId: user[0]._id.toString(),
            title: 'Transaction Session',
            model: 'claude-3-5-sonnet-20241022',
            messages: []
          }], { session });

          // Both should be created or none
          expect(user).toHaveLength(1);
          expect(chatSession).toHaveLength(1);
        });
      } finally {
        await session.endSession();
      }
    });

    test('should enforce database constraints', async () => {
      // This test ensures database constraints are properly validated
      try {
        await User.create({
          // Missing required fields like username should throw error
          email: 'invalid@example.com',
          password: 'password'
        });
        fail('Should have thrown validation error');
      } catch (error: any) {
        expect(error.name).toBe('ValidationError');
      }
    });
  });
});
import { CacheService } from '../../services/cacheService';

describe('Cache Integration Tests', () => {
  let cacheService: CacheService;

  beforeEach(async () => {
    cacheService = new CacheService();

    // 等待Redis初始化完成
    await new Promise(resolve => setTimeout(resolve, 100));
    jest.clearAllMocks();
  });

  describe('Basic Cache Operations', () => {
    test('should set and get string values', async () => {
      const key = 'test:string';
      const value = 'Hello World';

      const setResult = await cacheService.set(key, value);
      expect(setResult).toBe(true);

      const getResult = await cacheService.get<string>(key);
      expect(getResult).toBe(value);
    });

    test('should set and get object values', async () => {
      const key = 'test:object';
      const value = { name: 'John', age: 30, active: true };

      const setResult = await cacheService.set(key, value);
      expect(setResult).toBe(true);

      const getResult = await cacheService.get<typeof value>(key);
      expect(getResult).toEqual(value);
    });

    test('should return null for non-existent keys', async () => {
      const getResult = await cacheService.get('nonexistent:key');
      expect(getResult).toBeNull();
    });

    test('should check if key exists', async () => {
      const key = 'test:exists';

      const existsBefore = await cacheService.exists(key);
      expect(existsBefore).toBe(false);

      await cacheService.set(key, 'value');

      const existsAfter = await cacheService.exists(key);
      expect(existsAfter).toBe(true);
    });

    test('should delete keys', async () => {
      const key = 'test:delete';

      await cacheService.set(key, 'value');
      const existsAfterSet = await cacheService.exists(key);
      expect(existsAfterSet).toBe(true);

      const deleteResult = await cacheService.delete(key);
      expect(deleteResult).toBe(true);

      const existsAfterDelete = await cacheService.exists(key);
      expect(existsAfterDelete).toBe(false);
    });
  });

  describe('TTL (Time to Live) Operations', () => {
    test('should set TTL for cache entries', async () => {
      const key = 'test:ttl';
      const value = 'temporary data';
      const ttl = 2; // 2 seconds

      const setResult = await cacheService.set(key, value, { ttl });
      expect(setResult).toBe(true);

      const getResultBefore = await cacheService.get(key);
      expect(getResultBefore).toBe(value);

      // Wait for TTL to expire
      await new Promise(resolve => setTimeout(resolve, 2500));

      const getResultAfter = await cacheService.get(key);
      expect(getResultAfter).toBeNull();
    });

    test('should get TTL for keys', async () => {
      const key = 'test:getttl';

      const setResult = await cacheService.set(key, 'value', { ttl: 10 });
      expect(setResult).toBe(true);

      const ttl = await cacheService.getTTL(key);
      expect(ttl).toBeLessThanOrEqual(10);
      expect(ttl).toBeGreaterThan(0);
    });

    test('should set expiration time', async () => {
      const key = 'test:expire';
      await cacheService.set(key, 'value');

      const expireResult = await cacheService.expire(key, 5);
      expect(expireResult).toBe(true);

      const ttl = await cacheService.getTTL(key);
      expect(ttl).toBeLessThanOrEqual(5);
    });
  });

  describe('Pattern Operations', () => {
    test('should delete keys by pattern', async () => {
      const keys = ['test:pattern:1', 'test:pattern:2', 'test:pattern:3', 'test:other:1'];

      // Set multiple keys
      for (const key of keys) {
        await cacheService.set(key, 'value');
      }

      // Delete pattern
      const deletedCount = await cacheService.deletePattern('test:pattern:*');
      expect(deletedCount).toBe(3);

      // Verify remaining key still exists
      const remainingExists = await cacheService.exists('test:other:1');
      expect(remainingExists).toBe(true);
    });
  });

  describe('User Session Cache Operations', () => {
    test('should manage user sessions', async () => {
      const userId = 'user123';
      const sessionId = 'session456';
      const sessionData = {
        messages: [{ role: 'user', content: 'Hello' }],
        model: 'claude-3-5-sonnet-20241022',
        createdAt: new Date()
      };

      // Set user session
      const setResult = await cacheService.setUserSession(userId, sessionId, sessionData);
      expect(setResult).toBe(true);

      // Get user session
      const getResult = await cacheService.getUserSession(userId, sessionId);
      expect(getResult).toEqual(sessionData);

      // Delete user session
      const deleteResult = await cacheService.deleteUserSession(userId, sessionId);
      expect(deleteResult).toBe(true);

      // Verify deleted
      const getAfterDelete = await cacheService.getUserSession(userId, sessionId);
      expect(getAfterDelete).toBeNull();
    });

    test('should clear all user sessions', async () => {
      const userId = 'user123';
      const sessions = ['sess1', 'sess2', 'sess3'];

      // Set multiple sessions
      for (const sessionId of sessions) {
        await cacheService.setUserSession(userId, sessionId, { id: sessionId });
      }

      // Clear all sessions
      const clearedCount = await cacheService.clearUserSessions(userId);
      expect(clearedCount).toBe(3);

      // Verify all cleared
      for (const sessionId of sessions) {
        const exists = await cacheService.exists(`session:${userId}:${sessionId}`);
        expect(exists).toBe(false);
      }
    });
  });

  describe('User Data Cache Operations', () => {
    test('should cache user data', async () => {
      const userId = 'user456';
      const userData = {
        username: 'johndoe',
        email: 'john@example.com',
        preferences: { theme: 'dark' },
        lastLogin: new Date()
      };

      // Set user data
      const setResult = await cacheService.setUserData(userId, userData);
      expect(setResult).toBe(true);

      // Get user data
      const getResult = await cacheService.getUserData(userId);
      expect(getResult).toEqual(userData);

      // Invalidate user data
      const invalidateResult = await cacheService.invalidateUserData(userId);
      expect(invalidateResult).toBe(true);

      // Verify invalidated
      const getAfterInvalidate = await cacheService.getUserData(userId);
      expect(getAfterInvalidate).toBeNull();
    });
  });

  describe('Tool Configuration Cache Operations', () => {
    test('should cache tool configurations', async () => {
      const toolId = 'file-reader';
      const config = {
        enabled: true,
        maxFileSize: '10MB',
        allowedExtensions: ['.txt', '.md', '.json'],
        parameters: {
          filePath: { type: 'string', required: true }
        }
      };

      // Set tool config
      const setResult = await cacheService.setToolConfig(toolId, config);
      expect(setResult).toBe(true);

      // Get tool config
      const getResult = await cacheService.getToolConfig(toolId);
      expect(getResult).toEqual(config);
    });
  });

  describe('Application Configuration Cache Operations', () => {
    test('should cache application config', async () => {
      const configKey = 'app:settings';
      const configValue = {
        maxUsers: 1000,
        features: {
          chatHistory: true,
          fileUploads: true,
          multiModel: true
        },
        rateLimits: {
          requests: 100,
          windowMs: 15 * 60 * 1000
        }
      };

      // Set app config
      const setResult = await cacheService.setAppConfig(configKey, configValue);
      expect(setResult).toBe(true);

      // Get app config
      const getResult = await cacheService.getAppConfig(configKey);
      expect(getResult).toEqual(configValue);

      // Get all app config
      const allConfig = await cacheService.getAllAppConfig();
      expect(allConfig).toHaveProperty(configKey);
    });

    test('should clear application config', async () => {
      const keys = ['config1', 'config2', 'config3'];

      // Set multiple configs
      for (const key of keys) {
        await cacheService.setAppConfig(key, { value: key });
      }

      // Clear all config
      const clearResult = await cacheService.clearAppConfig();
      expect(clearResult).toBe(3);

      // Verify cleared
      for (const key of keys) {
        const exists = await cacheService.exists(`config:${key}`);
        expect(exists).toBe(false);
      }
    });
  });

  describe('Stats Cache Operations', () => {
    test('should manage statistics data', async () => {
      const statsKey = 'user:activity';
      const stats = {
        totalMessages: 150,
        sessionCount: 5,
        averageSessionLength: 25.5,
        lastActivity: new Date()
      };

      // Set stats
      const setResult = await cacheService.setStats(statsKey, stats);
      expect(setResult).toBe(true);

      // Get stats
      const getResult = await cacheService.getStats(statsKey);
      expect(getResult).toEqual(stats);
    });

    test('should increment statistics counters', async () => {
      const counterKey = 'api:calls';
      const field = 'total';

      // Get initial counter
      let counter = await cacheService.getStatsCounter(counterKey, field);
      expect(counter).toBe(0);

      // Increment counter
      const incrementResult = await cacheService.incrementStats(counterKey, field, 5);
      expect(incrementResult).toBe(true);

      // Get updated counter
      counter = await cacheService.getStatsCounter(counterKey, field);
      expect(counter).toBe(5);

      // Increment again
      await cacheService.incrementStats(counterKey, field, 3);
      counter = await cacheService.getStatsCounter(counterKey, field);
      expect(counter).toBe(8);
    });
  });

  describe('Batch Operations', () => {
    test('should set multiple values', async () => {
      const data = {
        'batch:key1': { value: 'value1', ttl: 300 },
        'batch:key2': { value: { nested: 'object' }, ttl: 600 },
        'batch:key3': { value: 'value3' } // No TTL
      };

      const setResult = await cacheService.setMultiple(data);
      expect(setResult).toBe(true);

      // Verify all keys were set
      const getResults = await cacheService.getMultiple(['batch:key1', 'batch:key2', 'batch:key3']);

      expect(getResults['batch:key1']).toBe('value1');
      expect(getResults['batch:key2']).toEqual({ nested: 'object' });
      expect(getResults['batch:key3']).toBe('value3');
    });
  });

  describe('Health and Monitoring', () => {
    test('should ping cache service', async () => {
      const pingResult = await cacheService.ping();
      expect(pingResult).toBe(true);
    });

    test('should get cache information', async () => {
      const info = await cacheService.getCacheInfo();
      expect(info).toHaveProperty('available', true);
    });
  });

  describe('Performance and Edge Cases', () => {
    test('should handle large objects', async () => {
      const key = 'test:large';
      const largeObject = Array.from({ length: 1000 }, (_, i) => ({
        id: i,
        data: 'x'.repeat(100), // 100 characters per item
        timestamp: new Date()
      }));

      const setResult = await cacheService.set(key, largeObject);
      expect(setResult).toBe(true);

      const getResult = await cacheService.get(key);
      expect(getResult).toHaveLength(1000);
      expect(getResult![0]).toHaveProperty('data');
    });

    test('should handle special characters in keys', async () => {
      const specialKeys = [
        'test:key-with-dashes',
        'test:key with spaces',
        'test:key/with/slashes',
        'test:key:with:colons:more:colons'
      ];

      for (const key of specialKeys) {
        await cacheService.set(key, 'value');
        const result = await cacheService.get(key);
        expect(result).toBe('value');
        await cacheService.delete(key);
      }
    });

    test('should handle concurrent operations', async () => {
      const promises = [];

      // Create 100 concurrent set operations
      for (let i = 0; i < 100; i++) {
        promises.push(cacheService.set(`concurrent:key${i}`, `value${i}`));
      }

      const results = await Promise.all(promises);
      const successCount = results.filter(result => result === true).length;
      expect(successCount).toBe(100);

      // Verify all keys were set
      const getPromises = [];
      for (let i = 0; i < 100; i++) {
        getPromises.push(cacheService.get(`concurrent:key${i}`));
      }

      const getResults = await Promise.all(getPromises);
      const validResults = getResults.filter(result => result !== null).length;
      expect(validResults).toBe(100);
    });
  });
});
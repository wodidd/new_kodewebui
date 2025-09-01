// MongoDB Initialization Script for KodeWebUI
// This script runs when the MongoDB container starts for the first time

// Switch to kodewebui database
db = db.getSiblingDB('kodewebui');

print('🌱 初始化 KodeWebUI 数据库...');

// Create application user
db.createUser({
  user: 'kodewebui_user',
  pwd: 'your-strong-mongodb-password-here',
  roles: [
    {
      role: 'readWrite',
      db: 'kodewebui'
    }
  ]
});

print('✅ 数据库用户创建完成');

// Create indexes for better performance
print('📊 创建数据库索引...');

// Users collection indexes
db.users.createIndex({ "email": 1 }, { unique: true });
db.users.createIndex({ "username": 1 }, { unique: true });
db.users.createIndex({ "createdAt": 1 });

// Sessions collection indexes
db.sessions.createIndex({ "userId": 1 });
db.sessions.createIndex({ "expiresAt": 1 }, { expireAfterSeconds: 0 });

// Chat sessions collection indexes
db.chat_sessions.createIndex({ "userId": 1 });
db.chat_sessions.createIndex({ "createdAt": -1 });
db.chat_sessions.createIndex({ "updatedAt": -1 });

// Messages collection indexes
db.messages.createIndex({ "sessionId": 1 });
db.messages.createIndex({ "createdAt": -1 });
db.messages.createIndex({ "userId": 1 });

// MCP tools collection indexes
db.mcp_tools.createIndex({ "name": 1 }, { unique: true });
db.mcp_tools.createIndex({ "category": 1 });
db.mcp_tools.createIndex({ "enabled": 1 });

// File storage indexes
db.files.createIndex({ "userId": 1 });
db.files.createIndex({ "uploadDate": -1 });
db.files.createIndex({ "filename": 1 });

// Tool executions indexes
db.tool_executions.createIndex({ "userId": 1 });
db.tool_executions.createIndex({ "toolId": 1 });
db.tool_executions.createIndex({ "createdAt": -1 });
db.tool_executions.createIndex({ "status": 1 });

// System logs indexes
db.system_logs.createIndex({ "timestamp": -1 });
db.system_logs.createIndex({ "level": 1 });
db.system_logs.createIndex({ "component": 1 });

// Create system configuration collection
db.system_config.insertOne({
  "_id": "version",
  "value": "1.0.0",
  "description": "KodeWebUI 系统版本",
  "createdAt": new Date()
});

db.system_config.insertOne({
  "_id": "features",
  "value": {
    "mcp_enabled": true,
    "websocket_enabled": true,
    "file_upload_enabled": true,
    "rate_limiting_enabled": true
  },
  "description": "系统功能配置",
  "createdAt": new Date()
});

print('✅ 数据库索引创建完成');
print('✅ 系统配置初始化完成');

// Create initial system health check data
db.health_checks.insertOne({
  "_id": "startup_check",
  "status": "healthy",
  "timestamp": new Date(),
  "components": {
    "database": "healthy",
    "cache": "pending",
    "app_servers": "pending"
  }
});

print('✅ 健康检查数据初始化完成');
print('🎉 KodeWebUI 数据库初始化成功！');

// Show created collections
print('\n📋 创建的集合:');
db.listCollectionNames().forEach(collection => {
  const count = db[collection].count();
  print(`  - ${collection}: ${count} 条记录`);
});

print('\n🔐 请务必在生产环境中更改默认密码！');
print('📖 初始化脚本执行完成');
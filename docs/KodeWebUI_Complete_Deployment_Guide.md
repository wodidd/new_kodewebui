
# KodeWebUI 完整部署指南

## 目录

- [1. 系统概述](#1-系统概述)
  - [1.1 项目介绍](#11-项目介绍)
  - [1.2 技术栈](#12-技术栈)
  - [1.3 架构说明](#13-架构说明)
  - [1.4 主要特性](#14-主要特性)
- [2. 环境准备](#2-环境准备)
  - [2.1 系统要求](#21-系统要求)
  - [2.2 前置依赖](#22-前置依赖)
  - [2.3 环境变量配置](#23-环境变量配置)
- [3. 快速开始](#3-快速开始)
  - [3.1 开发环境启动](#31-开发环境启动)
  - [3.2 生产环境部署](#32-生产环境部署)
- [4. 详细部署](#4-详细部署)
  - [4.1 代码获取](#41-代码获取)
  - [4.2 依赖安装](#42-依赖安装)
  - [4.3 配置管理](#43-配置管理)
- [5. Docker部署](#5-docker部署)
  - [5.1 使用Docker Compose](#51-使用docker-compose)
  - [5.2 容器配置](#52-容器配置)
  - [5.3 网络和卷管理](#53-网络和卷管理)
- [6. 生产运维](#6-生产运维)
  - [6.1 监控](#61-监控)
  - [6.2 日志管理](#62-日志管理)
  - [6.3 备份恢复](#63-备份恢复)
- [7. 测试验证](#7-测试验证)
  - [7.1 部署验证脚本](#71-部署验证脚本)
  - [7.2 健康检查](#72-健康检查)
- [8. 故障排除](#8-故障排除)
  - [8.1 常见问题](#81-常见问题)
  - [8.2 解决方案](#82-解决方案)
- [9. 维护指南](#9-维护指南)
  - [9.1 软件更新](#91-软件更新)
  - [9.2 数据迁移](#92-数据迁移)
  - [9.3 安全补丁](#93-安全补丁)

---

## 1. 系统概述

### 1.1 项目介绍

KodeWebUI 是现代化的 Web 应用平台，提供完整的后端 API、前端界面和容器化部署解决方案。它采用了先进的架构设计和最佳实践，支持高并发、实时通信、安全认证等企业级特性。

### 1.2 技术栈

| 组件 | 技术栈 |
|------|---------|
| **前端 (Frontend)** | React 18 + TypeScript + Vite + Tailwind CSS + Zustand |
| **后端 (Backend)** | Node.js + Express + TypeScript + MongoDB + Redis |
| **数据库 (Database)** | MongoDB 7 (文档数据库) + Redis (缓存) |
| **部署 (Deployment)** | Docker + Docker Compose + Nginx (反向代理) |
| **认证 (Authentication)** | JWT + OAuth2 + Google/GitHub 集成 |
| **监控 (Monitoring)** | Prometheus + Winston 日志系统 |
| **测试 (Testing)** | Jest + Playwright + E2E 测试 |
| **构建工具** | Turbo Monorepo + TypeScript |

### 1.3 架构说明

```mermaid
graph TB
    Client[前端客户端<br/>React + TypeScript] --> Nginx[Nginx 反向代理<br/>端口 80/443]
    Nginx --> Frontend[前端应用<br/>Vite + React]
    Nginx --> Backend[后端 API<br/>Express + TypeScript]

    Backend --> Auth[JWT 认证服务<br/>用户验证]
    Backend --> Chat[聊天服务<br/>实时通信]
    Backend --> Tool[工具服务<br/>AI 工具集成]
    Backend --> File[文件服务<br/>上传下载]
    Backend --> MongoDB[(MongoDB<br/>主数据库)]
    Backend --> Redis[(Redis<br/>缓存会话)]
```

**架构特点：**
- **微服务架构**：前后端分离，提高可维护性
- **容器化部署**：Docker 化便于部署和扩展
- **安全认证**：多层安全防护机制
- **高可用性**：负载均衡、健康检查、自动重启
- **可监控性**：全面的监控和日志系统

### 1.4 主要特性

✅ **现代化前端界面**
- 响应式设计，支持多种设备
- 实时聊天和互动体验
- 工具执行进度显示
- 主题切换和个性化设置

✅ **安全认证系统**
- JWT Token 认证
- OAuth2 第三方登录
- 角色权限管理
--Brute Force 防护

✅ **数据存储和缓存**
- MongoDB 文档数据库
- Redis 缓存优化性能
- 文件上传和存储
- 数据加密和备份

✅ **微服务架构**
- API 网关和统一入口
- 服务发现和注册
- 事件驱动架构
- Message Queue 支持

## 2. 环境准备

### 2.1 系统要求

#### 最低系统要求
```
操作系统：Ubuntu 18.04+ / CentOS 7+ / macOS 11+ / Windows 10+
CPU：1 核 / 1 vCPU
内存：2 GB
存储：10 GB 可用空间
网络：稳定的网络连接
```

#### 推荐系统要求
```
操作系统：Ubuntu 20.04+ / CentOS 8+ / macOS 12+ / Windows 11+
CPU：2 核 / 2 vCPU
内存：4 GB+
存储：20 GB SSD 存储
网络：专线网络连接
```

### 2.2 前置依赖

#### Docker 环境
```bash
# 检查 Docker 版本
docker --version
# 要求：20.10+

# 检查 Docker Compose 版本
docker-compose --version
# 要求：v2.0+ 或 v1.27+
```

#### 如果没有 Docker，需要手动安装：

**Ubuntu/Debian：**
```bash
# 更新包索引
sudo apt update

# 安装 Docker
sudo apt install docker.io docker-compose

# 启动 Docker 服务
sudo systemctl start docker
sudo systemctl enable docker

# 添加用户到 docker 组（可选）
sudo usermod -aG docker $USER
```

### 2.3 环境变量配置

创建环境文件模板：

```bash
# 复制环境变量模板
cp packages/backend/.env.example packages/backend/.env
```

#### 必需的环境变量：

```bash
# 数据库配置
MONGODB_URI=mongodb://localhost:27017/kodewebui
MONGODB_USER=kodewebui_user
MONGODB_PASSWORD=your_secure_password

# JWT 配置（生产环境必须修改！）
JWT_SECRET_KEY=your-super-secret-jwt-key-change-this-in-production
JWT_REFRESH_SECRET_KEY=your-refresh-secret-key-change-this-too

# Redis 配置
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=your_redis_password
```

## 3. 快速开始

### 3.1 开发环境启动

#### 步骤1：克隆代码库
```bash
git clone https://github.com/your-org/kodewebui.git
cd kodewebui
```

#### 步骤2：安装依赖
```bash
# 安装根目录依赖
npm install

# 安装所有 workspace 依赖
npm run install:all
```

#### 步骤3：配置开发环境
```bash
# 复制并编辑环境变量
cp packages/backend/.env.example packages/backend/.env
cp packages/backend/.env.example packages/backend/.env.development

# 编辑环境变量文件，设置数据库连接等
vim packages/backend/.env.development
```

#### 步骤4：启动数据库服务
```bash
# 使用 Docker 启动数据库
docker run --name mongodb-dev -d -p 27017:27017 mongo:7-jammy
docker run --name redis-dev -d -p 6379:6379 redis:7-alpine
```

#### 步骤5：启动开发服务器
```bash
# 同时启动前端和后端开发服务器
npm run dev

# 或者分别启动
npm run dev:backend  # 在一个终端中
npm run dev:frontend # 在另一个终端中
```

#### 步骤6：验证安装
```bash
# 打开浏览器访问前端
open http://localhost:3000

# 检查后端 API
curl http://localhost:3000/api/health
```

### 3.2 生产环境部署

#### 使用 Docker Compose（推荐）
```bash
# 克隆代码库
git clone https://github.com/your-org/kodewebui.git
cd kodewebui

# 配置环境变量
cp packages/backend/.env.example packages/backend/.env.production

# 修改环境变量文件中的敏感信息
nano packages/backend/.env.production

# 启动所有服务
docker-compose up -d

# 检查服务状态
docker-compose ps

# 查看日志
docker-compose logs -f
```

#### 手动部署
```bash
# 1. 安装 Node.js 16+
# 2. 安装 MongoDB 和 Redis
# 3. 克隆仓库并安装依赖
# 4. 构建前端
# 5. 启动后端服务
```

## 4. 详细部署

### 4.1 代码获取

#### 选项1：从 GitHub 克隆
```bash
# HTTPS 方式
git clone https://github.com/your-org/kodewebui.git

# SSH 方式（如果配置了 SSH 密钥）
git clone git@github.com:your-org/kodewebui.git

# 进入项目目录
cd kodewebui

# 切换到指定标签（生产建议使用标签而不是主分支）
git checkout tags/v1.0.0
```

#### 选项2：下载 ZIP 包
```bash
# 下载 ZIP 包
wget https://github.com/your-org/kodewebui/archive/refs/tags/v1.0.0.zip

# 解压
unzip v1.0.0.zip
cd kodewebui-1.0.0
```

### 4.2 依赖安装

#### 生产环境依赖安装
```bash
# 安装根目录依赖（包含 Turbo 和共享依赖）
npm ci --production=false

# 构建共享库
npm run build:shared

# 安装前端依赖
cd packages/frontend
npm ci --production=false

# 安装后端依赖
cd ../backend
npm ci --production=false
```

#### 开发环境依赖安装
```bash
# 安装所有依赖（包括开发工具）
npm install

# 或者使用 Turbo 来安装所有工作区
npx turbo install
```

### 4.3 配置管理

#### 数据库初始化
```bash
# 启动 MongoDB 服务
docker run --name kodewebui-mongodb -d \
  -e MONGO_INITDB_ROOT_USERNAME=kodewebui_admin \
  -e MONGO_INITDB_ROOT_PASSWORD=your_secure_admin_password \
  -e MONGO_INITDB_DATABASE=kodewebui \
  -v mongodb_data:/data/db \
  mongo:7-jammy --auth --bind_ip_all

# 创建应用用户
docker exec -it kodewebui-mongodb mongosh admin -u kodewebui_admin -p
```

#### 文件上传目录
```bash
# 创建上传目录
mkdir -p packages/backend/uploads

# 设置权限
chmod 755 packages/backend/uploads
```

#### SSL 证书配置
```bash
# 创建 SSL 目录
mkdir -p ssl/certificates

# 生成自签名证书（开发环境）
openssl req -x509 -newkey rsa:4096 \
  -keyout ssl/certificates/key.pem \
  -out ssl/certificates/cert.pem \
  -days 365 -nodes
```

## 5. Docker部署

### 5.1 使用Docker Compose

#### 生产环境部署流程
```bash
# 0. 准备环境变量文件
cp packages/backend/.env.example packages/backend/.env.production

# 编辑生产环境配置
nano packages/backend/.env.production

# 1. 验证配置文件
docker/scripts/validate-env.sh

# 2. 构建和启动服务
docker-compose up -d --build

# 3. 等待所有服务就绪
docker-compose ps
sleep 30

# 4. 运行健康检查
docker/scripts/health-check.sh

# 5. 验证部署
curl -k https://your-domain.com/api/health
```

#### 服务启动顺序
1. **数据库服务** (MongoDB, Redis) - 最先启动
2. **后端服务** (Node.js API) - 依赖数据库
3. **前端服务** (React) - 依赖后端
4. **反向代理** (Nginx) - 依赖前后端

### 5.2 容器配置

#### 自定义 Docker Compose 配置
```yaml
# docker-compose.override.yml 示例
version: '3.8'
services:
  backend:
    environment:
      - NODE_ENV=production
      - LOG_LEVEL=warn
    volumes:
      - ./logs:/app/logs
      - ./backups:/app/backups
    networks:
      - monitoring
```

#### 资源限制设置
```yaml
services:
  backend:
    deploy:
      resources:
        limits:
          cpus: '1.0'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M
```

### 5.3 网络和卷管理

#### 网络配置
```yaml
networks:
  kodewebui-network:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/16
          gateway: 172.20.0.1
  monitoring:
    driver: bridge
```

#### 持久化卷配置
```yaml
volumes:
  mongodb_data:
    driver: local
    driver_opts:
      type: none
      o: bind
      device: /data/kodewebui/mongodb
  redis_data:
    driver: local
  nginx_logs:
    driver: local
  backend_logs:
    driver: local
  frontend_cache:
    driver: local
```

## 6. 生产运维

### 6.1 监控

#### 监控指标收集
```bash
# 修改 docker-compose.yml 启用监控
sed -i 's/# prometheus:/prometheus:/g' docker-compose.yml

# 重启服务
docker-compose up -d

# 访问监控界面
open http://localhost:9090
```

#### 应用指标暴露
```yaml
# 在 docker-compose.yml 中添加
  backend:
    environment:
      - METRICS_ENABLED=true
    ports:
      - "9090:9090"
```

### 6.2 日志管理

#### 日志轮转配置
```bash
# 使用 Docker 日志轮转
docker run --log-opt max-size=50m --log-opt max-file=3

# 自定义日志配置
docker-compose logs --tail=100 -f backend
```

#### 集中日志收集
```yaml
# 添加 Fluentd 服务
  fluentd:
    image: fluent/fluentd:latest
    volumes:
      - ./fluent.conf:/fluentd/etc/fluent.conf:ro
      - nginx_logs:/var/log/nginx:ro
      - backend_logs:/app/logs:ro
```

### 6.3 备份恢复

#### 数据库备份脚本
```bash
#!/bin/bash
# docker/scripts/database-backup.sh

BACKUP_DIR="./backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="$BACKUP_DIR/kodewebui_backup_$TIMESTAMP.gz"

# 创建备份目录
mkdir -p $BACKUP_DIR

# Docker 容器内备份
docker exec kodewebui-mongodb mongodump \
  --db kodewebui \
  --out /data/backup_data \
  --gzip

# 复制到宿主机
docker cp kodewebui-mongodb:/data/backup_data $BACKUP_FILE

# 清理容器内临时文件
docker exec kodewebui-mongodb rm -rf /data/backup_data
```

#### 自动备份调度
```bash
# 添加到 crontab
echo "0 2 * * * /path/to/project/docker/scripts/database-backup-restore.sh --backup" >> /etc/crontab

# 监控备份状态
docker/scripts/backup.sh --status
```

## 7. 测试验证

### 7.1 部署验证脚本

#### 完整的端到端测试脚本
```bash
#!/bin/bash
# docker/scripts/end-to-end-health-check.sh

echo "=== KodeWebUI 端到端健康检查 ==="

# 1. 检查 Docker 服务状态
echo "1. 检查容器状态..."
docker-compose ps

# 2. 检查网络连通性
echo "2. 检查网络连通性..."
docker-compose exec backend curl -f -s http://localhost:3000/health > /dev/null
if [ $? -eq 0 ]; then
    echo "✓ 前端服务可达"
else
    echo "✗ 前端服务不可达"
fi

# 3. 验证 API 端点
echo "3. 验证 API 端点..."
API_ENDPOINTS=(
    "/api/health"
    "/api/auth/status"
    "/api/chat/sessions"
)

for endpoint in "${API_ENDPOINTS[@]}"; do
    RESPONSE=$(curl -f -s -w "%{http_code}" "http://localhost:3000$endpoint" -o /dev/null)
    if [ "$RESPONSE" = "200" ]; then
        echo "✓ $endpoint 返回正常"
    elif [ "$RESPONSE" = "401" ]; then
        echo "~ $endpoint 需要认证（正常）"
    else
        echo "✗ $endpoint 返回 $RESPONSE"
    fi
done

# 4. 检查数据库连接
echo "4. 检查数据库连接..."
docker-compose exec backend node -e "
const mongoose = require('mongoose');
const redis = require('redis');

async function check() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✓ MongoDB 连接成功');
    await mongoose.disconnect();
  } catch (e) {
    console.log('✗ MongoDB 连接失败:', e.message);
  }
}
check();
" 2>/dev/null

# 5. 性能压力测试
echo "5. 运行性能压力测试..."
ab -n 1000 -c 10 http://localhost/api/health

echo "=== 检查完成 ==="
```

### 7.2 健康检查

#### Kubernetes 健康检查探针
```yaml
# deployment.yaml
livenessProbe:
  httpGet:
    path: /api/health
    port: 3000
  initialDelaySeconds: 60
  periodSeconds: 30
  timeoutSeconds: 5
  failureThreshold: 3

readinessProbe:
  httpGet:
    path: /api/health
    port: 3000
  initialDelaySeconds: 30
  periodSeconds: 5
  timeoutSeconds: 3
  failureThreshold: 2
```

#### 自定义健康检查端点
```typescript
// backend/src/routes/healthRoutes.ts
import express from 'express';
import mongoose from 'mongoose';
import { createClient } from 'redis';

const router = express.Router();

router.get('/health', async (req, res) => {
  const health = {
    status: 'ok',
    timestamp: new Date(),
    services: {
      mongodb: false,
      redis: false,
      diskUsage: null
    }
  };

  try {
    await mongoose.connection.db.admin().ping();
    health.services.mongodb = true;
  } catch (error) {
    health.status = 'error';
  }

  try {
    const redis = createClient();
    await redis.connect();
    await redis.quit();
    health.services.redis = true;
  } catch (error) {
    health.status = 'error';
  }

  // 检查磁盘使用率
  health.services.diskUsage = await getDiskUsage();

  const statusCode = health.status === 'ok' ? 200 : 503;
  res.status(statusCode).json(health);
});

export default router;
```

## 8. 故障排除

### 8.1 常见问题

#### 问题1：容器启动失败
**症状：**
```
ERROR: Service 'backend' failed to build: build path /path/to/project/packages/backend either does not exist, is not accessible, or is not a valid URL
```

**解决方法：**
```bash
# 1. 检查文件路径
ls -la packages/backend

# 2. 检查权限
chmod +x packages/backend/Dockerfile

# 3. 重新构建
docker-compose build --no-cache backend
```

#### 问题2：数据库连接失败
**症状：**
```
MongoNetworkError: failed to connect to server at mongodb:27017
```

**解决方法：**
```bash
# 1. 检查 MongoDB 容器状态
docker-compose ps mongodb

# 2. 检查网络连接
docker-compose exec backend nslookup mongodb

# 3. 检查日志
docker-compose logs mongodb

# 4. 重启数据库服务
docker-compose restart mongodb
```

#### 问题3：前端构建失败
**症状：**
```
Module not found: Can't resolve '@kodewebui/shared'
```

**解决方法：**
```bash
# 1. 清理依赖
rm -rf node_modules packages/*/node_modules

# 2. 重新安装
npm install

# 3. 构建共享库
cd packages/shared
npm run build
```

### 8.2 解决方案

#### 紧急停止和清理
```bash
# 停止所有服务
docker-compose down --volumes --remove-orphans

# 清理未使用的资源
docker system prune -af

# 重新启动
docker-compose up -d
```

#### 日志诊断命令
```bash
# 查看特定服务详细日志
docker-compose logs backend --tail 200 --timestamps

# 实时监控日志
docker-compose logs -f --tail 50

# 过滤错误日志
docker-compose logs | grep -i error

# 按时间范围查看
docker-compose logs --since "2024-01-01T00:00:00" --until "2024-01-02T00:00:00"
```

#### 性能调优
```bash
# 检查资源使用
docker stats

# 内存使用分析
docker-compose exec backend node --inspect

# 数据库性能监控
docker-compose exec backend node -e "
require('mongoose').connect(process.env.MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));
"
```

## 9. 维护指南

### 9.1 软件更新

#### 应用更新流程
```bash
# 1. 备份当前状态
docker/scripts/database-backup-restore.sh --backup

# 2. 拉取最新代码
git pull origin main

# 3. 检查变更
git log --oneline --since "1 week ago"

# 4. 更新依赖
npm update

# 5. 构建新镜像
docker-compose build --no-cache

# 6. 滚动更新
docker-compose up -d --scale backend=2
docker-compose up -d --scale backend=1

# 7. 清理旧镜像
docker image prune -f
```

#### 回滚策略
```bash
# 1. 查看容器历史
docker ps -a

# 2. 回滚特定容器
docker-compose up -d --no-deps backend

# 3. 验证回滚
docker-compose logs --tail 100 backend

# 4. 清理失败容器
docker container prune -f
```

### 9.2 数据迁移

#### 大版本升级
```bash
# 创建迁移脚本
cat > packages/backend/scripts/data-migration-v2.js << 'EOF'
const mongoose = require('mongoose');

// 数据迁移逻辑
async function migrate() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    // 示例迁移：添加新字段
    const result = await mongoose.connection.db
      .collection('users')
      .updateMany(
        { version: { $exists: false } },
        { $set: { version: '2.0', migratedAt: new Date() } }
      );

    console.log(`Migrated ${result.modifiedCount} users`);

  } catch (error) {
    console.error('Migration failed:', error);
  } finally {
    await mongoose.disconnect();
  }
}

migrate();
EOF

# 运行迁移
docker-compose exec backend node scripts/data-migration-v2.js
```

#### 数据库升级
```bash
# MongoDB 升级路径
# 4.2 -> 5.0 -> 6.0 -> 7.0

# 使用中间镜像升级
docker run --name mongo-upgrade \
  -v kodewebui_mongodb_data:/data/db \
  mongo:5.0 \
  mongod --dbpath /data/db --upgrade

# 启动新版本
docker-compose up -d mongodb
```

### 9.3 安全补丁

#### 定期安全更新
```bash
# 设置自动更新
echo "0 3 * * 0 docker/scripts/security-update.sh" >> /etc/crontab

# 安全更新脚本
cat > docker/scripts/security-update.sh << 'EOF'
#!/bin/bash

echo "=== 安全更新检查 $(date) ==="

# 更新系统包
apt update && apt upgrade -y

# 更新 Docker 镜像
docker pull mongo:7-jammy
docker pull redis:7-alpine
docker pull node:18-alpine

# 重新构建应用镜像
docker-compose build --no-cache

# 检查漏洞
docker run --rm \
  -v /var/run/docker.sock:/var/run/docker.sock \
  clair/clair-scanner \
  --ip localhost \
  kodewebui/backend:latest

# 发送通知
curl -X POST -H 'Content-type: application/json' \
  --data '{"text":"安全更新完成"}' \
  $WEBHOOK_URL
EOF

chmod +x docker/scripts/security-update.sh
```

---

## 结语

恭喜您成功完成了 KodeWebUI 的部署！这个全面的部署指南涵盖了从环境准备到生产运维的所有关键环节。通过遵循本文档，您可以：

✅ 快速入门开发环境
✅ 安全部署生产系统
✅ 实施有效的监控和维护策略
✅ 解决常见的部署问题
✅ 保持系统的安全和稳定

### 后续步骤

1. **生产上线清单**
   - [ ] 设置域名和 SSL 证书
   - [ ] 配置防火墙和安全组
   - [ ] 部署监控和告警系统
   - [ ] 设置自动备份策略
   - [ ] 配置日志聚合系统

2. **文档和培训**
   - [ ] 创建用户操作手册
   - [ ] 培训维护团队
   - [ ] 建立应急响应流程
   - [ ] 制定持续改进计划

3. **持续优化**
   - [ ] 性能监控和调优
   - [ ] 定期安全评估
   - [ ] 依赖更新和漏洞修复
   - [ ] 扩展性和
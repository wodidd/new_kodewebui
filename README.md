# KodeWebUI 🔗🤖

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Docker](https://img.shields.io/badge/Docker-Ready-blue.svg)](https://www.docker.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Ready-green.svg)](https://www.mongodb.com/)
[![Redis](https://img.shields.io/badge/Redis-Ready-red.svg)](https://redis.io/)

> 🚀 **一款强大的开源AI工具集成平台** - 将多种AI模型和工具整合在一个现代化的Web界面中，提供流畅的用户体验和强大的后端处理能力。

## ✨ 主要特性

### 🔄 智能工具集成
- **多模型支持**: 集成Claude、GPT、自定义AI模型
- **插件生态**: 支持MCP（Model Context Protocol）插件系统
- **工具权限**: 精细化的工具访问控制和安全管理

### 🌐 现代化前端体验
- **响应式设计**: 支持桌面和移动端完美展示
- **实时通信**: WebSocket支持实时数据流
- **主题切换**: 明亮/暗色主题无缝切换

### ⚙️ 高性能后端架构
- **微服务设计**: 前后端分离的高可扩展架构
- **缓存优化**: Redis缓存提升性能
- **异步处理**: 高效的任务队列和管理

### 🚀 生产级部署
- **Docker容器化**: 一键部署到任何环境
- **监控告警**: 完整的健康检查和日志系统
- **自动备份**: 数据安全性和灾难恢复

## 🏗️ 系统架构

```mermaid
graph TB
    A[前端 React + TypeScript] --> B[Nginx代理]
    B --> C[后端 Express API]
    B --> D[WebSocket服务]

    C --> E[(MongoDB 主库)]
    C --> F[(Redis 缓存)]
    C --> G[AI服务集成]

    D --> H[实时工具执行]
    D --> I[实时推送]
```

## 📋 技术栈

### 前端
- **React 18** - 用户界面框架
- **TypeScript** - 类型安全
- **Tailwind CSS** - 实用优先的CSS框架
- **Socket.io-client** - 实时通信

### 后端
- **Node.js + Express** - 高性能Web服务器
- **TypeScript** - 企业级类型安全
- **MongoDB** - NoSQL数据库
- **Redis** - 内存数据存储

### DevOps
- **Docker + Compose** - 容器化部署
- **Nginx** - 反向代理和负载均衡
- **Jest** - 单元测试和集成测试
- **ESLint + Prettier** - 代码质量保证

## 🚀 快速开始

### 环境要求
- **Node.js** >= 16
- **Docker** >= 18.06
- **Docker Compose** >= 1.22

### 本地开发

1. **克隆项目**
   ```bash
   git clone https://github.com/your-username/kodewebui.git
   cd kodewebui
   ```

2. **安装依赖**
   ```bash
   # 使用工作区管理器安装所有依赖
   npm install
   ```

3. **环境配置**
   ```bash
   # 复制环境配置
   cp packages/backend/.env.example packages/backend/.env.development

   # 编辑配置（设置AI API密钥等）
   nano packages/backend/.env.development
   ```

4. **启动开发环境**
   ```bash
   # 启动所有服务
   npm run dev

   # 或使用Docker
   docker-compose -f docker-compose.dev.yml up
   ```

5. **访问应用**
   - 前端: http://localhost:3000
   - 后端API: http://localhost:4000
   - API文档: http://localhost:4000/api/docs

## 🐳 Docker 部署

### 一键部署（推荐）
```bash
# 克隆项目
git clone https://github.com/your-username/kodewebui.git
cd kodewebui

# 配置环境变量（重要！）
cp packages/backend/.env.example packages/backend/.env.production
nano packages/backend/.env.production

# 一键部署
./docker/scripts/deploy.sh

# 验证部署
./docker/scripts/health-check.sh
```

### 手动部署
```bash
# 构建镜像
docker-compose build

# 启动服务
docker-compose up -d

# 查看日志
docker-compose logs -f
```

## 📁 项目结构

```
kodewebui/
├── packages/
│   ├── frontend/          # React 前端应用
│   │   ├── src/
│   │   ├── public/
│   │   └── Dockerfile
│   ├── backend/           # Express 后端服务
│   │   ├── src/
│   │   ├── Dockerfile
│   │   └── .env.example
│   └── shared/            # 共享类型和工具
├── docker/                # Docker 配置文件
├── .github/              # GitHub Actions 工作流
├── docs/                 # 详细文档
└── docker-compose.yml    # Docker 编排配置
```

## 🔧 配置说明

### 必填环境变量

```bash
# AI 服务配置
AI_API_KEY=your-ai-service-api-key
AI_API_BASE_URL=https://api.anthropic.com

# 数据库配置
MONGODB_URI=mongodb://mongodb:27017/kodewebui
REDIS_URL=redis://redis:6379

# 安全配置（生产必须更换）
JWT_SECRET_KEY=your-super-secret-jwt-key
ENCRYPTION_KEY=your-encryption-key
```

### 可选配置

更多配置选项请参考 [`packages/backend/.env.example`](packages/backend/.env.example)

## 🔒 安全注意사항

⚠️ **生产部署前必须**：
- 更换所有默认的密钥和密码
- 配置HTTPS证书
- 设置适当的防火墙规则
- 启用监控和日志记录

详细的安全配置请参考 [部署文档](docs/KodeWebUI_Complete_Deployment_Guide.md)

## 📊 性能监控

- **健康检查**: `GET /api/health`
- **指标监控**: 已集成Prometheus指标
- **日志聚合**: 支持ELK Stack集成
- **实时监控**: WebSocket连接状态监控

## 🤝 贡献指南

我们欢迎所有形式的贡献！

### 开发工作流
1. Fork 项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 创建 Pull Request

### 代码规范
- 使用 TypeScript 严格模式
- 遵循 ESLint 配置
- 编写完整的单元测试
- 更新相关文档

## 📝 文档

- [完整部署指南](docs/KodeWebUI_Complete_Deployment_Guide.md)
- [API文档](packages/backend/src/routes/README.md)
- [前端开发指南](packages/frontend/README.md)
- [贡献指南](CONTRIBUTING.md)

## 🐛 问题反馈

- 🐛 [Bug报告](https://github.com/your-username/kodewebui/issues/new?template=bug_report.md)
- 💡 [功能建议](https://github.com/your-username/kodewebui/issues/new?template=feature_request.md)
- ❓ [问题讨论](https://github.com/your-username/kodewebui/discussions)

## 📄 开源协议

本项目采用 [MIT License](LICENSE) 开源协议。

## 🙏 致谢

感谢所有贡献者，你们让 KodeWebUI 变得更好！

- React 生态系统
- Node.js 社区
- Docker 和开源社区
- 所有早期用户和反馈者

## 📞 联系我们

- 📧 Email: your-email@example.com
- 🐙 GitHub: [@your-username](https://github.com/your-username)
- 💬 Discussions: [GitHub Discussions](https://github.com/your-username/kodewebui/discussions)

---

<p align="center">
  <strong>⭐ 如果这个项目对你有帮助，请给我们一个⭐️！</strong>
</p>
#!/bin/bash

# KodeWebUI Production Deployment Script
# This script handles the complete deployment process

set -e

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if running as root or with sudo
if [[ $EUID -eq 0 ]]; then
   print_error "不要以root用户运行此脚本！请使用普通用户。"
   exit 1
fi

print_status "🚀 开始 KodeWebUI 生产环境部署..."

# Check prerequisites
print_status "检查Docker环境..."
if ! command -v docker &> /dev/null; then
    print_error "Docker 未安装！请先安装 Docker。"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    print_error "Docker Compose 未安装！请先安装 Docker Compose。"
    exit 1
fi

# Check if .env.production file exists and has required variables
print_status "验证环境配置..."
if [ ! -f "./packages/backend/.env.production" ]; then
    print_error ".env.production 文件不存在！请创建并配置环境变量。"
    exit 1
fi

# Run validation script
print_status "运行配置验证..."
if ! bash ./docker/scripts/validate-env.sh; then
    print_error "环境配置验证失败！请检查错误信息。"
    exit 1
fi

# Create necessary directories
print_status "创建数据目录..."
mkdir -p packages/backend/uploads
mkdir -p packages/backend/logs
mkdir -p docker/nginx/logs
mkdir -p docker/mongo/data

# Set proper permissions
print_status "设置文件权限..."
chmod 755 docker/scripts/*.sh
chmod 644 packages/backend/.env.production

# Pull latest images (optional)
print_status "拉取最新镜像..."
docker-compose pull --parallel

# Build custom images
print_status "构建自定义镜像..."
docker-compose build --parallel

# Stop existing containers (if running)
print_status "停止现有服务..."
docker-compose down || true

# Clean up unused images and volumes (optional)
print_status "清理Docker资源..."
docker system prune -f
docker volume prune -f

# Start services
print_status "启动服务栈..."
docker-compose up -d

# Wait for services to be healthy
print_status "等待服务启动..."
sleep 30

# Check health of all services
print_status "检查服务健康状态..."
./docker/scripts/health-check.sh

# Show deployment summary
print_success "🎉 部署完成！"
echo ""
echo "📋 服务状态:"
docker-compose ps
echo ""
echo "🌐 服务访问地址:"
echo "   - Web应用: http://localhost"
echo "   - API文档: http://localhost/api/health"
echo ""
print_warning "⚠️  重要安全提醒:"
echo "   1. 更改所有默认密码"
echo "   2. 配置HTTPS证书"
echo "   3. 设置防火墙规则"
echo "   4. 定期备份数据"
echo "   5. 监控日志和性能"
echo ""
print_success "部署脚本执行完成！"
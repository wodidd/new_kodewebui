#!/bin/bash

# KodeWebUI Start Services Script
# Starts all services in the production environment

set -e

echo "🚀 启动 KodeWebUI 生产环境服务..."

# Check if docker-compose is available
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose 未安装！"
    exit 1
fi

# Start services
echo "启动服务栈..."
docker-compose up -d

# Wait for services to start
echo "等待服务启动..."
sleep 15

# Run health check
echo "检查服务状态..."
./docker/scripts/health-check.sh

echo "✅ 服务启动完成！"
echo ""
echo "🌐 服务访问地址:"
echo "   Web应用: http://localhost"
echo "   API: http://localhost/api"
echo ""
echo "📊 查看服务状态: docker-compose ps"
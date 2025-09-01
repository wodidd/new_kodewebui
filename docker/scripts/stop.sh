#!/bin/bash

# KodeWebUI Stop Services Script
# Gracefully stops all services in the production environment

set -e

echo "🛑 停止 KodeWebUI 生产环境服务..."

# Check if docker-compose is available
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose 未安装！"
    exit 1
fi

# Stop services gracefully
echo "优雅停止服务栈..."
docker-compose down

echo "✅ 服务停止完成！"
echo ""
echo "📊 服务状态: docker-compose ps"
echo "📜 查看日志: docker-compose logs [service_name]"
#!/bin/bash

# KodeWebUI Health Check Script
# Checks the health status of all services in the production stack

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

# Function to check HTTP endpoint
check_http() {
    local service=$1
    local url=$2
    local timeout=${3:-10}

    if curl -f --max-time $timeout --silent "$url" > /dev/null 2>&1; then
        print_success "$service 服务正常"
        return 0
    else
        print_error "$service 服务异常或无法访问"
        return 1
    fi
}

# Function to check Docker container health
check_container() {
    local container_name=$1
    local expected_status=${2:-"running"}

    if [ "$(docker ps -q -f name=$container_name)" ]; then
        if [ "$(docker inspect -f '{{.State.Health.Status}}' $container_name 2>/dev/null)" == "healthy" ] 2>/dev/null; then
            print_success "$container_name 容器健康"
            return 0
        else
            local state=$(docker inspect -f '{{.State.Status}}' $container_name 2>/dev/null || echo "unknown")
            print_warning "$container_name 容器状态: $state"
            return 1
        fi
    else
        print_error "$container_name 容器未运行"
        return 1
    fi
}

print_status "🔍 开始健康检查..."

overall_status=0

# Check Docker Compose services
print_status "检查Docker容器状态..."

check_container "kodewebui-nginx" || overall_status=1
check_container "kodewebui-frontend" || overall_status=1
check_container "kodewebui-backend" || overall_status=1
check_container "kodewebui-mongodb" || overall_status=1
check_container "kodewebui-redis" || overall_status=1

# Check HTTP endpoints
print_status "检查HTTP端点..."

# Nginx proxy
check_http "Nginx反向代理" "http://localhost/health.html" || overall_status=1

# Backend API
check_http "后端API健康检查" "http://localhost/api/health" || overall_status=1

# Frontend application
check_http "前端应用" "http://localhost" || overall_status=1

# Database connectivity (if we have mongosh available)
if command -v mongosh &> /dev/null; then
    print_status "检查MongoDB连接..."
    if mongosh mongodb://localhost:27017/kodewebui --eval "db.system_config.findOne()" --quiet > /dev/null 2>&1; then
        print_success "MongoDB 连接正常"
    else
        print_error "MongoDB 连接异常"
        overall_status=1
    fi
fi

# Redis connectivity
if command -v redis-cli &> /dev/null; then
    print_status "检查Redis连接..."
    if redis-cli -u redis://localhost:6379 ping > /dev/null 2>&1; then
        print_success "Redis 连接正常"
    else
        print_error "Redis 连接异常"
        overall_status=1
    fi
fi

# Check disk usage
print_status "检查磁盘使用率..."
disk_usage=$(df / | tail -1 | awk '{print $5}' | sed 's/%//')
if [ $disk_usage -gt 90 ]; then
    print_error "磁盘使用率过高: ${disk_usage}%"
    overall_status=1
elif [ $disk_usage -gt 75 ]; then
    print_warning "磁盘使用率较高: ${disk_usage}%"
fi

# Show resource usage
print_status "显示资源使用情况..."
echo ""
docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemPerc}}\t{{.NetIO}}\t{{.BlockIO}}"

echo ""
if [ $overall_status -eq 0 ]; then
    print_success "🎉 所有服务健康检查通过！"
    echo "服务正常运行时间:"
    docker ps --format "table {{.Names}}\t{{.Status}}"
    exit 0
else
    print_error "❌ 健康检查发现异常！请检查上述错误信息。"
    echo ""
    print_warning "故障排除建议:"
    echo "1. 检查容器日志：docker-compose logs [service_name]"
    echo "2. 重启服务：docker-compose restart [service_name]"
    echo "3. 查看详细状态：docker-compose ps"
    echo "4. 检查网络连接：docker network ls"
    exit 1
fi
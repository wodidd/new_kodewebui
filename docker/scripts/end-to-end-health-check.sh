#!/bin/bash

# KodeWebUI 端到端健康检查脚本
# 检查全体服务健康状态，API响应，服务依赖

set -e

echo "=== KodeWebUI 端到端健康检查开始 ==="
START_TIME=$(date +%s)

# 颜色常量
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 配置
API_BASE_URL="${API_BASE_URL:-http://localhost:8080}"
HEALTH_STATUS=true

# 检查Docker containers状态
check_docker_containers() {
    echo -e "\n${GREEN}=== 检查 Docker 容器状态 ===${NC}"

    if ! command -v docker &> /dev/null; then
        echo -e "${RED}❌ Docker 未安装${NC}"
        HEALTH_STATUS=false
        return
    fi

    docker_containers=$(docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep -E "(kodewebui|mongo|redis)")

    if [ -z "$docker_containers" ]; then
        echo -e "${RED}❌ 找不到 KodeWebUI 相关容器${NC}"
        HEALTH_STATUS=false
        return
    fi

    echo "$docker_containers"

    # 检查容器是否运行
    stopping_containers=$(docker ps --format "table {{.Names}}\t{{.Status}}" | grep -E "(kodewebui|mongo|redis)" | grep -v "Up")
    if [ -n "$stopping_containers" ]; then
        echo -e "${RED}❌ 发现未运行的容器:${NC}"
        echo "$stopping_containers"
        HEALTH_STATUS=false
    else
        echo -e "${GREEN}✅ 所有容器正在运行${NC}"
    fi
}

# 检查进程状态
check_process_status() {
    echo -e "\n${GREEN}=== 检查进程状态 ===${NC}"

    # 检查主要进程
    if pgrep -f "node.*server.ts" > /dev/null; then
        echo -e "${GREEN}✅ Backend 服务器进程正在运行${NC}"
    else
        echo -e "${RED}❌ Backend 服务器进程未运行${NC}"
        HEALTH_STATUS=false
    fi

    if pgrep -f "vite|npm.*dev" > /dev/null; then
        echo -e "${GREEN}✅ Frontend 开发服务器进程正在运行${NC}"
    else
        echo -e "${YELLOW}⚠️  Frontend 开发服务器进程未检测到 (可能是生产模式)${NC}"
    fi
}

# 检查网络端口
check_ports() {
    echo -e "\n${GREEN}=== 检查服务端口 ===${NC}"

    ports=(8080 3000 27017 6379)  # backend, frontend, mongo, redis

    for port in "${ports[@]}"; do
        if nc -z localhost $port 2>/dev/null; then
            echo -e "${GREEN}✅ 端口 $port 开放${NC}"
        else
            echo -e "${RED}❌ 端口 $port 未开放${NC}"
            HEALTH_STATUS=false
        fi
    done
}

# API健康检查
check_api_endpoints() {
    echo -e "\n${GREEN}=== 检查 API 端点响应 ===${NC}"

    endpoints=("/health" "/api/auth/status" "/api/tools" "/api/chat/status")

    for endpoint in "${endpoints[@]}"; do
        if curl -s --max-time 10 "${API_BASE_URL}${endpoint}" > /dev/null; then
            echo -e "${GREEN}✅ $endpoint 响应正常${NC}"
        else
            echo -e "${RED}❌ $endpoint 无响应${NC}"
            HEALTH_STATUS=false
        fi
    done
}

# 检查数据库连接
check_database() {
    echo -e "\n${GREEN}=== 检查数据库连接 ===${NC}"

    if docker exec kodewebui_mongo mongo --eval "db.stats()" --quiet > /dev/null 2>&1; then
        echo -e "${GREEN}✅ MongoDB 连接正常${NC}"
    else
        echo -e "${RED}❌ MongoDB 连接失败${NC}"
        HEALTH_STATUS=false
    fi

    if docker exec kodewebui_redis redis-cli ping | grep -q "PONG"; then
        echo -e "${GREEN}✅ Redis 连接正常${NC}"
    else
        echo -e "${RED}❌ Redis 连接失败${NC}"
        HEALTH_STATUS=false
    fi
}

# 检查文件系统权限
check_filesystem() {
    echo -e "\n${GREEN}=== 检查文件系统权限 ===${NC}"

    if [ -w "/tmp" ]; then
        echo -e "${GREEN}✅ 临时文件权限正常${NC}"
    else
        echo -e "${RED}❌ 临时文件权限异常${NC}"
        HEALTH_STATUS=false
    fi

    if [ -d "logs" ] && [ -w "logs" ]; then
        echo -e "${GREEN}✅ 日志目录权限正常${NC}"
    else
        echo -e "${YELLOW}⚠️  日志目录不存在或权限问题${NC}"
    fi
}

# 综合健康检查报告
generate_report() {
    echo -e "\n${GREEN}=== 健康检查报告 ===${NC}"

    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))

    if [ "$HEALTH_STATUS" = true ]; then
        echo -e "${GREEN}✅ 整体健康状态: 良好${NC}"
        echo -e "   执行时间: ${DURATION}秒"
        exit 0
    else
        echo -e "${RED}❌ 整体健康状态: 存在问题${NC}"
        echo -e "   执行时间: ${DURATION}秒"
        echo -e "${YELLOW}请检查上述错误并修复${NC}"
        exit 1
    fi
}

# 主执行流程
main() {
    check_docker_containers
    check_process_status
    check_ports
    check_api_endpoints
    check_database
    check_filesystem
    generate_report
}

main "$@"
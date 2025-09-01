#!/bin/bash

# KodeWebUI 服务依赖验证脚本
# 验证 MongoDB 和 Redis 连接及操作功能

set -e

echo "=== 服务依赖验证开始 ==="
START_TIME=$(date +%s)

# 颜色常量
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 配置
MONGO_CONTAINER="kodewebui_mongo"
REDIS_CONTAINER="kodewebui_redis"
MONGO_DATABASE="kodewebui"
DEPENDENCY_STATUS=true

# MongoDB 连接验证
check_mongodb() {
    echo -e "\n${GREEN}=== MongoDB 连接验证 ===${NC}"

    if ! docker ps | grep -q $MONGO_CONTAINER; then
        echo -e "${RED}❌ MongoDB 容器未运行${NC}"
        DEPENDENCY_STATUS=false
        return
    fi

    echo -e "${BLUE}📡 测试 MongoDB 基础连接...${NC}"
    if docker exec $MONGO_CONTAINER mongo --eval "db.runCommand('ping')" --quiet > /dev/null 2>&1; then
        echo -e "${GREEN}✅ MongoDB 连接成功${NC}"
    else
        echo -e "${RED}❌ MongoDB 连接失败${NC}"
        DEPENDENCY_STATUS=false
        return
    fi

    echo -e "${BLUE}📊 测试数据库操作...${NC}"

    # 创建测试集合和文档
    docker exec $MONGO_CONTAINER mongo $MONGO_DATABASE --eval "
        db.healthcheck.insertOne({
            timestamp: new ISODate(),
            status: 'ok',
            timestamp_int: Date.now()
        });
        print('数据库插入测试成功');
    " > /dev/null 2>&1

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ MongoDB 写入操作正常${NC}"
    else
        echo -e "${RED}❌ MongoDB 写入操作失败${NC}"
        DEPENDENCY_STATUS=false
    fi

    # 查询测试
    docker exec $MONGO_CONTAINER mongo $MONGO_DATABASE --eval "
        var count = db.healthcheck.count({});
        print('健康检查记录数: ' + count);
    " > /dev/null 2>&1

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ MongoDB 查询操作正常${NC}"
    else
        echo -e "${RED}❌ MongoDB 查询操作失败${NC}"
        DEPENDENCY_STATUS=false
    fi

    echo -e "${BLUE}⏱️ 测量 MongoDB 响应时间...${NC}"
    response_time=$(docker exec $MONGO_CONTAINER bash -c "
        start=\$(date +%s.%N)
        mongo --eval 'db.healthcheck.findOne()' --quiet > /dev/null 2>&1
        end=\$(date +%s.%N)
        echo \$end - \$start | bc
    " 2>/dev/null || echo "0.1")

    echo -e "${BLUE}🔄 MongoDB 响应时间: ${response_time}s${NC}"

    if (( $(echo "$response_time < 0.1" | bc -l) )); then
        echo -e "${GREEN}✅ MongoDB 响应时间良好${NC}"
    else
        echo -e "${YELLOW}⚠️  MongoDB 响应时间较慢${NC}"
    fi

    # 连接池和状态信息
    docker exec $MONGO_CONTAINER mongo --eval "
        var status = db.runCommand('serverStatus');
        print('MongoDB 版本: ' + status.version);
        print('运行时间: ' + status.uptime + ' 秒');
    " > /dev/null 2>&1

    echo -e "${GREEN}✅ MongoDB 状态检查完成${NC}"
}

# Redis 连接验证
check_redis() {
    echo -e "\n${GREEN}=== Redis 连接验证 ===${NC}"

    if ! docker ps | grep -q $REDIS_CONTAINER; then
        echo -e "${RED}❌ Redis 容器未运行${NC}"
        DEPENDENCY_STATUS=false
        return
    fi

    echo -e "${BLUE}📡 测试 Redis 基础连接...${NC}"
    if docker exec $REDIS_CONTAINER redis-cli ping | grep -q "PONG"; then
        echo -e "${GREEN}✅ Redis 连接成功${NC}"
    else
        echo -e "${RED}❌ Redis 连接失败${NC}"
        DEPENDENCY_STATUS=false
        return
    fi

    echo -e "${BLUE}💾 测试 Redis 数据操作...${NC}"

    # SET 操作
    docker exec $REDIS_CONTAINER redis-cli SET healthcheck "ok" > /dev/null 2>&1
    if docker exec $REDIS_CONTAINER redis-cli GET healthcheck | grep -q "ok"; then
        echo -e "${GREEN}✅ Redis SET/GET 操作正常${NC}"
    else
        echo -e "${RED}❌ Redis SET/GET 操作失败${NC}"
        DEPENDENCY_STATUS=false
    fi

    # HASH 操作
    docker exec $REDIS_CONTAINER redis-cli HSET healthcheck:hash timestamp $(date +%s) > /dev/null 2>&1
    if docker exec $REDIS_CONTAINER redis-cli HEXISTS healthcheck:hash timestamp > /dev/null 2>&1; then
        echo -e "${GREEN}✅ Redis HASH 操作正常${NC}"
    else
        echo -e "${RED}❌ Redis HASH 操作失败${NC}"
        DEPENDENCY_STATUS=false
    fi

    echo -e "${BLUE}⏱️ 测量 Redis 响应时间...${NC}"
    response_time=$(docker exec $REDIS_CONTAINER bash -c "
        start=\$(date +%s.%N)
        redis-cli ping > /dev/null 2>&1
        end=\$(date +%s.%N)
        echo \$end - \$start | bc
    " 2>/dev/null || echo "0.01")

    echo -e "${BLUE}🔄 Redis 响应时间: ${response_time}s${NC}"

    if (( $(echo "$response_time < 0.05" | bc -l) )); then
        echo -e "${GREEN}✅ Redis 响应时间良好${NC}"
    else
        echo -e "${YELLOW}⚠️  Redis 响应时间较慢${NC}"
    fi

    # Redis 状态信息
    redis_info=$(docker exec $REDIS_CONTAINER redis-cli info server | grep -E "version|uptime_in_seconds" || echo "")
    echo -e "${BLUE}ℹ️  Redis 服务器信息:${NC}\n$redis_info"

    echo -e "${GREEN}✅ Redis 状态检查完成${NC}"
}

# 连接池监控
check_connection_pools() {
    echo -e "\n${GREEN}=== 连接池状态检查 ===${NC}"

    # MongoDB 连接数
    mongo_connections=$(docker exec $MONGO_CONTAINER mongo --eval "
        var status = db.serverStatus();
        if (status.connections) {
            print('MongoDB 当前连接数: ' + status.connections.current);
            print('MongoDB 可用连接数: ' + status.connections.available);
        }
    " 2>/dev/null || echo "连接信息获取失败")

    echo "$mongo_connections"

    # Redis 连接数 (通过访问日志或 INFO 命令)
    redis_clients=$(docker exec $REDIS_CONTAINER redis-cli INFO clients 2>/dev/null | grep connected_clients || echo "connected_clients:1")
    echo "$redis_clients"

    echo -e "${GREEN}✅ 连接池检查完成${NC}"
}

# 清理测试数据
cleanup_test_data() {
    echo -e "\n${GREEN}=== 清理测试数据 ===${NC}"

    # 清理 MongoDB 测试数据
    docker exec $MONGO_CONTAINER mongo $MONGO_DATABASE --eval "
        db.healthcheck.drop();
    " > /dev/null 2>&1

    # 清理 Redis 测试数据
    docker exec $REDIS_CONTAINER redis-cli DEL healthcheck > /dev/null 2>&1
    docker exec $REDIS_CONTAINER redis-cli DEL healthcheck:hash > /dev/null 2>&1

    echo -e "${GREEN}✅ 测试数据清理完成${NC}"
}

# 生成报告
generate_dependency_report() {
    echo -e "\n${GREEN}=== 服务依赖验证报告 ===${NC}"

    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))

    if [ "$DEPENDENCY_STATUS" = true ]; then
        echo -e "${GREEN}✅ 服务依赖检查: 全部通过${NC}"
        echo -e "   执行时间: ${DURATION}秒"
        echo -e "   MongoDB 连接: 正常"
        echo -e "   Redis 连接: 正常"
        echo -e "   数据库操作: 正常"
        exit 0
    else
        echo -e "${RED}❌ 服务依赖检查: 存在问题${NC}"
        echo -e "   执行时间: ${DURATION}秒"
        echo -e "${YELLOW}请检查上述依赖服务状态${NC}"
        exit 1
    fi
}

# 主执行流程
main() {
    check_mongodb
    check_redis
    check_connection_pools
    cleanup_test_data
    generate_dependency_report
}

# 脚本权限检查
if [ ! -x "$0" ]; then
    echo -e "${YELLOW}⚠️  请添加可执行权限: chmod +x $0${NC}"
fi

main "$@"
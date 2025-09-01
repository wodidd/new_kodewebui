#!/bin/bash

# Environment Validation Script for KodeWebUI Production Deployment
# This script validates that all required environment variables are set

set -e

echo "🔍 验证生产环境配置..."

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Required environment variables for production
REQUIRED_VARS=(
    "NODE_ENV"
    "PORT"
    "MONGODB_URI"
    "REDIS_URL"
    "JWT_SECRET_KEY"
    "JWT_REFRESH_SECRET_KEY"
    "ENCRYPTION_KEY"
    "AWS_S3_ACCESS_KEY_ID"
    "AWS_S3_SECRET_ACCESS_KEY"
)

# Warn about sensitive defaults
WARN_DEFAULTS=(
    "JWT_SECRET_KEY:your-production-super-secret-jwt-key-change-this"
    "JWT_REFRESH_SECRET_KEY:your-production-refresh-secret-key-change-this"
    "MONGODB_PASSWORD:your-strong-mongodb-password-here"
    "REDIS_PASSWORD:your-redis-password-here"
)

errors=0
warnings=0

echo "检查必需的环境变量："

for var in "${REQUIRED_VARS[@]}"; do
    if [ -z "${!var}" ]; then
        echo -e "${RED}❌ $var 未设置${NC}"
        errors=$((errors + 1))
    else
        echo -e "${GREEN}✅ $var 已设置${NC}"
    fi
done

echo ""
echo "检查敏感默认值："

for default in "${WARN_DEFAULTS[@]}"; do
    var=$(echo "$default" | cut -d':' -f1)
    value_pattern=$(echo "$default" | cut -d':' -f2)

    if [[ "${!var}" == *"$value_pattern"* ]]; then
        echo -e "${YELLOW}⚠️  $var 包含默认值，请更改！${NC}"
        warnings=$((warnings + 1))
    fi
done

# Check database connectivity
echo ""
echo "测试数据库连接："

if command -v mongosh &> /dev/null || command -v mongo &> /dev/null; then
    if mongosh "$MONGODB_URI" --eval "db.stats()" &> /dev/null || mongo "$MONGODB_URI" --eval "db.stats()" &> /dev/null; then
        echo -e "${GREEN}✅ MongoDB 连接成功${NC}"
    else
        echo -e "${RED}❌ MongoDB 连接失败${NC}"
        errors=$((errors + 1))
    fi
else
    echo -e "${YELLOW}⚠️  无法验证数据库连接（MongoDB 客户端未安装）${NC}"
fi

# Check Redis connectivity
echo ""
echo "测试 Redis 连接："

if command -v redis-cli &> /dev/null; then
    if redis-cli -u "$REDIS_URL" ping &> /dev/null; then
        echo -e "${GREEN}✅ Redis 连接成功${NC}"
    else
        echo -e "${RED}❌ Redis 连接失败${NC}"
        errors=$((errors + 1))
    fi
else
    echo -e "${YELLOW}⚠️  无法验证 Redis 连接（redis-cli 未安装）${NC}"
fi

echo ""
echo "验证结果："
echo "错误: $errors"
echo "警告: $warnings"

if [ $errors -gt 0 ]; then
    echo -e "${RED}❌ 配置验证失败！请修复上述错误后重试。${NC}"
    exit 1
elif [ $warnings -gt 0 ]; then
    echo -e "${YELLOW}⚠️  配置验证完成，但存在警告。建议在生产环境中修复这些问题。${NC}"
    exit 0
else
    echo -e "${GREEN}✅ 所有配置验证通过！${NC}"
    exit 0
fi
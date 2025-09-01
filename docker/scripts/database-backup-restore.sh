#!/bin/bash

# KodeWebUI 数据库备份和恢复脚本
# 支持 MongoDB 备份恢复和数据验证

set -e

echo "=== 数据库备份恢复脚本开始 ==="

# 配置
MONGO_CONTAINER="${MONGO_CONTAINER:-kodewebui_mongo}"
BACKUP_DIR="${BACKUP_DIR:-/opt/kodewebui/backups}"
MONGO_DATABASE="${MONGO_DATABASE:-kodewebui}"
REDIS_CONTAINER="${REDIS_CONTAINER:-kodewebui_redis}"

# 颜色
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

# 创建备份目录
create_backup_dir() {
    mkdir -p "$BACKUP_DIR"
    echo -e "${GREEN}✅ 备份目录创建完成: $BACKUP_DIR${NC}"
}

# MongoDB 备份
backup_mongodb() {
    echo -e "\n${BLUE}📦 正在备份 MongoDB...${NC}"

    if ! docker ps | grep -q $MONGO_CONTAINER; then
        echo -e "${RED}❌ MongoDB 容器未运行${NC}"
        return 1
    fi

    TIMESTAMP=$(date +%Y%m%d_%H%M%S)
    BACKUP_FILE="$BACKUP_DIR/mongodb_$MONGO_DATABASE_$TIMESTAMP"

    mkdir -p "$BACKUP_FILE"

    docker exec $MONGO_CONTAINER mongodump \
        --db $MONGO_DATABASE \
        --out "/tmp/backup"

    if docker cp "$MONGO_CONTAINER:/tmp/backup/." "$BACKUP_FILE"; then
        # 压缩备份
        tar -czf "${BACKUP_FILE}.tar.gz" -C "$BACKUP_FILE" .
        rm -rf "$BACKUP_FILE"

        echo -e "${GREEN}✅ MongoDB 备份完成: ${BACKUP_FILE}.tar.gz${NC}"
        return 0
    else
        echo -e "${RED}❌ MongoDB 备份失败${NC}"
        return 1
    fi
}

# MongoDB 恢复
restore_mongodb() {
    local backup_file="$1"

    echo -e "\n${BLUE}🔄 正在恢复 MongoDB...${NC}"

    if [ ! -f "$backup_file" ]; then
        echo -e "${RED}❌ 备份文件不存在: $backup_file${NC}"
        return 1
    fi

    if ! docker ps | grep -q $MONGO_CONTAINER; then
        echo -e "${RED}❌ MongoDB 容器未运行${NC}"
        return 1
    fi

    # 解压备份
    if [[ $backup_file == *.tar.gz ]]; then
        TEMP_DIR="/tmp/mongo_restore_$$"
        mkdir -p "$TEMP_DIR"
        tar -xzf "$backup_file" -C "$TEMP_DIR"

        docker cp "$TEMP_DIR/." "$MONGO_CONTAINER:/tmp/backup"
        rm -rf "$TEMP_DIR"
    fi

    # 执行恢复
    if docker exec $MONGO_CONTAINER mongorestore --drop "/tmp/backup"; then
        echo -e "${GREEN}✅ MongoDB 恢复完成${NC}"
        return 0
    else
        echo -e "${RED}❌ MongoDB 恢复失败${NC}"
        return 1
    fi
}

# Redis 备份
backup_redis() {
    echo -e "\n${BLUE}📦 正在备份 Redis...${NC}"

    if ! docker ps | grep -q $REDIS_CONTAINER; then
        echo -e "${RED}❌ Redis 容器未运行${NC}"
        return 1
    fi

    TIMESTAMP=$(date +%Y%m%d_%H%M%S)
    BACKUP_FILE="$BACKUP_DIR/redis_$TIMESTAMP.rdb"

    if docker exec $REDIS_CONTAINER redis-cli SAVE; then
        docker cp "$REDIS_CONTAINER:/data/dump.rdb" "$BACKUP_FILE"
        echo -e "${GREEN}✅ Redis 备份完成: $BACKUP_FILE${NC}"
        return 0
    else
        echo -e "${RED}❌ Redis 备份失败${NC}"
        return 1
    fi
}

# Redis 恢复
restore_redis() {
    local backup_file="$1"

    echo -e "\n${BLUE}🔄 正在恢复 Redis...${NC}"

    if [ ! -f "$backup_file" ]; then
        echo -e "${RED}❌ 备份文件不存在: $backup_file${NC}"
        return 1
    fi

    if ! docker ps | grep -q $REDIS_CONTAINER; then
        echo -e "${RED}❌ Redis 容器未运行${NC}"
        return 1
    fi

    # 停止Redis
    docker exec $REDIS_CONTAINER redis-cli SHUTDOWN NOSAVE

    # 复制备份文件
    docker cp "$backup_file" "$REDIS_CONTAINER:/data/dump.rdb"

    # 重启Redis
    docker restart $REDIS_CONTAINER

    if docker exec $REDIS_CONTAINER redis-cli ping | grep -q "PONG"; then
        echo -e "${GREEN}✅ Redis 恢复完成${NC}"
        return 0
    else
        echo -e "${RED}❌ Redis 恢复失败${NC}"
        return 1
    fi
}

# 数据验证
verify_data() {
    echo -e "\n${BLUE}🔍 正在验证数据完整性...${NC}"

    # MongoDB 数据验证
    if docker ps | grep -q $MONGO_CONTAINER; then
        collections=$(docker exec $MONGO_CONTAINER mongo $MONGO_DATABASE \
            --eval "db.getCollectionNames().length" --quiet 2>/dev/null || echo "0")

        if [ "$collections" -gt 0 ]; then
            echo -e "${GREEN}✅ MongoDB 数据验证通过 (集合数量: $collections)${NC}"
        else
            echo -e "${RED}❌ MongoDB 数据验证失败${NC}"
            return 1
        fi
    fi

    # Redis 数据验证
    if docker ps | grep -q $REDIS_CONTAINER; then
        keys=$(docker exec $REDIS_CONTAINER redis-cli DBSIZE 2>/dev/null || echo "0")

        if docker exec $REDIS_CONTAINER redis-cli ping | grep -q "PONG"; then
            echo -e "${GREEN}✅ Redis 数据验证通过 (Keys: $keys)${NC}"
        else
            echo -e "${RED}❌ Redis 数据验证失败${NC}"
            return 1
        fi
    fi

    return 0
}

# 清理旧备份
cleanup_old_backups() {
    echo -e "\n${BLUE}🧹 清理旧备份...${NC}"

    find "$BACKUP_DIR" -name "mongodb_*.tar.gz" -mtime +30 -delete 2>/dev/null || true
    find "$BACKUP_DIR" -name "redis_*.rdb" -mtime +30 -delete 2>/dev/null || true

    echo -e "${GREEN}✅ 旧备份清理完成${NC}"
}

# 列出备份
list_backups() {
    echo -e "\n${BLUE}📋 备份文件列表:${NC}"

    echo "MongoDB 备份:"
    ls -la "$BACKUP_DIR"/mongodb_*.tar.gz 2>/dev/null || echo "  无备份文件"

    echo -e "\nRedis 备份:"
    ls -la "$BACKUP_DIR"/redis_*.rdb 2>/dev/null || echo "  无备份文件"

    echo -e "\n磁盘使用: $(du -sh "$BACKUP_DIR" 2>/dev/null || echo 'N/A')"
}

# 生成报告
generate_backup_report() {
    echo -e "\n${GREEN}🎉 数据库备份恢复操作完成${NC}"
    echo "备份目录: $BACKUP_DIR"
    echo "最新备份: $(ls -t "$BACKUP_DIR"/* 2>/dev/null | head -1 || echo '无备份')"
}

# 主函数
main() {
    create_backup_dir

    case "${1:-backup}" in
        "backup")
            echo -e "${BLUE}📦 执行数据库备份...${NC}"
            backup_mongodb
            backup_redis
            verify_data
            cleanup_old_backups
            ;;
        "restore")
            if [ -z "$2" ]; then
                echo "Usage: $0 restore <backup-file>"
                exit 1
            fi
            echo -e "${BLUE}🔄 执行数据库恢复...${NC}"
            if [[ $2 == *mongodb* ]]; then
                restore_mongodb "$2"
            elif [[ $2 == *redis* ]]; then
                restore_redis "$2"
            else
                echo "无法识别备份文件类型"
                exit 1
            fi
            verify_data
            ;;
        "list")
            list_backups
            ;;
        "verify")
            verify_data
            ;;
        *)
            echo "Usage: $0 {backup|restore <file>|list|verify}"
            exit 1
            ;;
    esac

    generate_backup_report
}

main "$@"
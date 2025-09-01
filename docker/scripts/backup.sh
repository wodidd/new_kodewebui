#!/bin/bash

# KodeWebUI Backup Script
# Automated backup of database, files, and configurations

set -e

# Configuration
BACKUP_DIR="./backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_PREFIX="kodewebui_backup_${TIMESTAMP}"

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# Create backup directory
print_status "创建备份目录..."
mkdir -p "${BACKUP_DIR}/${BACKUP_PREFIX}"
cd "${BACKUP_DIR}/${BACKUP_PREFIX}"

# Backup MongoDB
print_status "备份MongoDB数据库..."
if docker exec kodewebui-mongodb mongodump --username kodewebui_admin --password your-secure-mongodb-admin-password --db kodewebui --out ./mongodb_dump; then
    print_success "MongoDB备份完成"
else
    print_error "MongoDB备份失败"
    exit 1
fi

# Backup Redis
print_status "备份Redis数据..."
if docker exec kodewebui-redis redis-cli --raw save; then
    # Copy Redis dump file
    docker cp kodewebui-redis:/data/dump.rdb ./redis_dump.rdb
    print_success "Redis备份完成"
else
    print_error "Redis备份失败"
    exit 1
fi

# Backup uploaded files
print_status "备份上传的文件..."
if docker cp kodewebui-backend:/app/uploads ./uploads; then
    print_success "文件备份完成"
else
    print_warning "文件备份失败或无文件可备份"
fi

# Backup configurations
print_status "备份配置文件..."
cp ../../../packages/backend/.env.production ./
cp ../../../docker-compose.yml ./
print_success "配置文件备份完成"

# Create backup manifest
print_status "创建备份清单..."
cat > backup_manifest.txt << EOF
KodeWebUI 备份清单
==========

备份时间: $(date)
备份版本: 1.0.0
备份主机: $(hostname)

包含内容:
- MongoDB数据库: kodewebui
- Redis数据库
- 上传文件
- 配置文件(.env.production, docker-compose.yml)

备份大小: $(du -sh . | cut -f1)
文件总数: $(find . -type f | wc -l)

恢复方法:
1. 停止所有服务: docker-compose down
2. 恢复MongoDB: docker exec -it kodewebui-mongodb mongorestore --username kodewebui_admin --password your-secure-mongodb-admin-password ./mongodb_dump/kodewebui
3. 恢复Redis: docker cp ./redis_dump.rdb kodewebui-redis:/data/dump.rdb && docker restart kodewebui-redis
4. 恢复文件: docker cp ./uploads kodewebui-backend:/app/uploads
5. 启动服务: docker-compose up -d

重要提醒:
- 请在恢复前验证备份文件的完整性
- 测试恢复过程以确保数据完整性
- 定期验证备份文件的可恢复性
EOF

# Compress backup
print_status "压缩备份文件..."
cd ..
tar -czf "${BACKUP_PREFIX}.tar.gz" "${BACKUP_PREFIX}"

# Calculate backup size
BACKUP_SIZE=$(du -h "${BACKUP_PREFIX}.tar.gz" | cut -f1)

# Cleanup temporary files
rm -rf "${BACKUP_PREFIX}"

print_success "备份完成！"
echo ""
echo "📋 备份摘要:"
echo "   备份文件: ${BACKUP_PREFIX}.tar.gz"
echo "   备份大小: $BACKUP_SIZE"
echo "   备份位置: ${BACKUP_DIR}"
echo "   备份时间: $(date)"
echo ""

# Retention policy (keep last 7 backups)
print_status "执行备份保留策略..."
cd "$BACKUP_DIR"
ls -t *.tar.gz | tail -n +8 | xargs -r rm -f

remaining_backups=$(ls -1 *.tar.gz 2>/dev/null | wc -l)
print_status "保留了最近 $remaining_backups 个备份文件"

print_success "备份脚本执行完成！"

# Optional: Send notification (if webhook configured)
if [ -n "$NOTIFICATION_WEBHOOK" ]; then
    curl -X POST "$NOTIFICATION_WEBHOOK" \
         -H 'Content-Type: application/json' \
         -d "{\"text\": \"KodeWebUI 备份完成 - ${BACKUP_PREFIX}.tar.gz (${BACKUP_SIZE})\"}" \
         >/dev/null 2>&1 || true
fi
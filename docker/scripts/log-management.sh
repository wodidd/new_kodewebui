#!/bin/bash

# KodeWebUI 日志管理和清理脚本
# 管理应用日志、系统日志、数据库日志等

set -e

echo "=== 日志管理脚本开始 ==="

# 配置
LOG_BASE_DIR="${LOG_BASE_DIR:-/var/log/kodewebui}"
BACKUP_DIR="${BACKUP_DIR:-$LOG_BASE_DIR/backup}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
MAX_LOG_SIZE_MB="${MAX_LOG_SIZE_MB:-100}"

# 颜色
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

# 创建必要的目录
create_directories() {
    mkdir -p "$LOG_BASE_DIR"
    mkdir -p "$BACKUP_DIR"
    mkdir -p "$LOG_BASE_DIR/app"
    mkdir -p "$LOG_BASE_DIR/system"
    mkdir -p "$LOG_BASE_DIR/database"
    echo -e "${GREEN}✅ 日志目录创建完成${NC}"
}

# 日志轮转
rotate_logs() {
    echo -e "\n${BLUE}🔄 执行日志轮转...${NC}"

    # 应用日志轮转
    if command -v logrotate &> /dev/null; then
        logrotate -f /etc/logrotate.d/kodewebui 2>/dev/null || echo "无 logrotate 配置"
    else
        # 手动轮转
        find "$LOG_BASE_DIR" -name "*.log" -type f -size +${MAX_LOG_SIZE_MB}M -exec bash -c '
            file="$1"
            backup="$file.$(date +%Y%m%d_%H%M%S).bak"
            mv "$file" "$backup"
            gzip "$backup"
            echo "" > "$file"
            echo "Rotated: $file -> $backup.gz"
        ' _ {} \;
    fi

    echo -e "${GREEN}✅ 日志轮转完成${NC}"
}

# 日志清理
cleanup_logs() {
    echo -e "\n${BLUE}🧹 执行日志清理...${NC}"

    # 删除过期日志
    find "$LOG_BASE_DIR" -name "*.log.*" -type f -mtime +$RETENTION_DAYS -delete
    find "$LOG_BASE_DIR" -name "*.bak.*" -type f -mtime +$RETENTION_DAYS -delete
    find "$LOG_BASE_DIR" -name "*.gz" -type f -mtime +$RETENTION_DAYS -delete

    # 清理空目录
    find "$LOG_BASE_DIR" -type d -empty -delete 2>/dev/null || true

    echo -e "${GREEN}✅ 日志清理完成${NC}"
}

# 日志压缩
compress_logs() {
    echo -e "\n${BLUE}📦 执行日志压缩...${NC}"

    # 压缩大日志文件
    find "$LOG_BASE_DIR" -name "*.log" -type f -size +500M -exec gzip {} \; 2>/dev/null || true

    echo -e "${GREEN}✅ 日志压缩完成${NC}"
}

# 备份重要日志
backup_logs() {
    echo -e "\n${BLUE}💾 执行日志备份...${NC}"

    TIMESTAMP=$(date +%Y%m%d_%H%M%S)
    BACKUP_FILE="$BACKUP_DIR/logs_$TIMESTAMP.tar.gz"

    # 备份错误日志和重要日志
    find "$LOG_BASE_DIR" -name "*error*.log" -o -name "*critical*.log" -type f | tar -czf "$BACKUP_FILE" -T -

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ 日志备份完成: $BACKUP_FILE${NC}"
    else
        echo -e "${YELLOW}⚠️  日志备份失败${NC}"
    fi
}

# 日志统计
log_stats() {
    echo -e "\n${BLUE}📊 日志统计信息...${NC}"

    echo "总日志文件数: $(find "$LOG_BASE_DIR" -name "*.log*" | wc -l)"
    echo "总日志大小: $(du -sh "$LOG_BASE_DIR" | cut -f1)"
    echo "今天错误日志量: $(find "$LOG_BASE_DIR" -name "*.log" -type f -newermt "$(date +%Y-%m-%d)" -exec grep -l "ERROR\|CRITICAL" {} \; | wc -l) 个文件"

    # 各类型日志大小
    echo -e "\n各目录日志大小:"
    du -sh "$LOG_BASE_DIR"/* 2>/dev/null || echo "统计失败"

    echo -e "${GREEN}✅ 日志统计完成${NC}"
}

# 主函数
main() {
    create_directories
    rotate_logs
    cleanup_logs
    compress_logs
    backup_logs
    log_stats

    echo -e "\n${GREEN}🎉 日志管理操作完成${NC}"
    echo "日志目录: $LOG_BASE_DIR"
    echo "备份目录: $BACKUP_DIR"
    echo "保留天数: $RETENTION_DAYS 天"
}

# 参数处理
case "${1:-all}" in
    "rotate")
        rotate_logs
        ;;
    "cleanup")
        cleanup_logs
        ;;
    "compress")
        compress_logs
        ;;
    "backup")
        backup_logs
        ;;
    "stats")
        log_stats
        ;;
    "all")
        main
        ;;
    *)
        echo "Usage: $0 {rotate|cleanup|compress|backup|stats|all}"
        exit 1
        ;;
esac
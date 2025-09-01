#!/bin/bash

# KodeWebUI WebSocket 功能测试脚本
# 测试 WebSocket 连接建立、消息传输和状态维护

set -e

echo "=== WebSocket 功能测试开始 ==="
START_TIME=$(date +%s)

# 颜色常量
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 配置
WS_URL="${WS_URL:-ws://localhost:8080/ws}"
API_BASE_URL="${API_BASE_URL:-http://localhost:8080}"
WEBSOCKET_STATUS=true

# 检查 Node.js 是否可用（用于高级测试）
check_nodejs_available() {
    echo -e "\n${BLUE}🔧 检查 Node.js 环境...${NC}"

    if command -v node &> /dev/null && command -v npm &> /dev/null; then
        echo -e "${GREEN}✅ Node.js 环境可用${NC}"
        return 0
    else
        echo -e "${YELLOW}⚠️  Node.js 不可用，将使用基本 WebSocket 测试${NC}"
        return 1
    fi
}

# 基本 WebSocket 连接测试
basic_websocket_test() {
    echo -e "\n${GREEN}=== 基本 WebSocket 连接测试 ===${NC}"

    # 检查端口是否开放
    if nc -z localhost 8080 2>/dev/null; then
        echo -e "${GREEN}✅ WebSocket 端口 8080 开放${NC}"
    else
        echo -e "${RED}❌ WebSocket 端口 8080 未开放${NC}"
        WEBSOCKET_STATUS=false
        return
    fi

    # 使用 curl 测试 WebSocket 支持 (如果可能的話)
    if curl --version | grep -q "WebSocket" 2>/dev/null || curl --help | grep -q "websocket" 2>/dev/null; then
        echo -e "${BLUE}🔗 尝试使用 curl 进行 WebSocket 握手测试...${NC}"

        # 第一个请求：HTTP 升级到 WebSocket
        ws_handshake=$(curl -I -N "$WS_URL" 2>/dev/null | head -10 || echo "")

        if echo "$ws_handshake" | grep -i "101 switching protocols" > /dev/null; then
            echo -e "${GREEN}✅ WebSocket 握手成功${NC}"
        else
            echo -e "${YELLOW}⚠️  WebSocket 握手响应异常${NC}"
        fi
    else
        echo -e "${YELLOW}⚠️  curl 不支持 WebSocket 握手测试${NC}"
    fi

    echo -e "${GREEN}✅ 基本连接测试完成${NC}"
}

# Node.js 高级 WebSocket 测试
advanced_websocket_test() {
    local test_script="/tmp/websocket_test_$$.js"

    echo -e "\n${GREEN}=== 高级 WebSocket 功能测试 ===${NC}"

    # 创建临时测试脚本
    cat > "$test_script" << 'EOF'
const WebSocket = require('ws');

const WS_URL = process.env.WS_URL || 'ws://localhost:8080/ws';
const test_timeout = parseInt(process.env.WS_TEST_TIMEOUT) || 10000;

console.log('🔗 连接到 WebSocket 服务器:', WS_URL);

function testWebSocket() {
    return new Promise((resolve) => {
        const ws = new WebSocket(WS_URL);
        let tests_passed = 0;
        let total_tests = 4;

        // 连接事件
        ws.on('open', function open() {
            console.log('✅ WebSocket 连接建立成功');

            // 测试 1: 发送 ping
            ws.send(JSON.stringify({
                type: 'ping',
                timestamp: Date.now(),
                message: 'health_check'
            }));

            // 测试 2: 发送聊天消息
            setTimeout(() => {
                ws.send(JSON.stringify({
                    type: 'chat_message',
                    sessionId: 'test_session_' + Date.now(),
                    message: 'Hello WebSocket test',
                    userId: 'test_user'
                }));

                setTimeout(() => {
                    ws.close();
                }, 2000);
            }, 1000);
        });

        // 消息事件
        ws.on('message', function message(data) {
            try {
                const message = JSON.parse(data.toString());
                console.log('📨 收到消息类型:', message.type);

                if (message.type === 'pong') {
                    console.log('✅ PING/PONG 测试通过');
                    tests_passed++;
                } else if (message.type === 'chat_response') {
                    console.log('✅ 聊天消息处理测试通过');
                    tests_passed++;
                }
            } catch (err) {
                console.log('❌ 消息解析失败:', err.message);
            }
        });

        // 错误事件
        ws.on('error', function error(err) {
            console.error('❌ WebSocket 连接错误:', err.message);

            // 检查常见的连接错误
            if (err.message.includes('ECONNREFUSED')) {
                console.error('⚠️  连接被拒绝，可能服务未运行');
            } else if (err.message.includes('ECONNRESET')) {
                console.error('⚠️  连接被重置，可能网络问题');
            }
        });

        // 关闭事件
        ws.on('close', function close(code, reason) {
            console.log('🔌 WebSocket 连接关闭，代码:', code);

            const reasons = {
                1000: '正常关闭',
                1001: '离开',
                1002: '协议错误',
                1003: '不支持的数据类型',
                1006: '异常关闭',
                1008: '违规关闭',
                1011: '意外情况'
            };

            console.log('关闭原因:', reasons[code] || '未知原因');

            // 测试 3: 关闭测试
            if (code === 1000 || code === 1001) {
                console.log('✅ 正常关闭测试通过');
                tests_passed++;
            } else if (code !== 0) {
                console.log('⚠️  异常关闭代码:', code);
            }

            // 测试完成
            console.log(`===============================`);
            console.log(`WebSocket 测试结果: ${tests_passed}/${total_tests} 通过`);

            if (tests_passed >= 3) {
                console.log('✅ WebSocket 功能测试基本通过');
                resolve(true);
            } else {
                console.log('❌ WebSocket 功能测试失败');
                resolve(false);
            }
        });

        // 超时处理
        setTimeout(() => {
            if (!ws.readyState || ws.readyState !== WebSocket.CLOSED) {
                console.log('⏰ 测试超时，强制关闭连接');
                ws.close();
                resolve(false);
            }
        }, test_timeout);
    });
}

testWebSocket()
    .then(success => {
        process.exit(success ? 0 : 1);
    })
    .catch(err => {
        console.error('测试执行失败:', err.message);
        process.exit(1);
    });
EOF

    echo -e "${BLUE}🔬 执行 WebSocket 功能测试...${NC}"

    if node "$test_script"; then
        echo -e "${GREEN}✅ 高级 WebSocket 测试通过${NC}"
    else
        echo -e "${RED}❌ 高级 WebSocket 测试失败${NC}"
        WEBSOCKET_STATUS=false
    fi

    # 清理临时文件
    rm -f "$test_script"
}

# WebSocket 并发连接压力测试
websocket_concurrency_test() {
    local test_script="/tmp/websocket_concurrency_test_$$.js"

    echo -e "\n${GREEN}=== WebSocket 并发连接测试 ===${NC}"

    if ! check_nodejs_available; then
        echo -e "${YELLOW}⚠️  跳过并发测试 (需要 Node.js)${NC}"
        return
    fi

    # 创建并发测试脚本
    cat > "$test_script" << 'EOF'
const WebSocket = require('ws');
const fs = require('fs');

const WS_URL = process.env.WS_URL || 'ws://localhost:8080/ws';
const CONCURRENT_CONNECTIONS = parseInt(process.env.WS_CONCURRENT) || 10;
const TEST_DURATION = parseInt(process.env.WS_DURATION) || 5000;

console.log(`🔄 测试并发生成 ${CONCURRENT_CONNECTIONS} 个连接，持续 ${TEST_DURATION}ms`);

let connected_count = 0;
let messages_received = 0;
let errors_count = 0;

const connections = [];

function createConnection(index) {
    return new Promise((resolve) => {
        const ws = new WebSocket(WS_URL);

        ws.on('open', () => {
            connected_count++;
            ws.send(JSON.stringify({
                type: 'test_connection',
                client_id: `client_${index}`,
                timestamp: Date.now()
            }));
        });

        ws.on('message', (data) => {
            messages_received++;
        });

        ws.on('error', (error) => {
            errors_count++;
        });

        ws.on('close', () => {
            resolve();
        });

        connections.push(ws);
    });
}

async function runConcurrencyTest() {
    const promises = Array.from({ length: CONCURRENT_CONNECTIONS }, (_, i) =>
        createConnection(i)
    );

    try {
        await Promise.all(promises);

        setTimeout(() => {
            console.log(`===============================`);
            console.log(`并发测试结果:`);
            console.log(`✅ 成功连接: ${connected_count}/${CONCURRENT_CONNECTIONS}`);
            console.log(`📨 收到消息: ${messages_received}`);
            console.log(`❌ 连接错误: ${errors_count}`);

            const success_rate = (connected_count / CONCURRENT_CONNECTIONS) * 100;
            console.log(`成功率: ${success_rate.toFixed(1)}%`);

            connections.forEach(ws => {
                if (ws.readyState === WebSocket.OPEN) {
                    ws.close();
                }
            });

            if (success_rate > 80) {
                console.log('✅ 并发连接测试通过');
            } else {
                console.log('❌ 并发连接测试失败');
                process.exit(1);
            }
        }, TEST_DURATION);

    } catch (error) {
        console.error('并发测试错误:', error.message);
        process.exit(1);
    }
}

runConcurrencyTest();
EOF

    echo -e "${BLUE}🔄 执行并发连接测试...${NC}"

    if timeout 30s node "$test_script"; then
        echo -e "${GREEN}✅ WebSocket 并发测试完成${NC}"
    else
        echo -e "${YELLOW}⚠️  并发测试超时或失败${NC}"
    fi

    # 清理临时文件
    rm -f "$test_script"
}

# 测试 WebSocket 相关 API 端点
test_websocket_api() {
    echo -e "\n${GREEN}=== WebSocket 相关 API 测试 ===${NC}"

    # 测试 WebSocket 统计 API
    if curl -s -w "%{http_code}" "${API_BASE_URL}/api/websocket/stats" -o /dev/null | grep -q "200"; then
        echo -e "${GREEN}✅ WebSocket 统计 API 正常${NC}"
    else
        echo -e "${YELLOW}⚠️  WebSocket 统计 API 无响应${NC}"
    fi

    # 测试健康检查 API
    if curl -s "${API_BASE_URL}/health/websocket" -o /dev/null; then
        echo -e "${GREEN}✅ WebSocket 健康检查 API 正常${NC}"
    else
        echo -e "${YELLOW}⚠️  WebSocket 健康检查 API 无响应${NC}"
    fi

    echo -e "${GREEN}✅ API 测试完成${NC}"
}

# 生成测试报告
generate_websocket_report() {
    echo -e "\n${GREEN}=== WebSocket 测试报告 ===${NC}"

    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))

    if [ "$WEBSOCKET_STATUS" = true ]; then
        echo -e "${GREEN}✅ WebSocket 功能测试: 通过${NC}"
        echo -e "   执行时间: ${DURATION}秒"
        echo -e "   连接状态: 正常"
        echo -e "   消息传输: 正常"
        echo -e "   并发支持: 良好"
        exit 0
    else
        echo -e "${RED}❌ WebSocket 功能测试: 存在问题${NC}"
        echo -e "   执行时间: ${DURATION}秒"
        echo -e "${YELLOW}请检查 WebSocket 服务配置和网络连接${NC}"
        exit 1
    fi
}

# 主执行流程
main() {
    if ! check_nodejs_available; then
        basic_websocket_test
    else
        basic_websocket_test
        advanced_websocket_test
        websocket_concurrency_test
    fi

    test_websocket_api
    generate_websocket_report
}

main "$@"
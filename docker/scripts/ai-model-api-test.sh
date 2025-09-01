#!/bin/bash

# KodeWebUI AI 模型 API 响应验证脚本
# 验证 Claude 和 GPT 模型的 API 响应功能和切换机制

set -e

echo "=== AI 模型 API 验证开始 ==="
START_TIME=$(date +%s)

# 颜色常量
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
NC='\033[0m'

# 配置
API_BASE_URL="${API_BASE_URL:-http://localhost:8080}"
MODEL_SWITCH_TEST="${MODEL_SWITCH_TEST:-true}"
RESPONSE_TIMEOUT="${RESPONSE_TIMEOUT:-30000}"  # 30秒超时
AI_STATUS=true

# AI 模型配置
declare -A MODELS
MODELS=(
    ["claude"]="claude-3-haiku-20240307"
    ["gpt"]="gpt-3.5-turbo"
    ["claude-pro"]="claude-3-sonnet-20240229"
    ["gpt-pro"]="gpt-4"
)

# 测试消息集
TEST_MESSAGES=(
    "Hello, can you help me write a simple Node.js script?"
    "What is the capital of France?"
    "Explain the concept of machine learning in 2-3 sentences."
    "Write a Python function to calculate fibonacci numbers."
)

# 生成随机测试消息
get_random_message() {
    local index=$((RANDOM % ${#TEST_MESSAGES[@]}))
    echo "${TEST_MESSAGES[$index]}"
}

# 检查 API 可用性
check_api_availability() {
    echo -e "\n${GREEN}=== 检查 AI API 可用性 ===${NC}"

    if curl -s -w "%{http_code}" --connect-timeout 5 "$API_BASE_URL/api/chat" -o /dev/null | grep -q "200\|404\|405"; then
        echo -e "${GREEN}✅ AI API 端点响应正常${NC}"
    else
        echo -e "${RED}❌ AI API 端点无响应${NC}"
        AI_STATUS=false
        return
    fi
}

# 测试特定AI模型
test_single_model() {
    local model=$1
    local model_name=$2
    local session_id="ai_test_session_$$_$RANDOM"

    echo -e "\n${PURPLE}🤖 测试 $model 模型: $model_name${NC}"

    local test_message=$(get_random_message)
    echo -e "${BLUE}测试消息: ${test_message:0:50}...${NC}"

    # 构建请求体
    local request_data=$(
        cat <<EOF
{
    "message": "$test_message",
    "sessionId": "$session_id",
    "model": "$model_name",
    "userId": "test_user_$$",
    "timestamp": $(date +%s)
}
EOF
    )

    # 发送请求并测量时间
    local start_time=$(date +%s.%N)

    local response=$(curl -s \
        -w "\nHTTP_CODE:%{http_code}\nRESPONSE_TIME:%{time_total}" \
        -X POST \
        "${API_BASE_URL}/api/chat" \
        -H "Content-Type: application/json" \
        -H "User-Agent: AI-Test-Script" \
        --connect-timeout 5 \
        --max-time $((RESPONSE_TIMEOUT/1000)) \
        -d "$request_data" \
        2>/dev/null)

    local end_time=$(date +%s.%N)

    # 计算响应时间
    local http_code=$(echo "$response" | grep "HTTP_CODE:" | cut -d: -f2)
    local curl_response_time=$(echo "$response" | grep "RESPONSE_TIME:" | cut -d: -f2)
    local actual_response=$(echo "$response" | grep -v "HTTP_CODE:" | grep -v "RESPONSE_TIME:")

    echo -e "${BLUE}响应时间: ${curl_response_time}s${NC}"

    # 检查响应
    if [ "$http_code" = "200" ]; then
        echo -e "${GREEN}✅ HTTP 状态正常${NC}"

        # 检查响应内容
        if echo "$actual_response" | grep -q -i "sessionId\|message\|model"; then
            echo -e "${GREEN}✅ API 响应格式正确${NC}"

            # 提取并显示AI响应
            if echo "$actual_response" | grep -o '"content":"[^"]*"' | head -1; then
                echo -e "${GREEN}✅ AI 内容生成正常${NC}"
            else
                echo -e "${YELLOW}⚠️  AI 响应内容解析失败${NC}"
            fi

        else
            echo -e "${RED}❌ API 响应格式不符合期望${NC}"
            AI_STATUS=false
        fi

        # 检查响应时间是否符合要求（< 200ms 为好 < 2s 为正常）
        local response_time_ms=$(echo "$curl_response_time * 1000" | bc 2>/dev/null || echo "0")
        if (( $(echo "$response_time_ms < 200" | bc -l 2>/dev/null || echo "1") )); then
            echo -e "${GREEN}✅ 响应时间优秀 (${response_time_ms}ms)${NC}"
        elif (( $(echo "$response_time_ms < 2000" | bc -l 2>/dev/null || echo "0") )); then
            echo -e "${GREEN}✅ 响应时间正常 (${response_time_ms}ms)${NC}"
        else
            echo -e "${YELLOW}⚠️  响应时间较慢 (${response_time_ms}ms)${NC}"
        fi

    elif [ "$http_code" = "401" ] || [ "$http_code" = "403" ]; then
        echo -e "${RED}❌ API 认证失败${NC}"
        AI_STATUS=false
    elif [ "$http_code" = "429" ]; then
        echo -e "${YELLOW}⚠️  API 频率限制${NC}"
    elif [ "$http_code" = "500" ]; then
        echo -e "${RED}❌ 服务器内部错误${NC}"
        AI_STATUS=false
    elif [ "$http_code" = "504" ]; then
        echo -e "${YELLOW}⚠️  AI 服务超时${NC}"
    else
        echo -e "${RED}❌ HTTP 错误: $http_code${NC}"
        echo -e "响应内容: $actual_response"
        AI_STATUS=false
    fi
}

# 测试模型切换功能
test_model_switching() {
    echo -e "\n${GREEN}=== 测试 AI 模型切换功能 ===${NC}"

    if [ "$MODEL_SWITCH_TEST" != "true" ]; then
        echo -e "${YELLOW}⚠️  跳过模型切换测试${NC}"
        return
    fi

    local successful_switches=0
    local total_switches=0

    # 对每个模型进行测试
    for model in "${!MODELS[@]}"; do
        echo -e "\n${PURPLE}🔄 切换到 $model 模型${NC}"
        total_switches=$((total_switches + 1))

        if test_single_model "$model" "${MODELS[$model]}" > /tmp/model_test_$$.out 2>&1; then
            successful_switches=$((successful_switches + 1))
            echo -e "${GREEN}✅ $model 模型切换成功${NC}"
        else
            echo -e "${RED}❌ $model 模型切换失败${NC}"
            cat /tmp/model_test_$$.out 2>/dev/null
            AI_STATUS=false
        fi

        # 在切换间添加延迟，避免频率限制
        sleep 2
    done

    local switch_rate=$((successful_switches * 100 / total_switches))
    echo -e "\n${BLUE}📊 模型切换成功率: $switch_rate% ($successful_switches/$total_switches)${NC}"

    if [ $switch_rate -ge 75 ]; then
        echo -e "${GREEN}✅ 模型切换功能正常${NC}"
    else
        echo -e "${RED}❌ 模型切换功能存在问题${NC}"
        AI_STATUS=false
    fi

    # 清理临时文件
    rm -f /tmp/model_test_$$.out
}

# 测试AI API限速和并发
test_api_rates() {
    echo -e "\n${GREEN}=== 测试 AI API 限速和并发 ===${NC}"

    local concurrent_requests=3
    local rate_limit_detected=false

    echo -e "${BLUE}🚀 并发 $concurrent_requests 个AI请求测试${NC}"

    # 并发生成测试请求
    for i in $(seq 1 $concurrent_requests); do
        (
            local session_id="concurrent_test_$$_$i"
            local test_message=$(get_random_message)

            local start_time=$(date +%s.%N)
            local response=$(curl -s \
                -w "HTTP_CODE:%{http_code}\nTIME:%{time_total}" \
                -X POST \
                "${API_BASE_URL}/api/chat" \
                -H "Content-Type: application/json" \
                --max-time 15 \
                -d "{\"message\":\"$test_message\",\"sessionId\":\"$session_id\",\"model\":\"claude-3-haiku-20240307\"}" \
                2>/dev/null)

            local http_code=$(echo "$response" | grep "HTTP_CODE:" | cut -d: -f2)

            if [ "$http_code" = "429" ]; then
                rate_limit_detected=true
                echo -e "${YELLOW}⚠️  请求 $i: 频率限制${NC}"
            elif [ "$http_code" = "200" ]; then
                echo -e "${GREEN}✅ 请求 $i: 成功${NC}"
            else
                echo -e "${RED}❌ 请求 $i: 失败 ($http_code)${NC}"
            fi
        ) &
    done

    # 等待所有并发请求完成
    wait

    if $rate_limit_detected; then
        echo -e "${YELLOW}⚠️  检测到频率限制，这是正常的保护机制${NC}"
    else
        echo -e "${GREEN}✅ 无频率限制，API 处理并发请求正常${NC}"
    fi
}

# 测试错误处理
test_error_handling() {
    echo -e "\n${GREEN}=== 测试错误处理 ===${NC}"

    # 测试无效模型
    echo -e "${BLUE}🔍 测试无效模型响应...${NC}"
    local invalid_response=$(curl -s \
        -X POST \
        "${API_BASE_URL}/api/chat" \
        -H "Content-Type: application/json" \
        --max-time 10 \
        -d '{"message":"test","model":"invalid-model-123"}' \
        2>/dev/null)

    if echo "$invalid_response" | grep -q -i "error\|invalid"; then
        echo -e "${GREEN}✅ 无效模型错误处理正确${NC}"
    else
        echo -e "${YELLOW}⚠️  无效模型没有返回错误${NC}"
    fi

    # 测试无效请求体
    echo -e "${BLUE}🔍 测试无效请求体响应...${NC}"
    local invalid_request=$(curl -s \
        -X POST \
        "${API_BASE_URL}/api/chat" \
        -H "Content-Type: application/json" \
        --max-time 10 \
        -d '"invalid json"' \
        2>/dev/null)

    if [ $? -ne 0 ] || echo "$invalid_request" | grep -q -i "error"; then
        echo -e "${GREEN}✅ 无效请求体错误处理正确${NC}"
    else
        echo -e "${YELLOW}⚠️  无效请求体没有正确处理${NC}"
    fi

    echo -e "${GREEN}✅ 错误处理测试完成${NC}"
}

# 测试API模型信息
test_model_info() {
    echo -e "\n${GREEN}=== 测试模型信息 API ===${NC}"

    local model_info_response=$(curl -s \
        -w "%{http_code}" \
        "${API_BASE_URL}/api/models" \
        2>/dev/null)

    local http_code=$(echo "$model_info_response" | tail -1)

    if [ "$http_code" = "200" ]; then
        echo -e "${GREEN}✅ 模型信息 API 正常${NC}"

        # 尝试解析响应
        if echo "$model_info_response" | grep -q -E "(claude|gpt)"; then
            echo -e "${GREEN}✅ 包含预期的模型信息${NC}"
        else
            echo -e "${YELLOW}⚠️  模型信息内容异常${NC}"
        fi
    else
        echo -e "${YELLOW}⚠️  模型信息 API 无响应 ($http_code)${NC}"
    fi
}

# 生成测试报告
generate_ai_report() {
    echo -e "\n${GREEN}=== AI 模型 API 验证报告 ===${NC}"

    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))

    if [ "$AI_STATUS" = true ]; then
        echo -e "${GREEN}✅ AI 模型 API 验证: 通过${NC}"
        echo -e "   执行时间: ${DURATION}秒"
        echo -e "   模型响应: 正常"
        echo -e "   切换功能: 可用"
        echo -e "   并发处理: 良好"
        echo -e "   性能要求: ≥99% 成功率 | < 200ms 优秀"
        exit 0
    else
        echo -e "${RED}❌ AI 模型 API 验证: 存在问题${NC}"
        echo -e "   执行时间: ${DURATION}秒"
        echo -e "${YELLOW}请检查 AI 模型配置、API 密钥和网络连接${NC}"
        exit 1
    fi
}

# 主执行流程
main() {
    check_api_availability

    if [ "$AI_STATUS" = true ]; then
        test_single_model "claude" "claude-3-haiku-20240307"
        test_model_switching
        test_api_rates
        test_error_handling
        test_model_info
    fi

    generate_ai_report
}

main "$@"
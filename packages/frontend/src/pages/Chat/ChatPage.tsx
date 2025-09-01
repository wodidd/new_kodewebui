import React, { useEffect, useState } from 'react'
import { useChatStore } from '../../store/chatStore'
import { useToolStore } from '../../store/toolStore'
import { ChatMessage } from '../../components/chat/ChatMessage'
import { ChatInput } from '../../components/chat/ChatInput'
import { SessionList } from '../../components/chat/SessionList'
import { ToolPanel } from '../../components/chat/ToolPanel'
import { Button } from '../../components/ui/Button'
import { useWebSocket } from '../../hooks/useWebSocket'

const ChatPage: React.FC = () => {
  const [showToolPanel, setShowToolPanel] = useState(false)

  const {
    sessions,
    activeSessionId,
    setActiveSession,
    createSession,
    addMessage,
    setLoading,
    isLoading
  } = useChatStore()

  const { executions, updateExecutionStatus } = useToolStore()
  const activeSession = sessions.find(s => s.id === activeSessionId)
  const sessionExecutions = executions.filter(e => e.sessionId === activeSessionId)

  // Connect to WebSocket for real-time updates
  const { sendMessage, lastMessage, readyState } = useWebSocket('ws://localhost:3001')

  // Handle incoming WebSocket messages
  useEffect(() => {
    if (lastMessage) {
      switch (lastMessage.type) {
        case 'message':
          if (lastMessage.data.sessionId === activeSessionId) {
            addMessage(lastMessage.data.sessionId, {
              role: lastMessage.data.role,
              content: lastMessage.data.content,
              model: lastMessage.data.model
            })
          }
          break
        case 'tool_execution':
          updateExecutionStatus(
            lastMessage.data.executionId,
            lastMessage.data.status,
            lastMessage.data.result,
            lastMessage.data.error
          )
          break
      }
    }
  }, [lastMessage, addMessage, updateExecutionStatus, activeSessionId])

  // Update connection status based on WebSocket state
  const isConnected = readyState === WebSocket.OPEN

  // Initialize with a session if none exists
  useEffect(() => {
    if (sessions.length === 0) {
      const sessionId = createSession()
      setActiveSession(sessionId)
    } else if (!activeSessionId && sessions.length > 0) {
      setActiveSession(sessions[0].id)
    }
  }, [sessions.length, activeSessionId, createSession, setActiveSession])

  const handleSendMessage = async (content: string) => {
    if (!activeSessionId) return

    setLoading(true)

    // Add user message
    addMessage(activeSessionId, {
      role: 'user',
      content,
      model: activeSession?.model
    })

    // Send message via WebSocket if connected
    if (isConnected) {
      sendMessage({
        type: 'send_message',
        data: {
          sessionId: activeSessionId,
          content,
          model: activeSession?.model
        }
      })
    } else {
      // Simulate AI response (fallback when WebSocket not connected)
      setTimeout(() => {
        addMessage(activeSessionId, {
          role: 'assistant',
          content: '这是AI的回复。我正在处理您的请求...',
          model: activeSession?.model
        })
        setLoading(false)
      }, 1000)
    }
  }

  const handleSessionSelect = (sessionId: string | null) => {
    setActiveSession(sessionId)
  }

  return (
    <div className="h-full flex">
      {/* Sidebar - Sessions */}
      <div className="w-80 bg-gray-50 dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700">
        <SessionList
          onSessionSelect={handleSessionSelect}
          activeSessionId={activeSessionId}
        />
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                {activeSession?.title || '聊天会话'}
              </h1>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {activeSession?.model === 'claude' ? 'Claude' : 'GPT'} {activeSession?.messages.length} 条消息
              </span>
              {/* Connection Status */}
              <div className="flex items-center text-xs">
                <div className={`w-2 h-2 rounded-full mr-1 ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                {isConnected ? '连接正常' : '连接中断'}
              </div>
            </div>
            <div className="flex items-center space-x-2">
              {/* Tool Panel Toggle */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowToolPanel(!showToolPanel)}
                className={showToolPanel ? 'bg-blue-50 border-blue-300 text-blue-700' : ''}
              >
                🛠️ 工具
              </Button>
              {activeSession && (
                <select
                  value={activeSession.model}
                  onChange={(_e) => {
                    // TODO: Update session model
                    // console.log('Model changed to:', e.target.value)
                  }}
                  className="text-sm border border-gray-300 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-800"
                >
                  <option value="claude">Claude</option>
                  <option value="gpt">GPT</option>
                </select>
              )}
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex">
          {/* Messages Area */}
          <div className={`${showToolPanel ? 'flex-1' : 'w-full'} flex flex-col`}>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {activeSession && activeSession.messages.map((message) => (
                <ChatMessage
                  key={message.id}
                  message={message}
                />
              ))}

              {/* Tool executions */}
              {sessionExecutions.map((execution) => (
                <div key={execution.id} className="flex justify-start">
                  <div className="bg-green-100 dark:bg-green-900 px-4 py-2 rounded-lg max-w-md">
                    <div className="text-sm text-green-800 dark:text-green-200">
                      🔧 执行工具: {execution.toolId}
                    </div>
                    <div className="text-xs text-green-600 dark:text-green-300 mt-1">
                      状态: {execution.status}
                      {execution.progress && ` (${execution.progress}%)`}
                    </div>
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 dark:bg-gray-700 px-4 py-3 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-current border-t-transparent"></div>
                      <span className="text-sm text-gray-600 dark:text-gray-300">AI 正在思考...</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Input Area */}
            <div className="border-t border-gray-200 dark:border-gray-700">
              <ChatInput
                onSendMessage={handleSendMessage}
                disabled={isLoading}
                placeholder={activeSession ? `向 ${activeSession.model} 发送消息...` : '选择或创建会话...'}
              />
            </div>
          </div>

          {/* Tool Panel */}
          {showToolPanel && activeSessionId && (
            <div className="w-96">
              <ToolPanel
                sessionId={activeSessionId}
                onClose={() => setShowToolPanel(false)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default ChatPage
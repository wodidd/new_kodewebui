import React from 'react'
import { ChatSession, useChatStore } from '../../store/chatStore'
import { Button } from '../ui/Button'

interface SessionListProps {
  onSessionSelect: (sessionId: string | null) => void
  activeSessionId: string | null
}

const SessionList: React.FC<SessionListProps> = ({ onSessionSelect, activeSessionId }) => {
  const { sessions, createSession, deleteSession } = useChatStore()

  const handleNewSession = () => {
    const sessionId = createSession() // This returns a string
    onSessionSelect(sessionId)
  }

  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-gray-800">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          聊天会话
        </h2>
        <Button
          onClick={handleNewSession}
          className="w-full mt-3"
          size="sm"
        >
          新对话
        </Button>
      </div>

      {/* Sessions */}
      <div className="flex-1 overflow-y-auto p-2">
        {sessions.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              还没有会话
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
              点击上方开始新对话
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {sessions.map((session) => (
              <SessionItem
                key={session.id}
                session={session}
                isActive={session.id === activeSessionId}
                onSelect={() => onSessionSelect(session.id)}
                onDelete={() => deleteSession(session.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Model Selector */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        <label className="block text-xs text-gray-600 dark:text-gray-300 mb-2">
          默认模型
        </label>
        <select className="w-full text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 py-1">
          <option value="claude">Claude</option>
          <option value="gpt">GPT</option>
        </select>
      </div>
    </div>
  )
}

interface SessionItemProps {
  session: ChatSession
  isActive: boolean
  onSelect: () => void
  onDelete: () => void
}

const SessionItem: React.FC<SessionItemProps> = ({ session, isActive, onSelect, onDelete }) => {
  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString() + ' ' + new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm('确定要删除这个会话吗？')) {
      onDelete()
    }
  }

  return (
    <div
      className={`p-3 rounded-lg cursor-pointer transition-colors ${
        isActive
          ? 'bg-blue-50 dark:bg-blue-900/20 border border-blue-300 dark:border-blue-700'
          : 'hover:bg-gray-100 dark:hover:bg-gray-700'
      }`}
      onClick={onSelect}
    >
      <div className="flex justify-between items-start">
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-gray-900 dark:text-white truncate">
            {session.title}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {session.messages.length > 0 ? `${session.messages.length} 条消息` : '空对话'}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500">
            {formatTime(session.updatedAt)}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDeleteClick}
          className="text-gray-400 hover:text-red-500 ml-2 p-1 h-auto"
        >
          🗑️
        </Button>
      </div>
    </div>
  )
}

export { SessionList }
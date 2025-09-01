import React from 'react'
import { ChatMessage as ChatMessageType } from '../../store/chatStore'

interface ChatMessageProps {
  message: ChatMessageType
  className?: string
}

const ChatMessage: React.FC<ChatMessageProps> = ({ message, className = '' }) => {
  const isUser = message.role === 'user'

  return (
    <div
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4 ${className}`}
    >
      <div
        className={`max-w-3xl px-4 py-3 rounded-lg ${
          isUser
            ? 'bg-blue-600 text-white'
            : 'bg-gray-100 text-gray-900 dark:bg-gray-700 dark:text-white'
        }`}
      >
        <div className="flex items-center gap-2 mb-2">
          <span className="text-sm font-medium">
            {isUser ? '您' : message.model === 'claude' ? 'Claude' : 'GPT'}
          </span>
          <span className="text-xs opacity-70">
            {new Date(message.timestamp).toLocaleTimeString()}
          </span>
        </div>
        <div className="text-sm leading-relaxed whitespace-pre-wrap">
          {message.content}
        </div>
        {message.model && (
          <div className="mt-2 text-xs opacity-50">
            模型: {message.model}
          </div>
        )}
      </div>
    </div>
  )
}

export { ChatMessage }
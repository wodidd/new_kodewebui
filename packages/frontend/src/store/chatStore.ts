import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type AIModel = 'claude' | 'gpt'
export type MessageRole = 'user' | 'assistant' | 'system'

export interface ChatMessage {
  id: string
  role: MessageRole
  content: string
  timestamp: number
  model?: AIModel
}

export interface ChatSession {
  id: string
  title: string
  messages: ChatMessage[]
  model: AIModel
  createdAt: number
  updatedAt: number
}

interface ChatState {
  // Sessions
  sessions: ChatSession[]
  activeSessionId: string | null

  // UI State
  isLoading: boolean
  error: string | null

  // Actions
  createSession: (model?: AIModel) => string
  setActiveSession: (sessionId: string | null) => void
  deleteSession: (sessionId: string) => void

  // Messages
  addMessage: (sessionId: string, message: Omit<ChatMessage, 'id' | 'timestamp'>) => void
  clearMessages: (sessionId: string) => void

  // UI Actions
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      sessions: [],
      activeSessionId: null,
      isLoading: false,
      error: null,

      createSession: (model: AIModel = 'claude'): string => {
        const newSession: ChatSession = {
          id: Date.now().toString(),
          title: `新对话 ${new Date().toLocaleString()}`,
          messages: [],
          model,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }

        set((state) => ({
          sessions: [newSession, ...state.sessions],
          activeSessionId: newSession.id,
        }))

        return newSession.id
      },

      setActiveSession: (sessionId: string | null) => {
        set({ activeSessionId: sessionId })
      },

      deleteSession: (sessionId: string) => {
        set((state) => {
          const sessions = state.sessions.filter(s => s.id !== sessionId)
          const activeSessionId = state.activeSessionId === sessionId
            ? (sessions[0]?.id || null)
            : state.activeSessionId

          return { sessions, activeSessionId }
        })
      },

      addMessage: (sessionId: string, messageData: Omit<ChatMessage, 'id' | 'timestamp'>) => {
        const newMessage: ChatMessage = {
          ...messageData,
          id: Date.now().toString() + Math.random(),
          timestamp: Date.now(),
        }

        set((state) => ({
          sessions: state.sessions.map(session =>
            session.id === sessionId
              ? {
                  ...session,
                  messages: [...session.messages, newMessage],
                  updatedAt: Date.now(),
                  title: session.messages.length === 0 && messageData.role === 'user'
                    ? messageData.content.slice(0, 50) + (messageData.content.length > 50 ? '...' : '')
                    : session.title
                }
              : session
          )
        }))
      },

      clearMessages: (sessionId: string) => {
        set((state) => ({
          sessions: state.sessions.map(session =>
            session.id === sessionId
              ? { ...session, messages: [] }
              : session
          )
        }))
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading })
      },

      setError: (error: string | null) => {
        set({ error })
      },
    }),
    {
      name: 'chat-storage',
      partialize: (state) => ({
        sessions: state.sessions,
        activeSessionId: state.activeSessionId,
      }),
    }
  )
)
import axios, { AxiosResponse } from 'axios'

// Set base URL based on environment
const baseURL = 'http://localhost:3001/api'

// Create axios instance
const api = axios.create({
  baseURL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor for error handling
api.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('token')
      delete api.defaults.headers.Authorization
      window.location.href = '/auth/login'
    }
    return Promise.reject(error.response?.data || error.message)
  }
)

// Export the axios instance
export default api

// Chat API
export const chatApi = {
  sendMessage: async (message: string, sessionId: string, model: string = 'claude') => {
    return api.post('/chat/message', { message, sessionId, model })
  },

  getMessages: async (sessionId: string) => {
    return api.get(`/chat/messages/${sessionId}`)
  },

  createSession: async (model: string = 'claude') => {
    return api.post('/chat/sessions', { model })
  },

  getSessions: async () => {
    return api.get('/chat/sessions')
  },

  deleteSession: async (sessionId: string) => {
    return api.delete(`/chat/sessions/${sessionId}`)
  },
}

// Tool API
export const toolApi = {
  getTools: async () => {
    return api.get('/tools')
  },

  executeTool: async (toolId: string, sessionId: string, parameters: any) => {
    return api.post('/tools/execute', { toolId, sessionId, parameters })
  },

  getExecutionStatus: async (executionId: string) => {
    return api.get(`/tools/execution/${executionId}`)
  },

  cancelExecution: async (executionId: string) => {
    return api.post(`/tools/execution/${executionId}/cancel`)
  },
}

// Progress API
export const progressApi = {
  getExecutionProgress: async (executionId: string) => {
    return api.get(`/progress/${executionId}`)
  },

  getProgressStream: async (executionId: string) => {
    return api.get(`/progress/${executionId}/stream`)
  },
}
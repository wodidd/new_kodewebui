import { create } from 'zustand'

export interface Tool {
  id: string
  name: string
  description: string
  parameters: ToolParameter[]
}

export interface ToolParameter {
  name: string
  type: string
  description: string
  required: boolean
}

export interface ToolExecution {
  id: string
  toolId: string
  sessionId: string
  status: 'pending' | 'running' | 'completed' | 'failed'
  parameters: Record<string, any>
  result?: any
  error?: string
  progress?: number
  startedAt: number
  completedAt?: number
}

interface ToolState {
  // Available tools
  tools: Tool[]
  toolsLoading: boolean

  // Executions
  executions: ToolExecution[]

  // Selected tool
  selectedToolId: string | null

  // Actions
  fetchTools: () => Promise<void>
  selectTool: (toolId: string | null) => void
  executeTool: (toolId: string, sessionId: string, parameters: Record<string, any>) => Promise<void>
  updateExecutionStatus: (executionId: string, status: ToolExecution['status'], result?: any, error?: string) => void
  clearExecutions: (sessionId: string) => void
}

export const useToolStore = create<ToolState>((set, get) => ({
  tools: [
    {
      id: 'code_executor',
      name: '代码执行器',
      description: '执行Python或其他语言代码',
      parameters: [
        { name: 'code', type: 'string', description: '要执行的代码', required: true },
        { name: 'language', type: 'string', description: '编程语言', required: false },
      ]
    },
    {
      id: 'file_reader',
      name: '文件读取器',
      description: '读取文件内容',
      parameters: [
        { name: 'path', type: 'string', description: '文件路径', required: true },
      ]
    }
  ], // Mock tools for now
  toolsLoading: false,
  executions: [],
  selectedToolId: null,

  fetchTools: async () => {
    set({ toolsLoading: true })
    try {
      // TODO: Fetch tools from backend
      // const response = await api.get('/tools')
      // set({ tools: response.data.tools })
      set({ toolsLoading: false })
    } catch {
      set({ toolsLoading: false })
    }
  },

  selectTool: (toolId: string | null) => {
    set({ selectedToolId: toolId })
  },

  executeTool: async (toolId: string, sessionId: string, parameters: Record<string, any>) => {
    const executionId = Date.now().toString()

    const execution: ToolExecution = {
      id: executionId,
      toolId,
      sessionId,
      status: 'pending',
      parameters,
      startedAt: Date.now(),
    }

    set((state) => ({
      executions: [...state.executions, execution],
    }))

    // Simulate tool execution
    setTimeout(() => {
      get().updateExecutionStatus(executionId, 'completed', { output: '执行结果' })
    }, 2000)
  },

  updateExecutionStatus: (executionId: string, status: ToolExecution['status'], result?: any, error?: string) => {
    set((state) => ({
      executions: state.executions.map(exec =>
        exec.id === executionId
          ? {
              ...exec,
              status,
              result,
              error,
              progress: status === 'completed' ? 100 : exec.progress,
              completedAt: status === 'completed' || status === 'failed' ? Date.now() : exec.completedAt
            }
          : exec
      )
    }))
  },

  clearExecutions: (sessionId: string) => {
    set((state) => ({
      executions: state.executions.filter(exec => exec.sessionId !== sessionId)
    }))
  },
}))
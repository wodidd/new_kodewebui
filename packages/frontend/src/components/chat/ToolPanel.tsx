import React, { useState } from 'react'
import { useToolStore } from '../../store/toolStore'
import { useChatStore } from '../../store/chatStore'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'

interface ToolPanelProps {
  sessionId: string
  onClose?: () => void
}

const ToolPanel: React.FC<ToolPanelProps> = ({ sessionId, onClose }) => {
  const { tools, selectTool, selectedToolId, executeTool, executions } = useToolStore()
  const { activeSessionId } = useChatStore()
  const [toolParams, setToolParams] = useState<Record<string, any>>({})

  const selectedTool = tools.find(t => t.id === selectedToolId)
  const sessionExecutions = executions.filter(e =>
    e.sessionId === sessionId && e.sessionId === activeSessionId
  )

  const handleToolSelect = (toolId: string) => {
    selectTool(toolId)
    setToolParams({})
  }

  const handleParamChange = (paramName: string, value: any) => {
    setToolParams(prev => ({
      ...prev,
      [paramName]: value
    }))
  }

  const handleExecute = async () => {
    if (!selectedToolId) return

    await executeTool(selectedToolId, sessionId, toolParams)
  }

  const clearParams = () => {
    setToolParams({})
  }

  return (
    <div className="bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 p-4 h-full overflow-y-auto">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
          🛠️ 工具面板
        </h3>
        {onClose && (
          <Button variant="ghost" size="sm" onClick={onClose}>
            ✕
          </Button>
        )}
      </div>

      {/* Tool Selection */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          选择工具
        </label>
        <div className="space-y-2">
          {tools.map((tool) => (
            <div
              key={tool.id}
              className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                selectedToolId === tool.id
                  ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-700'
                  : 'border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
              onClick={() => handleToolSelect(tool.id)}
            >
              <div className="flex items-center space-x-2">
                <div className="text-lg">🔧</div>
                <div>
                  <h4 className="font-medium text-gray-900 dark:text-white">
                    {tool.name}
                  </h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {tool.description}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tool Parameters */}
      {selectedTool && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-medium text-gray-900 dark:text-white">
              参数配置
            </h4>
            <Button variant="ghost" size="sm" onClick={clearParams}>
              重置
            </Button>
          </div>
          <div className="space-y-3">
            {selectedTool.parameters.map((param) => (
              <div key={param.name}>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {param.name}
                  {param.required && <span className="text-red-500">*</span>}
                </label>
                <div>
                  {param.type === 'string' ? (
                    <Input
                      type="text"
                      value={toolParams[param.name] || ''}
                      onChange={(e) => handleParamChange(param.name, e.target.value)}
                      placeholder={param.description}
                      className="w-full"
                    />
                  ) : param.type === 'number' ? (
                    <Input
                      type="number"
                      value={toolParams[param.name] || ''}
                      onChange={(e) => handleParamChange(param.name, parseFloat(e.target.value))}
                      placeholder={param.description}
                      className="w-full"
                    />
                  ) : param.type === 'boolean' ? (
                    <label className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={toolParams[param.name] || false}
                        onChange={(e) => handleParamChange(param.name, e.target.checked)}
                        className="w-4 h-4 text-blue-600 bg-gray-100 rounded focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {param.description}
                      </span>
                    </label>
                  ) : (
                    <Input
                      type="text"
                      value={toolParams[param.name] || ''}
                      onChange={(e) => handleParamChange(param.name, e.target.value)}
                      placeholder={param.description}
                      className="w-full"
                    />
                  )}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {param.description}
                </p>
              </div>
            ))}
          </div>
          <Button onClick={handleExecute} className="w-full mt-4" size="sm">
            执行工具
          </Button>
        </div>
      )}

      {/* Execution History */}
      {sessionExecutions.length > 0 && (
        <div className="mb-6">
          <h4 className="font-medium text-gray-900 dark:text-white mb-3">
            执行历史
          </h4>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {sessionExecutions.map((execution) => (
              <div
                key={execution.id}
                className="p-3 rounded-lg bg-gray-50 dark:bg-gray-700 border"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {execution.toolId}
                  </span>
                  <span
                    className={`text-xs px-2 py-1 rounded ${
                      execution.status === 'completed'
                        ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                        : execution.status === 'running'
                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                        : execution.status === 'failed'
                        ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                        : 'bg-gray-100 text-gray-800 dark:bg-gray-600 dark:text-gray-200'
                    }`}
                  >
                    {execution.status}
                  </span>
                </div>
                {execution.progress !== undefined && execution.progress < 100 && (
                  <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                    <div
                      className="bg-blue-600 h-2 rounded-full"
                      style={{ width: `${execution.progress}%` }}
                    ></div>
                  </div>
                )}
                {execution.result && (
                  <div className="text-xs text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 p-2 rounded mt-2">
                    <strong>结果:</strong> {JSON.stringify(execution.result, null, 2)}
                  </div>
                )}
                {execution.error && (
                  <div className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 p-2 rounded mt-2">
                    <strong>错误:</strong> {execution.error}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export { ToolPanel }
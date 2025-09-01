import React from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'

const DashboardPage: React.FC = () => {
  const features = [
    {
      title: 'AI 聊天',
      description: '与智能AI模型进行对话，支持多种语言和技术问题解答',
      icon: '💬',
      href: '/chat'
    },
    {
      title: '多模型支持',
      description: '集成Claude和GPT模型，满足不同的对话需求',
      icon: '🤖',
      href: '/chat'
    },
    {
      title: '工具执行',
      description: '集成MCP工具执行器，支持代码执行和工作流自动化',
      icon: '🔧',
      href: '/chat'
    },
    {
      title: '实时协作',
      description: 'WebSocket实时通信，支持多人协同工作',
      icon: '⚡',
      href: '/chat'
    }
  ]

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-white">
          KodeWebUI 控制台
        </h1>
        <p className="mt-2 text-lg text-gray-600 dark:text-gray-300">
          智能聊天界面和工具执行平台
        </p>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <Link to="/chat">
          <Button size="lg" className="w-full sm:w-auto min-w-[200px]">
            开始新对话
          </Button>
        </Link>
      </div>

      {/* Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {features.map((feature, index) => (
          <div
            key={index}
            className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow"
          >
            <div className="text-4xl mb-4">{feature.icon}</div>
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              {feature.title}
            </h3>
            <p className="text-gray-600 dark:text-gray-300 text-sm mb-4">
              {feature.description}
            </p>
            <Link to={feature.href}>
              <Button variant="outline" size="sm" className="w-full">
                进入
              </Button>
            </Link>
          </div>
        ))}
      </div>

      {/* Recent Sessions */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
        <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
          最近会话
        </h2>
        <p className="text-gray-600 dark:text-gray-300">
          您还没有任何对话会话。点击上方按钮开始您的第一个对话吧！
        </p>
      </div>
    </div>
  )
}

export default DashboardPage
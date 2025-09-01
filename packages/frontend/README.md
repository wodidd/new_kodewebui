# KodeWebUI 组件库

基于 React 18、TypeScript 5 和 Tailwind CSS 的完整UI组件库，为KodeWebUI的前端界面开发提供基础组件和设计系统。

## 🚀 技术栈

- **React 18** (Create Root API、Suspense)
- **TypeScript 5** (最新特性、严格类型)
- **Tailwind CSS** (原子化CSS、自定义主题)
- **Vite** (快速开发、热重载)
- **Zustand** (轻量级状态管理)
- **Class Variance Authority** (样式变体管理)

## 📁 项目结构

```
packages/frontend/
├── src/
│   ├── components/
│   │   ├── ui/                    # 基础UI组件
│   │   │   ├── Button.tsx        # 多样式按钮组件
│   │   │   ├── Input.tsx         # 输入框组件
│   │   │   ├── Spinner.tsx       # 加载指示器
│   │   │   └── Alert.tsx         # 提示信息组件
│   │   └── chat/                 # 聊天专用组件
│   │       └── ChatMessage.tsx   # 聊天消息组件
│   ├── store/                    # 状态管理
│   │   └── themeStore.ts         # 主题状态管理
│   ├── utils/                    # 工具函数
│   │   └── cn.ts                 # 类名合并工具
│   ├── types/                    # 类型定义 (待完善)
│   ├── hooks/                    # 自定义Hooks (待实现)
│   ├── index.ts                  # 主导出文件
│   ├── App.tsx                   # 主应用组件
│   ├── main.tsx                  # 应用入口
│   ├── index.css                 # 全局样式和主题变量
│   └── App.css                   # 应用特定样式
├── public/                       # 静态资源
├── package.json                  # 项目配置
├── tsconfig.json                 # TypeScript配置
├── vite.config.ts                # Vite配置
├── tailwind.config.js            # Tailwind配置
└── postcss.config.js             # PostCSS配置
```

## 🎨 主题系统

组件库实现了完整的主题系统，支持：

- **亮色/暗色模式切换**
- **CSS自定义属性** 用于色彩变量
- **自动主题检测** (跟随系统设置)
- **持久化主题设置** (本地存储)

### 主题使用

```tsx
import { useThemeStore } from './store/themeStore'

function ThemeToggle() {
  const { theme, setTheme, toggleTheme } = useThemeStore()

  return (
    <button onClick={toggleTheme}>
      切换到{theme === 'light' ? '暗色' : '亮色'}模式
    </button>
  )
}
```

## 🧩 组件库

### 基础UI组件

| 组件 | 状态 | 描述 |
|------|------|------|
| `Button` | ✅ 完成 | 多样式按钮，支持变体和尺寸 |
| `Input` | ✅ 完成 | 输入框组件，支持错误状态 |
| `Spinner` | ✅ 完成 | 加载指示器 |
| `Alert` | ✅ 完成 | 提示信息组件 |

### 聊天组件

| 组件 | 状态 | 描述 |
|------|------|------|
| `ChatMessage` | ✅ 完成 | 聊天消息显示组件 |
| `ChatInput` | ⏳ 待实现 | 聊天输入组件 |
| `Conversation` | ⏳ 待实现 | 会话容器组件 |

### 工具界面组件

| 组件 | 状态 | 描述 |
|------|------|------|
| `ToolCard` | ⏳ 待实现 | 工具卡片组件 |
| `ToolExecutionPanel` | ⏳ 待实现 | 工具执行面板 |
| `ProgressBar` | ⏳ 待实现 | 进度条组件 |

### 布局组件

| 组件 | 状态 | 描述 |
|------|------|------|
| `Header` | ⏳ 待实现 | 页面头部组件 |
| `Sidebar` | ⏳ 待实现 | 侧边栏组件 |
| `MainLayout` | ⏳ 待实现 | 主布局组件 |

## 🚀 快速开始

1. 安装依赖
```bash
npm install
```

2. 运行开发服务器
```bash
npm run dev
```

3. 构建生产版本
```bash
npm run build
```

## 📦 使用组件库

```tsx
import {
  Button,
  Input,
  Alert,
  ChatMessage,
  useThemeStore
} from '@kodewebui/frontend'

function App() {
  const { theme, toggleTheme } = useThemeStore()

  return (
    <div>
      <Button variant="primary" onClick={toggleTheme}>
        切换主题
      </Button>
      <Input placeholder="输入消息..." />
      <Alert>欢迎使用 KodeWebUI 组件库！</Alert>
    </div>
  )
}
```

## 🔧 开发计划

- [x] 设置项目结构和配置
- [x] 实现主题系统
- [x] 完成基础UI组件
- [x] 实现聊天专用组件
- [ ] 完成工具界面组件
- [ ] 实现布局组件
- [ ] 添加单元测试
- [ ] 配置组件文档

## 📋 注意事项

目前组件库已建立完整架构，已实现的组件可以立即使用。剩余的组件将按照开发计划逐步完成。

所有组件都支持TypeScript类型定义，遵循一致的设计规范，使用Tailwind CSS进行样式管理。
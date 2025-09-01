import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'light' | 'dark' | 'auto'

interface ThemeState {
  theme: Theme
  resolvedTheme: 'light' | 'dark'
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      resolvedTheme: 'light',

      setTheme: (theme: Theme) => {
        const resolvedTheme = theme === 'auto'
          ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
          : theme

        set({ theme, resolvedTheme })

        // 更新 document 和 body 的类名
        updateThemeClass(resolvedTheme)
      },

      toggleTheme: () => {
        const current = get().resolvedTheme
        const newTheme = current === 'light' ? 'dark' : 'light'
        get().setTheme(newTheme)
      },
    }),
    {
      name: 'theme-storage',
      onRehydrateStorage: () => (state) => {
        if (state) {
          updateThemeClass(state.resolvedTheme)
        }
      },
    }
  )
)

// 更新主题函数
function updateThemeClass(theme: 'light' | 'dark') {
  const root = document.documentElement
  const body = document.body

  if (theme === 'dark') {
    root.setAttribute('data-theme', 'dark')
    body.classList.add('dark')
  } else {
    root.removeAttribute('data-theme')
    body.classList.remove('dark')
  }
}

// 监听系统主题变化
if (typeof window !== 'undefined') {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

  mediaQuery.addEventListener('change', () => {
    const themeStore = useThemeStore.getState()
    if (themeStore.theme === 'auto') {
      themeStore.setTheme('auto') // 触发重新计算
    }
  })
}
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '~': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    open: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false, // 生产环境禁用sourcemaps减小包大小
    minify: 'esbuild', // 使用esbuild进行最快压缩
    rollupOptions: {
      output: {
        // 代码分割配置
        manualChunks: {
          // React核心库
          'react-core': ['react', 'react-dom'],
          // 路由库
          'router': ['react-router-dom'],
          // 状态管理
          'state': ['zustand'],
          // UI组件库
          'ui-components': ['class-variance-authority', 'clsx', 'tailwind-merge'],
          // Web Vitals库
          'web-vitals': ['web-vitals']
        },
        // 文件名格式配置（带hash）
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId ? chunkInfo.facadeModuleId.split('/').pop() : 'chunk'
          return `js/${facadeModuleId}-[hash].js`
        },
        assetFileNames: (assetInfo) => {
          if (assetInfo.name?.endsWith('.css')) {
            return `css/[name]-[hash][extname]`
          }
          return `assets/[name]-[hash][extname]`
        }
      }
    },
    // 构建分析
    reportCompressedSize: true,
    // 浏览器兼容性
    target: 'es2015',
    // CSS代码分割
    cssCodeSplit: true,
  },
})
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 开发期把 /api 代理到本地后端，避免跨域；生产用 nginx 反代同样前缀。
export default defineConfig({
  plugins: [react()],
  build: {
    // antd + 图标本身就是大包，按 vendor 拆开：业务代码改动不会让整个 vendor 缓存失效
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          'antd-vendor': ['antd', '@ant-design/icons'],
          query: ['@tanstack/react-query'],
        },
      },
    },
    chunkSizeWarningLimit: 1400,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        // WebSocket 通道（/api/v1/ws）走同一条代理
        ws: true,
      },
    },
  },
})

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // 代理火山方舟 Agent Plan API
      '/api/plan': {
        target: 'https://ark.cn-beijing.volces.com',
        changeOrigin: true,
      },
    },
  },
})

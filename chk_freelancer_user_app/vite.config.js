import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  // 部署基路径：生产 /freelancer/（VITE_BASE 注入），本地默认 /
  base: process.env.VITE_BASE || '/',
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) }
  },
  server: {
    host: '0.0.0.0',
    port: 5175,
    open: true,
    proxy: {
      // C 端接单人服务，接口前缀 /api/user
      '/api': {
        target: 'http://127.0.0.1:9903',
        changeOrigin: true
      }
    }
  },
  build: { outDir: 'dist', chunkSizeWarningLimit: 1500 }
})

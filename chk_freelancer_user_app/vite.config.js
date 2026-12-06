import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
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

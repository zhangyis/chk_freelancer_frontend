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
    port: 5174,
    open: true,
    proxy: {
      // 管理后台服务，接口前缀 /api/admin
      '/api': {
        target: 'http://127.0.0.1:9902',
        changeOrigin: true,
        configure: (proxy) => {
          // 开发期浏览器同源访问本代理，9902 的 CORS 白名单未含 5174，
          // 转发时去掉 Origin，避免后端按跨域拒绝（Invalid CORS request / 403）。
          // 生产由网关同源转发，不受影响。
          proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'))
        }
      }
    }
  },
  build: { outDir: 'dist', chunkSizeWarningLimit: 1500 }
})

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  // 部署子路径：生产由 VITE_BASE 注入（如 /business/、/admin/），本地默认 /
  base: process.env.VITE_BASE || '/',
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) }
  },
  server: {
    host: '0.0.0.0',
    port: 5174,
    open: true,
    proxy: {
      // 作品素材由 C 端 9903 提供（/api/user/open/work-file/...），后台审核页需同源预览，
      // 开发期按前缀分流到 9903；生产由网关按 /api/user/** 路由到 user 服务，口径一致。
      '/api/user': {
        target: 'http://127.0.0.1:9903',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'))
        }
      },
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

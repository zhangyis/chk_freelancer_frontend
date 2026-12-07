import { createRouter, createWebHashHistory } from 'vue-router'
import { getToken } from '@/utils/auth'

const routes = [
  { path: '/', redirect: '/hall' },
  {
    path: '/login',
    component: () => import('@/features/auth/views/login.vue'),
    meta: { public: true, tab: false, title: '登录' }
  },
  { path: '/hall', component: () => import('@/features/demand/views/hall.vue'), meta: { title: '派单大厅' } },
  { path: '/orders', component: () => import('@/features/order/views/index.vue'), meta: { title: '我的订单' } },
  { path: '/works', component: () => import('@/features/order/views/works.vue'), meta: { title: '我的作品' } },
  {
    path: '/notifications',
    component: () => import('@/features/notification/views/index.vue'),
    meta: { title: '消息中心' }
  },
  { path: '/credit', component: () => import('@/features/credit/views/index.vue'), meta: { title: '信誉分' } },
  { path: '/reports', component: () => import('@/features/report/views/mine.vue'), meta: { title: '我的举报' } },
  { path: '/reports/:id', component: () => import('@/features/report/views/detail.vue'), meta: { title: '举报详情' } },
  { path: '/appeals', component: () => import('@/features/report/views/appeal.vue'), meta: { title: '我的申诉' } },
  { path: '/profile', component: () => import('@/features/wallet/views/profile.vue'), meta: { title: '我的' } },

  /* ---------------- O15 H5 分享落地页：免登录只读，不挂 Tabbar ---------------- */
  {
    path: '/share/work/:id',
    component: () => import('@/features/share/views/work.vue'),
    meta: { public: true, tab: false, title: '作品详情' }
  },
  {
    path: '/share/demand/:id',
    component: () => import('@/features/share/views/demand.vue'),
    meta: { public: true, tab: false, title: '需求详情' }
  },
  {
    path: '/share/author/:id',
    component: () => import('@/features/share/views/author.vue'),
    meta: { public: true, tab: false, title: '创作者主页' }
  },

  /* 兜底：未知路径回大厅，避免微信里点到失效链接看到空白页 */
  { path: '/:pathMatch(.*)*', redirect: '/hall' }
]

/**
 * hash 路由（O15）
 * <p>
 * 原先是 history 模式，路径形如 `/hall`。分享链接要能在任何静态托管（含微信内置浏览器、
 * 无 rewrite 的 CDN、原生壳本地文件）里直接打开，history 模式会 404 白屏；
 * hash 模式只在客户端解析，链接形如 `http://host/#/share/work/123`，且无需服务端配合。
 */
const router = createRouter({ history: createWebHashHistory(), routes })

router.beforeEach((to, from, next) => {
  document.title = to.meta?.title ? `${to.meta.title} · 辰汇客` : '辰汇客'
  if (to.meta?.public) return next()
  if (!getToken()) return next({ path: '/login', query: { redirect: to.fullPath } })
  next()
})

export default router

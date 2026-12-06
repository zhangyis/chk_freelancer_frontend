<template>
  <button v-if="visible" class="msg-bell" type="button" aria-label="消息中心" @click="open">
    <van-icon name="bell" size="21" />
    <span v-if="unread > 0" class="msg-bell__badge">{{ badgeText }}</span>
  </button>
</template>

<script setup>
/**
 * C 端全局消息铃铛（O4）
 * <p>
 * Boss 要求：登录后第一眼能看到消息入口。挂在 App.vue 上，大厅 / 作品 / 订单 / 我的
 * 四个主页面右下角都有；圆角白底 + 阴影，未读时右上角红色数字角标（0 不显示，超 99 显示 99+）。
 * <p>
 * 刷新策略：进入页面拉一次 → 路由切换（含从消息中心返回）再拉一次 → 前台每 30s 轮询一次；
 * 页面切到后台不请求（省电省流量），回到前台立刻补一次。
 * 轮询失败按 30s→60s→120s→300s 退避，避免后端抖动时 30 秒弹一次错误提示。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getUnreadCount } from '@/features/notification/api'
import { getToken } from '@/utils/auth'

const route = useRoute()
const router = useRouter()

/** 未读条数：接口失败保留上一次的值，不清零，避免角标闪烁 */
const unread = ref(0)
const loggedIn = ref(!!getToken())

/**
 * 显示条件：已登录 + 该页保留底部 tabbar + 不在消息中心本身。
 * 登录页（meta.tab === false）与消息中心不显示，避免遮挡返回/空态。
 */
const visible = computed(
  () => loggedIn.value && route.meta?.tab !== false && !route.path.startsWith('/notifications')
)

const badgeText = computed(() => (unread.value > 99 ? '99+' : String(unread.value)))

/** 轮询基础间隔 30s；连续失败时指数退避，最长 5 分钟 */
const POLL_MS = 30000
const MAX_BACKOFF_MS = 300000

let timer = null
let failures = 0
let disposed = false
/** 最近一次请求时间：首屏 mount + 首跳路由（'/' → '/hall'）会连续触发两次，800ms 内去重 */
let lastFetchAt = 0

function schedule() {
  if (disposed) return
  const delay = failures > 0 ? Math.min(POLL_MS * Math.pow(2, failures), MAX_BACKOFF_MS) : POLL_MS
  clearTimeout(timer)
  timer = setTimeout(tick, delay)
}

async function fetchUnread() {
  // 未登录（或已退出）不发请求，避免登录页无谓 401
  if (!getToken()) {
    loggedIn.value = false
    unread.value = 0
    return
  }
  if (Date.now() - lastFetchAt < 800) return
  lastFetchAt = Date.now()
  loggedIn.value = true
  try {
    const res = await getUnreadCount()
    unread.value = Math.max(0, Number(res?.unreadCount || 0))
    failures = 0
  } catch (e) {
    // 拦截器已给出提示；这里只累计失败次数用于退避
    failures += 1
  }
}

async function tick() {
  if (typeof document !== 'undefined' && document.hidden) {
    schedule()
    return
  }
  if (visible.value) await fetchUnread()
  schedule()
}

/** 路由切换 / 回到前台时立即刷新，并把退避重置为 30s */
function refreshNow() {
  failures = 0
  if (visible.value) fetchUnread()
}

function onVisibilityChange() {
  if (!document.hidden) refreshNow()
}

function open() {
  router.push('/notifications')
}

watch(() => route.path, () => refreshNow())

onMounted(() => {
  refreshNow()
  schedule()
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onBeforeUnmount(() => {
  disposed = true
  clearTimeout(timer)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>

<style scoped lang="scss">
/* 固定在底部 tabbar 之上：58px tabbar + 安全区 + 16px 间距，不压 tab 也不压安全区 */
.msg-bell {
  position: fixed;
  right: 14px;
  bottom: calc(58px + env(safe-area-inset-bottom, 0px) + 16px);
  z-index: 90;
  width: 44px;
  height: 44px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6a5cff;
  background: rgba(255, 255, 255, 0.96);
  border: none;
  border-radius: 50%;
  box-shadow: 0 8px 20px rgba(72, 54, 170, 0.18), 0 1px 4px rgba(0, 0, 0, 0.06);
  backdrop-filter: saturate(180%) blur(8px);
  cursor: pointer;
  transition: transform 0.12s ease;

  &:active {
    transform: scale(0.92);
  }

  /* 未读角标：红色圆形数字，白描边与铃铛分开 */
  &__badge {
    position: absolute;
    top: -4px;
    right: -4px;
    min-width: 20px;
    height: 20px;
    padding: 0 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 600;
    line-height: 1;
    color: #fff;
    background: #ff4d5e;
    border: 2px solid #fff;
    border-radius: 10px;
    box-sizing: border-box;
  }
}
</style>

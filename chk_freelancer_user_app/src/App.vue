<template>
  <div class="app">
    <router-view v-slot="{ Component }">
      <component :is="Component" />
    </router-view>

    <!-- O4：全局消息铃铛，各主页面右下角常驻，点击进消息中心 -->
    <message-bell />

    <van-tabbar v-if="showTabbar" route safe-area-inset-bottom :border="false" class="fl-tabbar">
      <van-tabbar-item to="/hall">
        <template #icon="{ active }">
          <span class="tab-ico" :class="{ on: active }">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="8.6" />
              <path d="M15.6 8.4l-1.9 5.3-5.3 1.9 1.9-5.3z" />
            </svg>
          </span>
        </template>
        大厅
      </van-tabbar-item>

      <van-tabbar-item to="/orders">
        <template #icon="{ active }">
          <span class="tab-ico" :class="{ on: active }">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="4.6" y="3.6" width="14.8" height="16.8" rx="3.2" />
              <path d="M8.4 8.6h6.4M8.4 12.2h7.2M8.4 15.8h4.4" />
            </svg>
          </span>
        </template>
        订单
      </van-tabbar-item>

      <van-tabbar-item to="/works">
        <template #icon="{ active }">
          <span class="tab-ico" :class="{ on: active }">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3.8" y="5.2" width="16.4" height="13.6" rx="3" />
              <circle cx="8.9" cy="10" r="1.5" />
              <path d="M5.2 16.6l4.2-4 3.2 3 2.6-2.6 3.6 3.6" />
            </svg>
          </span>
        </template>
        作品
      </van-tabbar-item>

      <van-tabbar-item to="/profile">
        <template #icon="{ active }">
          <span class="tab-ico" :class="{ on: active }">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8.6" r="3.7" />
              <path d="M4.8 19.6c1.2-3.4 3.9-5.1 7.2-5.1s6 1.7 7.2 5.1" />
            </svg>
          </span>
        </template>
        我的
      </van-tabbar-item>
    </van-tabbar>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import MessageBell from '@/features/notification/components/message-bell.vue'

const route = useRoute()
const showTabbar = computed(() => route.meta?.tab !== false)
</script>

<style>
.app {
  min-height: 100vh;
  background: #f4f4f8;
  /* 为底部 Tabbar 预留空间并叠加安全区，避免全面屏底部内容被遮挡 */
  padding-bottom: calc(66px + env(safe-area-inset-bottom, 0px));
}

/* 底部 Tab：白底 + 顶部发丝线，图标放在渐变圆角块里，激活态一眼可见 */
.fl-tabbar.van-tabbar {
  height: calc(58px + env(safe-area-inset-bottom, 0px));
  padding-top: 4px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: saturate(180%) blur(16px);
  box-shadow: 0 -6px 24px rgba(40, 30, 90, 0.06);
  border-top: 0.5px solid rgba(24, 24, 39, 0.05);
}

.fl-tabbar .van-tabbar-item {
  gap: 1px;
  font-size: 10.5px;
  font-weight: 500;
  color: #9b9caf;
  transition: color 0.18s ease;
}

.fl-tabbar .van-tabbar-item--active {
  color: #6a5cff;
  font-weight: 600;
  background: transparent;
}

.fl-tabbar .van-tabbar-item__text {
  line-height: 1.4;
}

.fl-tabbar .tab-ico {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  color: #9b9caf;
  transition: background 0.2s ease, color 0.2s ease, transform 0.2s ease;
}

.fl-tabbar .tab-ico svg {
  width: 21px;
  height: 21px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.fl-tabbar .tab-ico.on {
  color: #fff;
  background: linear-gradient(135deg, #6a5cff 0%, #8f6bff 100%);
  box-shadow: 0 6px 14px rgba(106, 92, 255, 0.28);
  transform: translateY(-1px);
}
</style>

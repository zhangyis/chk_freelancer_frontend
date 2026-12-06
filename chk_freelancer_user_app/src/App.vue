<template>
  <div class="app">
    <router-view v-slot="{ Component }">
      <component :is="Component" />
    </router-view>

    <!-- O4：全局消息铃铛，各主页面右下角常驻，点击进消息中心 -->
    <message-bell />

    <van-tabbar v-if="showTabbar" route safe-area-inset-bottom>
      <van-tabbar-item to="/hall" icon="orders-o">大厅</van-tabbar-item>
      <van-tabbar-item to="/orders" icon="todo-list-o">订单</van-tabbar-item>
      <van-tabbar-item to="/works" icon="photo-o">作品</van-tabbar-item>
      <van-tabbar-item to="/profile" icon="user-o">我的</van-tabbar-item>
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
  background: #f7f8fa;
  /* 为底部 Tabbar 预留空间并叠加安全区，避免全面屏底部内容被遮挡 */
  padding-bottom: calc(60px + env(safe-area-inset-bottom, 0px));
}
</style>

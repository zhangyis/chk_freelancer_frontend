<template>
  <!-- O15：分享落地页底部 CTA —— 已登录进大厅，未登录带 redirect 去登录，登录后原路回到内容 -->
  <div class="cta-bar">
    <div class="cta-brand">
      <span class="cta-logo">辰</span>
      <span class="cta-text">
        <b>辰汇客</b>
        <i>AI 漫剧接单 · 派单</i>
      </span>
    </div>
    <van-button class="cta-btn" type="primary" round @click="open">打开辰汇客</van-button>
  </div>
</template>

<script setup>
import { useRoute, useRouter } from 'vue-router'
import { getToken } from '@/utils/auth'

const route = useRoute()
const router = useRouter()

function open() {
  if (getToken()) {
    router.replace('/hall')
    return
  }
  // 登录成功后回到当前分享页，而不是笼统回首页
  router.replace({ path: '/login', query: { redirect: route.fullPath } })
}
</script>

<style scoped lang="scss">
.cta-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px var(--fl-gutter) calc(10px + env(safe-area-inset-bottom, 0px));
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: saturate(180%) blur(14px);
  border-top: 0.5px solid var(--fl-line);
}

.cta-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;

  .cta-logo {
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    display: grid;
    place-items: center;
    border-radius: 10px;
    background: var(--fl-grad-cta);
    color: #fff;
    font-size: 15px;
    font-weight: 700;
    box-shadow: 0 6px 14px rgba(106, 92, 255, 0.26);
  }

  .cta-text {
    display: flex;
    flex-direction: column;
    min-width: 0;

    b {
      font-size: 13.5px;
      font-weight: 700;
      color: var(--fl-ink);
      line-height: 1.3;
    }

    i {
      font-size: 10.5px;
      font-style: normal;
      color: var(--fl-ink-3);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
}

.cta-btn {
  flex-shrink: 0;
  height: 40px;
  padding: 0 18px;
  font-size: 14px;
  font-weight: 600;
}
</style>

<template>
  <div class="empty-state page-card">
    <div class="icon">{{ icon }}</div>
    <div class="title">{{ title }}</div>
    <p v-if="description" class="desc">{{ description }}</p>
    <div v-if="$slots.default" class="action">
      <slot />
    </div>
  </div>
</template>

<script setup>
/**
 * 统一空态（接口 404 / 无响应 / 无数据）
 * 要点：文案必须可折行——接口路径、报错长串没有空格，默认会撑破卡片导致横向溢出。
 */
defineProps({
  title: { type: String, default: '暂无数据' },
  description: { type: String, default: '' },
  icon: { type: String, default: '！' }
})
</script>

<style scoped lang="scss">
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 240px;
  padding: 40px 24px;
  text-align: center;
  /* 卡片自身绝不横向溢出 */
  max-width: 100%;
  overflow: hidden;
}

.icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  margin-bottom: 14px;
  background: #f2f6ff;
  color: #3b82f6;
  font-size: 20px;
  font-weight: 700;
}

.title {
  font-size: 15px;
  font-weight: 600;
  color: #1f2430;
}

.desc {
  margin: 8px 0 0;
  max-width: 560px;
  font-size: 12.5px;
  line-height: 1.8;
  color: #8d94a6;
  /* 关键：长串（路径 / token / 英文报错）强制折行，不撑破布局 */
  white-space: normal;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.action {
  margin-top: 16px;
}
</style>

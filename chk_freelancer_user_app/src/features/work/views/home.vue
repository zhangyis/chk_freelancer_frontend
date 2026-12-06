<template>
  <!-- O1：作品页顶部入口「广场 / 我的」，O5 统一成页面头部的胶囊分段器（底部 Tab 已承载「作品」入口） -->
  <div class="work-home">
    <header v-show="!detailOpen" class="wh-head">
      <div class="wh-title-row">
        <div class="wh-text">
          <h1 class="wh-title">作品</h1>
          <p class="wh-sub">发现好作品，也让人看见你</p>
        </div>

        <div class="wh-seg" role="tablist">
          <span class="seg-thumb" :style="{ transform: `translateX(${tab * 100}%)` }"></span>
          <button
            type="button"
            role="tab"
            :aria-selected="tab === 0"
            class="seg-btn"
            :class="{ on: tab === 0 }"
            @click="tab = 0"
          >
            广场
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="tab === 1"
            class="seg-btn"
            :class="{ on: tab === 1 }"
            @click="tab = 1"
          >
            我的
          </button>
        </div>
      </div>
    </header>

    <!-- 广场：公开的已通过作品，可进详情点赞/收藏/评论 -->
    <WorkSquare v-show="tab === 0" @edit-mine="tab = 1" @detail-change="detailOpen = $event" />

    <!-- 我的作品：保持原有状态（编辑/详情子页不因切 tab 丢失） -->
    <WorkHome v-show="tab === 1" @detail-change="detailOpen = $event" />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import WorkSquare from '@/features/work/views/square.vue'
import WorkHome from '@/features/work/views/index.vue'

const tab = ref(0)

/** 进入详情/编辑器时隐藏外层标题头，避免「作品」与「作品详情」两层标题叠在一起 */
const detailOpen = ref(false)
</script>

<style scoped lang="scss">
.work-home {
  min-height: 100vh;
}

.wh-head {
  position: sticky;
  top: 0;
  z-index: 30;
  padding: 18px var(--fl-gutter) 10px;
  background: linear-gradient(180deg, #f4f4f8 62%, rgba(244, 244, 248, 0.86) 100%);
  backdrop-filter: saturate(180%) blur(10px);
}

.wh-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.wh-text {
  min-width: 0;
}

.wh-title {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.5px;
  line-height: 1.2;
}

.wh-sub {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: var(--fl-ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 胶囊分段器：滑块随 tab 平移，选中项白字 */
.wh-seg {
  position: relative;
  display: flex;
  flex-shrink: 0;
  width: 132px;
  padding: 3px;
  border-radius: 999px;
  background: #eaeaf2;
  box-shadow: inset 0 1px 2px rgba(24, 24, 39, 0.05);

  .seg-thumb {
    position: absolute;
    top: 3px;
    left: 3px;
    width: calc(50% - 3px);
    height: calc(100% - 6px);
    border-radius: 999px;
    background: var(--fl-grad-cta);
    box-shadow: 0 4px 10px rgba(106, 92, 255, 0.26);
    transition: transform 0.26s cubic-bezier(0.3, 0.8, 0.3, 1);
  }

  .seg-btn {
    position: relative;
    z-index: 1;
    flex: 1;
    border: 0;
    background: transparent;
    padding: 6px 0;
    font-size: 12.5px;
    font-weight: 500;
    color: var(--fl-ink-2);
    border-radius: 999px;
    transition: color 0.2s ease;

    &.on {
      color: #fff;
      font-weight: 600;
    }
  }
}
</style>

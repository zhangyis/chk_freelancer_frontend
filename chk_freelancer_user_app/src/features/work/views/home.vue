<template>
  <!-- O1：作品页顶部入口「广场 / 我的」，O5 再统一挪到底部 Tab（router 属公共层，本卡不动路由） -->
  <div class="work-home">
    <van-tabs v-model:active="tab" sticky>
      <van-tab title="广场" />
      <van-tab title="我的" />
    </van-tabs>

    <!-- 广场：公开的已通过作品，可进详情点赞/收藏/评论 -->
    <WorkSquare v-show="tab === 0" @edit-mine="tab = 1" />

    <!-- 我的作品：保持原有状态（编辑/详情子页不因切 tab 丢失） -->
    <WorkHome v-show="tab === 1" />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import WorkSquare from '@/features/work/views/square.vue'
import WorkHome from '@/features/work/views/index.vue'

const tab = ref(0)
</script>

<style scoped>
.work-home {
  min-height: 100vh;
}
</style>

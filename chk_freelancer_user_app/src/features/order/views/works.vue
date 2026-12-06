<template>
  <!-- U1：作品集页面迁到 features/work，路由 /works 保持不变（router 属公共层，本卡不动） -->
  <!-- O1：外层加「广场 / 我的」入口，路由仍是 /works -->
  <WorkHome />
</template>

<script setup>
import WorkHome from '@/features/work/views/home.vue'
</script>

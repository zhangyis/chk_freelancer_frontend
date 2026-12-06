<template>
  <!-- U1：作品集页面迁到 features/work，路由 /works 保持不变（router 属公共层，本卡不动） -->
  <WorkHome />
</template>

<script setup>
import WorkHome from '@/features/work/views/index.vue'
</script>

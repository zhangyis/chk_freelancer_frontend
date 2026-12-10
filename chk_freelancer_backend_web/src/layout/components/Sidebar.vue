<template>
  <el-menu
    :default-active="$route.path"
    :default-openeds="openeds"
    router
    background-color="#151a2d"
    text-color="rgba(255,255,255,0.7)"
    active-text-color="#ffffff"
    class="menu"
  >
    <template v-for="item in menuRoutes" :key="item.path || item.meta.title">
      <el-menu-item v-if="!item.children" :index="item.path">
        <el-icon><component :is="item.meta.icon" /></el-icon>
        <span>{{ item.meta.title }}</span>
      </el-menu-item>

      <el-sub-menu v-else :index="item.meta.title">
        <template #title>
          <el-icon><component :is="item.meta.icon" /></el-icon>
          <span>{{ item.meta.title }}</span>
        </template>
        <el-menu-item v-for="child in item.children" :key="child.path" :index="child.path">
          <el-icon><component :is="child.meta.icon" /></el-icon>
          <span>{{ child.meta.title }}</span>
        </el-menu-item>
      </el-sub-menu>
    </template>
  </el-menu>
</template>

<script setup>
import { computed } from 'vue'
import { menuRoutes } from '@/router/routes'

const openeds = computed(() => menuRoutes.filter((m) => m.children).map((m) => m.meta.title))
</script>

<style scoped lang="scss">
.menu {
  border-right: none;
  flex: 1;
  overflow-y: auto;
  padding: 6px 0;
  /* 侧边栏滚动条：暗色细条（原生滚动条在深色侧栏上会显示成白色宽条，看起来像页面错乱） */
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.22) transparent;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.22);
    border-radius: 3px;
  }
  &::-webkit-scrollbar-button {
    display: none;
    width: 0;
    height: 0;
  }
  &:hover::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.34);
  }

  :deep(.el-menu-item),
  :deep(.el-sub-menu__title) {
    height: 40px;
    line-height: 40px;
    margin: 2px 8px;
    border-radius: 6px;
    font-size: 13px;
  }

  :deep(.el-menu-item.is-active) {
    background: linear-gradient(135deg, #3b82f6, #2563eb);
  }

  :deep(.el-menu-item:hover),
  :deep(.el-sub-menu__title:hover) {
    background: rgba(255, 255, 255, 0.06);
  }

  :deep(.el-sub-menu .el-menu-item) {
    min-width: auto;
    padding-left: 42px !important;
  }
}
</style>

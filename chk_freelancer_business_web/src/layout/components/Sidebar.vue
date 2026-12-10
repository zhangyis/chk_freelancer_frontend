<template>
  <el-menu
    :default-active="activePath"
    :default-openeds="openeds"
    router
    background-color="#1e2233"
    text-color="rgba(255,255,255,0.72)"
    active-text-color="#ffffff"
    class="menu"
  >
    <template v-for="item in visibleMenus" :key="item.path || item.meta.title">
      <!-- 无子菜单 -->
      <el-menu-item v-if="!item.children" :index="item.path">
        <el-icon><component :is="item.meta.icon" /></el-icon>
        <span>{{ item.meta.title }}</span>
      </el-menu-item>

      <!-- 有子菜单 -->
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
import { useRoute } from 'vue-router'
import { menuRoutes } from '@/router/routes'
import { useUserStore } from '@/store/user'

const route = useRoute()
const userStore = useUserStore()

const activePath = computed(() => {
  // 详情页高亮到对应列表
  if (route.path.startsWith('/demand/detail')) return '/demand/list'
  if (route.path.startsWith('/order/detail')) return '/order'
  if (route.path.startsWith('/accept')) return '/order'
  return route.path
})

/** 按权限过滤菜单：分组下一个能看的子项都没有，分组本身也不显示 */
const visibleMenus = computed(() => {
  return menuRoutes
    .map((item) => {
      if (!item.children) {
        return userStore.hasPerm(item.meta.perm) ? item : null
      }
      const children = item.children.filter((c) => userStore.hasPerm(c.meta.perm))
      if (!children.length) return null
      return { ...item, children }
    })
    .filter(Boolean)
})

const openeds = computed(() =>
  visibleMenus.value.filter((m) => m.children).map((m) => m.meta.title)
)
</script>

<style scoped lang="scss">
.menu {
  border-right: none;
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
  /* 侧边栏滚动条：暗色细条（原生滚动条会在深色侧栏上显示为白色宽条，看起来像布局错乱） */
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
    height: 42px;
    line-height: 42px;
    margin: 2px 8px;
    border-radius: 6px;
    font-size: 13px;
  }

  :deep(.el-menu-item.is-active) {
    background: linear-gradient(135deg, #6c5ce7, #5b4be8);
  }

  :deep(.el-menu-item:hover),
  :deep(.el-sub-menu__title:hover) {
    background: rgba(255, 255, 255, 0.07);
  }

  :deep(.el-sub-menu .el-menu-item) {
    min-width: auto;
    padding-left: 44px !important;
  }
}
</style>

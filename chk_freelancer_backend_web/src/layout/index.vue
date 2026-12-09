<template>
  <el-container class="layout">
    <el-aside width="208px" class="aside">
      <div class="brand">
        <div class="mark">辰</div>
        <div class="text">
          <div class="name">辰漫坊</div>
          <div class="sub">运营后台</div>
        </div>
      </div>
      <Sidebar />
    </el-aside>
    <el-container class="right">
      <el-header height="54px" class="header"><Navbar /></el-header>
      <el-main class="main">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import Sidebar from './components/Sidebar.vue'
import Navbar from './components/Navbar.vue'
</script>

<style scoped lang="scss">
.layout {
  height: 100vh;
  /* 页面级不出现横向滚动条：溢出只在内容区内部纵向滚动 */
  overflow: hidden;
}

.aside {
  /* 固定侧边栏宽度：内容再宽也不压缩菜单（窄窗口下曾出现菜单被挤扁） */
  flex: 0 0 208px;
  width: 208px;
  background: #151a2d;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.brand {
  height: 54px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);

  .mark {
    width: 26px;
    height: 26px;
    border-radius: 7px;
    background: linear-gradient(135deg, #4f8cff, #2f6bdd);
    color: #fff;
    display: grid;
    place-items: center;
    font-size: 13px;
    font-weight: 700;
  }

  .name {
    color: #fff;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.2;
  }

  .sub {
    color: rgba(255, 255, 255, 0.42);
    font-size: 11px;
  }
}

.right {
  background: #f4f6fa;
  /* min-width:0 + overflow:hidden：右侧容器不因内容最小宽度撑开，避免顶掉侧边栏 */
  min-width: 0;
  overflow: hidden;
}

.header {
  background: #fff;
  border-bottom: 1px solid #eef0f5;
  padding: 0 18px;
}

.main {
  padding: 0;
  min-width: 0;
  /* 横向一律不滚（长文案走折行），纵向正常滚动 */
  overflow-x: hidden;
  overflow-y: auto;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.16s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>

<template>
  <el-container class="layout">
    <el-aside width="216px" class="aside">
      <div class="brand">
        <div class="mark">辰</div>
        <div class="text">
          <div class="name">辰漫坊</div>
          <div class="sub">需求方工作台</div>
        </div>
      </div>
      <Sidebar />
    </el-aside>

    <el-container class="right">
      <el-header height="56px" class="header">
        <Navbar />
      </el-header>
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
}

.aside {
  background: #1e2233;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.brand {
  height: 56px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);

  .mark {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: linear-gradient(135deg, #7a6bff, #5b4be8);
    color: #fff;
    display: grid;
    place-items: center;
    font-size: 14px;
    font-weight: 700;
  }

  .name {
    color: #fff;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.2;
  }

  .sub {
    color: rgba(255, 255, 255, 0.45);
    font-size: 11px;
    line-height: 1.2;
  }
}

.right {
  background: #f5f6fa;
  overflow: hidden;
}

.header {
  background: #fff;
  border-bottom: 1px solid #eef0f5;
  padding: 0 20px;
}

.main {
  padding: 0;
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

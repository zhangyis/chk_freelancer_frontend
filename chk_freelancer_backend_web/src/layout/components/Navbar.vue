<template>
  <div class="navbar">
    <div class="left">
      <el-breadcrumb separator="/">
        <el-breadcrumb-item>运营后台</el-breadcrumb-item>
        <el-breadcrumb-item>{{ route.meta?.title || '' }}</el-breadcrumb-item>
      </el-breadcrumb>
    </div>
    <div class="right">
      <el-tag size="small" type="warning" effect="plain" v-if="backendPending">
        backend 服务未响应
      </el-tag>
      <el-dropdown trigger="click" @command="onCommand">
        <div class="user">
          <el-avatar :size="24" class="avatar">管</el-avatar>
          <span>{{ userStore.userInfo?.name || '管理员' }}</span>
          <el-icon><ArrowDown /></el-icon>
        </div>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="logout">退出登录</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/store/user'
import service from '@/utils/request'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

// 健康检查失败才提示；接口已实现，不再常驻「接口待实现」误导验收
const backendPending = ref(false)

onMounted(async () => {
  try {
    await service.get('/api/admin/health')
    backendPending.value = false
  } catch (e) {
    backendPending.value = true
  }
})

async function onCommand(cmd) {
  if (cmd === 'logout') {
    await userStore.logout()
    ElMessage.success('已退出')
    router.push('/login')
  }
}
</script>

<style scoped lang="scss">
.navbar {
  height: 54px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.right {
  display: flex;
  align-items: center;
  gap: 14px;
}

.user {
  display: flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  font-size: 13px;

  .avatar {
    background: linear-gradient(135deg, #4f8cff, #2f6bdd);
    font-size: 11px;
  }
}
</style>

<template>
  <div class="navbar">
    <div class="left">
      <span class="page-title">{{ route.meta?.title || '' }}</span>
      <el-tag v-if="!userStore.enterpriseName" type="warning" size="small" effect="plain">
        未绑定企业
      </el-tag>
      <el-tag
        v-else-if="userStore.userInfo?.enterpriseStatus !== 'PASSED'"
        type="warning"
        size="small"
        effect="plain"
      >
        主体{{ userStore.userInfo?.enterpriseStatusDesc || '待审核' }}
      </el-tag>
    </div>

    <div class="right">
      <el-text class="ent" truncated>{{ userStore.enterpriseName || '—' }}</el-text>

      <el-dropdown trigger="click" @command="onCommand">
        <div class="user">
          <el-avatar :size="26" class="avatar">{{ avatarText }}</el-avatar>
          <span class="name">{{ userStore.userInfo?.name || '' }}</span>
          <el-tag size="small" effect="plain" class="role">{{ userStore.roleName }}</el-tag>
          <el-icon><ArrowDown /></el-icon>
        </div>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="enterprise">企业资料</el-dropdown-item>
            <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import { useUserStore } from '@/store/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const avatarText = computed(() => (userStore.userInfo?.name || '?').slice(0, 1))

async function onCommand(cmd) {
  if (cmd === 'enterprise') {
    router.push('/enterprise')
    return
  }
  if (cmd === 'logout') {
    await ElMessageBox.confirm('确定退出登录吗？', '提示', { type: 'warning' })
    await userStore.logout()
    ElMessage.success('已退出')
    router.push('/login')
  }
}
</script>

<style scoped lang="scss">
.navbar {
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.left {
  display: flex;
  align-items: center;
  gap: 8px;

  .page-title {
    font-size: 15px;
    font-weight: 600;
  }
}

.right {
  display: flex;
  align-items: center;
  gap: 16px;

  .ent {
    max-width: 260px;
    font-size: 12px;
    color: #6b7280;
  }
}

.user {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;

  .avatar {
    background: linear-gradient(135deg, #7a6bff, #5b4be8);
    font-size: 12px;
  }

  .name {
    font-size: 13px;
  }

  .role {
    height: 20px;
    font-size: 11px;
  }
}
</style>

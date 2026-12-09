<template>
  <div class="login-page">
    <div class="card">
      <div class="brand">
        <div class="mark">辰</div>
        <div>
          <div class="name">辰漫坊 · 运营后台</div>
          <div class="sub">审核、交易、财务、权限</div>
        </div>
      </div>

      <el-form :model="form" size="large" @keyup.enter="onSubmit">
        <el-form-item>
          <el-input v-model="form.username" placeholder="手机号" :prefix-icon="User" maxlength="11" />
        </el-form-item>
        <el-form-item>
          <el-input v-model="form.password" type="password" placeholder="密码" :prefix-icon="Lock" show-password />
        </el-form-item>
        <el-button type="primary" class="submit" :loading="loading" @click="onSubmit">登 录</el-button>
      </el-form>

      <el-alert type="warning" :closable="false" show-icon class="tip">
        <template #title>
          <span style="font-size: 12px">
            登录走 POST /api/backend/auth/login（sys_account 校验）；backend 服务不可用时自动进入骨架演示模式。
          </span>
        </template>
      </el-alert>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
import { useUserStore } from '@/store/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const loading = ref(false)
const form = reactive({ username: '', password: '' })

async function onSubmit() {
  loading.value = true
  try {
    await userStore.login(form)
    ElMessage.success('登录成功')
    // 登录成功回原页：401 跳转/守卫拦截都会带 redirect（如 /dashboard?range=D30）
    const redirect = route.query.redirect
    const target = typeof redirect === 'string' && redirect.startsWith('/') ? redirect : '/dashboard'
    router.replace(target === '/login' ? '/dashboard' : target)
  } finally {
    loading.value = false
  }
}
</script>

<style scoped lang="scss">
.login-page {
  height: 100vh;
  display: grid;
  place-items: center;
  background: linear-gradient(150deg, #0f172a, #1e2a4a 55%, #1d3a6e);
}

.card {
  width: 380px;
  background: #fff;
  border-radius: 12px;
  padding: 32px 30px 26px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.28);
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 26px;

  .mark {
    width: 36px;
    height: 36px;
    border-radius: 9px;
    background: linear-gradient(135deg, #4f8cff, #2f6bdd);
    color: #fff;
    display: grid;
    place-items: center;
    font-weight: 700;
  }

  .name {
    font-size: 15px;
    font-weight: 600;
  }

  .sub {
    font-size: 11.5px;
    color: #8d94a6;
    margin-top: 2px;
  }
}

.submit {
  width: 100%;
  height: 42px;
  font-size: 15px;
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  border: none;
}

.tip {
  margin-top: 18px;
}
</style>

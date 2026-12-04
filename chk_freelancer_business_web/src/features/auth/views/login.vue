<template>
  <div class="login-page">
    <div class="brand-side">
      <div class="brand-inner">
        <div class="logo">辰汇客</div>
        <h1>把漫剧的每一个镜头<br />都变成可验收的交付</h1>
        <ul class="points">
          <li><span class="dot" />按镜头验收，返工只重做被标记的那几镜</li>
          <li><span class="dot" />资金全程托管，验收通过才解冻</li>
          <li><span class="dot" />一致性基准固化在订单快照，判责有据可依</li>
        </ul>
        <div class="foot">薪创 · 辰汇客 · 需求方工作台</div>
      </div>
    </div>

    <div class="form-side">
      <div class="form-box">
        <h2>登录</h2>
        <p class="sub">使用企业主账号或成员账号登录</p>

        <el-form ref="formRef" :model="form" :rules="rules" size="large" @keyup.enter="onSubmit">
          <el-form-item prop="mobile">
            <el-input v-model="form.mobile" placeholder="手机号" :prefix-icon="Iphone" clearable />
          </el-form-item>
          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="密码"
              :prefix-icon="Lock"
              show-password
            />
          </el-form-item>
          <el-button type="primary" class="submit" :loading="loading" @click="onSubmit">
            登 录
          </el-button>
        </el-form>

        <div class="demo">
          <div class="demo-title">演示账号（密码均为 123456）</div>
          <div class="demo-list">
            <div v-for="d in demos" :key="d.mobile" class="demo-item" @click="fill(d)">
              <span class="mobile">{{ d.mobile }}</span>
              <span class="role">{{ d.role }}</span>
              <span class="desc">{{ d.desc }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Iphone, Lock } from '@element-plus/icons-vue'
import { useUserStore } from '@/store/user'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

const formRef = ref()
const loading = ref(false)
const form = reactive({ mobile: '13800000001', password: '123456' })

const rules = {
  mobile: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }
  ],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

const demos = [
  { mobile: '13800000001', role: '主账号', desc: '全部权限，可给单与付款' },
  { mobile: '13800000002', role: '需求发布员', desc: '只能发需求，不能给单' },
  { mobile: '13800000003', role: '验收员', desc: '只能验收，不能给单' }
]

function fill(d) {
  form.mobile = d.mobile
  form.password = '123456'
}

async function onSubmit() {
  await formRef.value.validate()
  loading.value = true
  try {
    const data = await userStore.login({ mobile: form.mobile, password: form.password })
    ElMessage.success(`欢迎回来，${data.name}`)
    const redirect = route.query.redirect
    router.replace(redirect && redirect !== '/login' ? redirect : '/dashboard')
  } catch (e) {
    // 错误提示已由请求拦截器统一处理
  } finally {
    loading.value = false
  }
}
</script>

<style scoped lang="scss">
.login-page {
  height: 100vh;
  display: flex;
  background: #fff;
}

.brand-side {
  flex: 1;
  background: linear-gradient(150deg, #1e2233 0%, #2d2456 55%, #4a3aa8 100%);
  display: flex;
  align-items: center;
  padding: 64px;
  position: relative;
  overflow: hidden;

  &::after {
    content: '';
    position: absolute;
    width: 420px;
    height: 420px;
    border-radius: 50%;
    background: rgba(122, 107, 255, 0.18);
    filter: blur(60px);
    right: -120px;
    bottom: -120px;
  }

  .brand-inner {
    position: relative;
    z-index: 1;
    color: #fff;
    max-width: 460px;
  }

  .logo {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: 2px;
    margin-bottom: 40px;
    opacity: 0.9;
  }

  h1 {
    font-size: 30px;
    line-height: 1.5;
    font-weight: 600;
    margin: 0 0 32px;
  }

  .points {
    list-style: none;
    padding: 0;
    margin: 0 0 56px;

    li {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-size: 13.5px;
      line-height: 1.7;
      color: rgba(255, 255, 255, 0.72);
      margin-bottom: 12px;
    }

    .dot {
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #9d8dff;
      margin-top: 9px;
      flex-shrink: 0;
    }
  }

  .foot {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.35);
  }
}

.form-side {
  width: 480px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
}

.form-box {
  width: 100%;
  max-width: 340px;

  h2 {
    font-size: 24px;
    margin: 0 0 6px;
    font-weight: 600;
  }

  .sub {
    font-size: 13px;
    color: #8d94a6;
    margin: 0 0 28px;
  }

  .submit {
    width: 100%;
    height: 44px;
    margin-top: 4px;
    font-size: 15px;
    background: linear-gradient(135deg, #6c5ce7, #5b4be8);
    border: none;
  }
}

.demo {
  margin-top: 28px;
  padding: 12px 14px;
  background: #f7f8fc;
  border-radius: 8px;

  .demo-title {
    font-size: 11.5px;
    color: #8d94a6;
    margin-bottom: 8px;
  }

  .demo-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 0;
    cursor: pointer;
    font-size: 12px;

    &:hover .mobile {
      color: #5b4be8;
    }

    .mobile {
      font-family: Consolas, monospace;
      color: #4b5162;
    }

    .role {
      color: #5b4be8;
      background: #ece9ff;
      border-radius: 3px;
      padding: 1px 5px;
      font-size: 11px;
    }

    .desc {
      color: #a0a6b8;
      font-size: 11px;
    }
  }
}
</style>

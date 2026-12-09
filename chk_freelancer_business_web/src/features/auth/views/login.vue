<template>
  <div class="login-page">
    <div class="brand-side">
      <div class="brand-inner">
        <div class="logo">辰漫坊</div>
        <h1>把漫剧的每一个镜头<br />都变成可验收的交付</h1>
        <ul class="points">
          <li><span class="dot" />按镜头验收，返工只重做被标记的那几镜</li>
          <li><span class="dot" />资金全程托管，验收通过才解冻</li>
          <li><span class="dot" />一致性基准固化在订单快照，判责有据可依</li>
        </ul>
        <div class="foot">薪创 · 辰漫坊 · 需求方工作台</div>
      </div>
    </div>

    <div class="form-side">
      <div class="form-box">
        <h2>登录</h2>
        <p class="sub">使用企业主账号或成员账号登录</p>

        <!-- AUTH1：密码登录 / 验证码登录 双 tab（密码登录保留） -->
        <div class="mode-tabs">
          <span :class="['tab', { active: mode === 'password' }]" @click="switchMode('password')">密码登录</span>
          <span :class="['tab', { active: mode === 'sms' }]" @click="switchMode('sms')">验证码登录</span>
        </div>

        <el-form ref="formRef" :model="form" :rules="rules" size="large" @keyup.enter="onSubmit">
          <el-form-item prop="mobile">
            <el-input v-model="form.mobile" placeholder="手机号" :prefix-icon="Iphone" clearable maxlength="11" />
          </el-form-item>

          <el-form-item v-if="mode === 'password'" prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="密码"
              :prefix-icon="Lock"
              show-password
            />
          </el-form-item>

          <el-form-item v-else prop="code">
            <div class="code-row">
              <el-input v-model="form.code" placeholder="短信验证码" :prefix-icon="Message" maxlength="6" />
              <el-button class="send-btn" :disabled="countdown > 0 || sending" @click="onSendCode">
                {{ countdown > 0 ? `${countdown}s 后重发` : '获取验证码' }}
              </el-button>
            </div>
          </el-form-item>

          <div class="agree">
            <el-checkbox v-model="agree">
              我已阅读并同意<span class="link" @click.stop="openAgreement('user')">《用户协议》</span>与<span
                class="link" @click.stop="openAgreement('privacy')">《隐私政策》</span>
            </el-checkbox>
          </div>

          <el-button type="primary" class="submit" :loading="loading" @click="onSubmit">
            {{ mode === 'password' ? '登 录' : '验证码登录' }}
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
          <div class="demo-tip">验证码登录：开发环境验证码打印在 9901 日志（【短信·开发通道】），也可用固定码 123456。</div>
        </div>
      </div>
    </div>

    <!-- 协议弹窗：登录页内自包含，不新增路由 -->
    <el-dialog v-model="agreementVisible" :title="agreementTitle" width="520px">
      <div class="agreement-body" v-html="agreementHtml" />
      <template #footer>
        <el-button type="primary" @click="agreementVisible = false">我知道了</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Iphone, Lock, Message } from '@element-plus/icons-vue'
import { useUserStore } from '@/store/user'
import { setToken } from '@/utils/auth'
import { sendSmsCode, smsLogin } from '@/features/auth/api'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

const formRef = ref()
const loading = ref(false)
const sending = ref(false)
const mode = ref('password')
const form = reactive({ mobile: '13800000001', password: '123456', code: '' })
const countdown = ref(0)
let timer = null

// AUTH1：协议勾选
const agree = ref(false)
const agreementVisible = ref(false)
const agreementTitle = ref('用户协议')
const agreementHtml = ref('')
const AGREEMENTS = {
  user: {
    title: '辰漫坊用户协议（摘要）',
    html: '<p>1. 企业账号须以真实企业主体注册，成员账号由企业主邀请后使用，账号行为由企业承担。</p>'
      + '<p>2. 平台提供需求发布、资金托管、镜头级验收工具，交付与验收以订单快照为准。</p>'
      + '<p>3. 严禁虚假需求、恶意拒收、绕过平台私下交易；违规企业将被限制发布与付款功能。</p>'
      + '<p>4. 完整条款以平台公示的正式协议为准。</p>'
  },
  privacy: {
    title: '辰漫坊隐私政策（摘要）',
    html: '<p>1. 我们仅收集登录与服务必需的信息：手机号、企业与成员资料、需求与订单数据。</p>'
      + '<p>2. 手机号用于登录验证与订单通知，页面展示默认脱敏。</p>'
      + '<p>3. 未经您同意，不会将企业及个人信息提供给第三方，法律法规另有规定的除外。</p>'
      + '<p>4. 完整条款以平台公示的正式政策为准。</p>'
  }
}

const rules = computed(() => ({
  mobile: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }
  ],
  ...(mode.value === 'password'
    ? { password: [{ required: true, message: '请输入密码', trigger: 'blur' }] }
    : { code: [{ required: true, message: '请输入验证码', trigger: 'blur' }] })
}))

const demos = [
  { mobile: '13800000001', role: '主账号', desc: '全部权限，可给单与付款' },
  { mobile: '13800000002', role: '需求发布员', desc: '只能发需求，不能给单' },
  { mobile: '13800000003', role: '验收员', desc: '只能验收，不能给单' }
]

function fill(d) {
  form.mobile = d.mobile
  form.password = '123456'
  form.code = ''
}

function switchMode(next) {
  if (mode.value === next) return
  mode.value = next
  formRef.value?.clearValidate()
}

function openAgreement(kind) {
  const item = AGREEMENTS[kind] || AGREEMENTS.user
  agreementTitle.value = item.title
  agreementHtml.value = item.html
  agreementVisible.value = true
}

function startCountdown() {
  countdown.value = 60
  timer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) {
      clearInterval(timer)
      timer = null
    }
  }, 1000)
}

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

async function onSendCode() {
  if (countdown.value > 0 || sending.value) return
  if (!/^1[3-9]\d{9}$/.test(form.mobile)) {
    ElMessage.warning('手机号格式不正确')
    return
  }
  sending.value = true
  try {
    await sendSmsCode({ mobile: form.mobile })
    ElMessage.success('验证码已发送')
    startCountdown()
  } catch (e) {
    // 错误提示已由请求拦截器统一处理（60s 冷却 / 每日上限 / 通道未配置）
  } finally {
    sending.value = false
  }
}

async function onSubmit() {
  if (loading.value) return
  try {
    await formRef.value.validate()
  } catch (e) {
    return
  }
  if (!agree.value) {
    ElMessage.warning('请先阅读并同意《用户协议》与《隐私政策》')
    return
  }
  loading.value = true
  try {
    let data
    if (mode.value === 'password') {
      data = await userStore.login({ mobile: form.mobile, password: form.password })
    } else {
      data = await smsLogin({ mobile: form.mobile, code: form.code })
      // 验证码登录的返回结构与密码登录一致；写登录态复用 store 的字段，
      // 不改 store（公共层归小帅维护，避免并行冲突），此处按同样口径回填。
      setToken(data.token)
      userStore.$patch((state) => {
        state.token = data.token
        state.userInfo = data
      })
    }
    ElMessage.success(`欢迎回来，${data.name || '用户'}`)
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
    margin: 0 0 18px;
  }

  .mode-tabs {
    display: flex;
    gap: 22px;
    margin-bottom: 18px;
    border-bottom: 1px solid #eef0f6;

    .tab {
      font-size: 14px;
      color: #8d94a6;
      padding: 0 2px 10px;
      cursor: pointer;
      border-bottom: 2px solid transparent;
      transition: all 0.15s;

      &.active {
        color: #5b4be8;
        font-weight: 600;
        border-bottom-color: #5b4be8;
      }
    }
  }

  .code-row {
    display: flex;
    gap: 10px;
    width: 100%;

    .el-input {
      flex: 1;
    }

    .send-btn {
      width: 118px;
      flex-shrink: 0;
    }
  }

  .agree {
    margin: -6px 0 14px;
    font-size: 12px;

    .link {
      color: #5b4be8;
      cursor: pointer;
    }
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

.agreement-body {
  max-height: 46vh;
  overflow-y: auto;
  font-size: 13px;
  line-height: 1.9;
  color: #4b5162;

  p {
    margin: 0 0 8px;
  }
}

.demo {
  margin-top: 22px;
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

  .demo-tip {
    margin-top: 8px;
    font-size: 11px;
    color: #a0a6b8;
    line-height: 1.6;
  }
}
</style>

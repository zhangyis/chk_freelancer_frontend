<template>
  <div class="login">
    <div class="hero">
      <div class="logo">辰漫坊</div>
      <h1>接单，从看清镜头开始</h1>
      <p>作品决定接单率 · 报价即看到手 · 验收有基准</p>
    </div>

    <div class="form">
      <van-tabs v-model:active="mode" shrink class="mode-tabs">
        <van-tab title="密码登录" name="password" />
        <van-tab title="验证码登录" name="sms" />
      </van-tabs>

      <van-cell-group inset>
        <van-field v-model="form.mobile" label="手机号" placeholder="请输入手机号" maxlength="11" />
        <van-field v-if="mode === 'password'" v-model="form.password" type="password" label="密码" placeholder="请输入密码" />
        <template v-else>
          <van-field v-model="form.code" label="验证码" placeholder="请输入短信验证码" maxlength="6">
            <template #button>
              <van-button size="small" plain round type="primary" class="sms-btn" :disabled="countdown > 0" @click="onSendCode">
                {{ countdown > 0 ? `${countdown}s 后重发` : '获取验证码' }}
              </van-button>
            </template>
          </van-field>
        </template>
      </van-cell-group>

      <div style="padding: 16px 16px 0">
        <van-button type="primary" block round :loading="loading" @click="onSubmit">
          {{ mode === 'password' ? '登 录' : '验证码登录' }}
        </van-button>
      </div>

      <!-- AUTH2：没有账号可自助注册（表单在本页弹层内，注册成功直接进大厅） -->
      <div class="reg-entry">
        <span>还没有账号？</span>
        <span class="link" @click="openRegister">注册账号</span>
      </div>

      <!-- AUTH1：登录前必须勾选协议（协议内容走弹窗，不新增路由） -->
      <div class="agree">
        <van-checkbox v-model="agree" icon-size="15px" shape="square">
          <span class="agree-text">
            我已阅读并同意<span class="link" @click.stop="openAgreement('user')">《用户协议》</span>与<span
              class="link" @click.stop="openAgreement('privacy')">《隐私政策》</span>
          </span>
        </van-checkbox>
      </div>

      <div class="wechat-entry">
        <van-divider>其他登录方式</van-divider>
        <van-button plain block round class="wechat-btn" :loading="wechatLoading" @click="onWechatLogin">
          <van-icon name="wechat" class="wechat-icon" /> 微信一键登录
        </van-button>
      </div>

      <div class="tip">
        <van-notice-bar left-icon="info-o" :scrollable="false" wrapable
          text="接单端使用手机号登录；报价前需完成实名认证，实名状态以账号中心为准。" />
      </div>

      <div class="demo">
        <div class="demo-title">演示账号</div>
        <div class="demo-item" @click="fill('13900000001')">
          <span class="m">13900000001</span><span class="r">墨白 · 金牌</span>
        </div>
        <div class="demo-item" @click="fill('13900000002')">
          <span class="m">13900000002</span><span class="r">青禾 · 银牌</span>
        </div>
      </div>
    </div>

    <!-- AUTH2：账号密码注册（手机号+密码+确认密码，昵称可选），不新增路由 -->
    <van-popup v-model:show="registerVisible" position="bottom" round class="reg-popup">
      <div class="reg-head">
        <div class="reg-title">注册接单账号</div>
        <div class="reg-sub">手机号即登录账号，注册成功直接进入派单大厅</div>
      </div>
      <van-cell-group inset>
        <van-field v-model="regForm.mobile" label="手机号" placeholder="请输入手机号" maxlength="11" />
        <van-field v-model="regForm.password" type="password" label="密码" maxlength="20"
          placeholder="8~20 位，需含字母和数字" />
        <van-field v-model="regForm.confirmPassword" type="password" label="确认密码" maxlength="20"
          placeholder="请再次输入密码" />
        <van-field v-model="regForm.nickname" label="昵称" maxlength="20" placeholder="选填，不填自动生成" />
      </van-cell-group>
      <!-- DEMA5：注册弹层内独立协议勾选（与登录页 agree 互不影响），弹层内即可勾选 -->
      <div class="reg-agree">
        <van-checkbox v-model="regAgree" icon-size="15px" shape="square">
          <span class="agree-text">
            我已阅读并同意<span class="link" @click.stop="openAgreement('user')">《用户协议》</span>与<span
              class="link" @click.stop="openAgreement('privacy')">《隐私政策》</span>
          </span>
        </van-checkbox>
      </div>
      <div class="reg-actions">
        <van-button type="primary" block round :loading="regLoading" @click="onRegister">注册并登录</van-button>
        <div class="reg-back" @click="registerVisible = false">已有账号，去登录</div>
      </div>
    </van-popup>

    <!-- 微信首次登录：未绑定手机号时引导绑定（mock 模式可先用演示手机号） -->
    <van-dialog v-model:show="bindVisible" title="绑定手机号" :show-cancel-button
      confirm-button-text="确认绑定" @confirm="onBindPhone">
      <div class="bind-body">
        <p>该微信尚未绑定手机号，请绑定后登录。</p>
        <van-field v-model="bindMobile" label="手机号" placeholder="请输入手机号" maxlength="11" />
      </div>
    </van-dialog>

    <!-- 协议弹窗：登录页内自包含，不新增路由 -->
    <van-dialog v-model:show="agreementVisible" :title="agreementTitle" confirm-button-text="我知道了" :z-index="2200">
      <div class="agreement-body" v-html="agreementHtml" />
    </van-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { showToast } from 'vant'
import { setToken } from '@/utils/auth'
import { cancelPendingExpire } from '@/utils/request'
import { subscribeWechatCode } from '@/shared/native'
import { login, sendSmsCode, smsLogin, wechatConfig, wechatLogin, wechatBindPhone, register } from '@/features/auth/api'

/**
 * 落地登录态：写 token 并撤销「登录过期跳登录」的待执行定时器（DEMA4）。
 * 否则旧会话 401 排下的 600ms 跳转会在注册/登录成功后照样触发，把新登录态踢回登录页 ——
 * 表现为「注册完进首页还要再登录一次」。
 */
function persistToken(token) {
  setToken(token)
  cancelPendingExpire()
}

const router = useRouter()
const route = useRoute()
const loading = ref(false)
const mode = ref('password')
const form = reactive({ mobile: '13900000001', password: '123456', code: '' })
const countdown = ref(0)
let timer = null

// AUTH1：协议勾选（登录/验证码登录都必须先同意），协议内容走弹窗
const agree = ref(false)
const agreementVisible = ref(false)
const agreementTitle = ref('用户协议')
const agreementHtml = ref('')
const AGREEMENTS = {
  user: {
    title: '辰漫坊用户协议（摘要）',
    html: '<p>1. 您在辰漫坊注册并使用接单服务，需保证提交的作品、报价与实名信息真实有效。</p>'
      + '<p>2. 平台仅提供需求撮合、资金托管与验收工具，订单交付与验收以双方确认的镜头清单为准。</p>'
      + '<p>3. 严禁盗用他人作品、虚假报价、恶意刷量；违规账号平台有权限制功能并扣减信誉分。</p>'
      + '<p>4. 完整条款以平台公示的正式协议为准。</p>'
  },
  privacy: {
    title: '辰漫坊隐私政策（摘要）',
    html: '<p>1. 我们仅收集登录与服务必需的信息：手机号、实名资料、作品与订单数据。</p>'
      + '<p>2. 手机号用于登录验证与订单通知，页面展示默认脱敏。</p>'
      + '<p>3. 未经您同意，不会将个人信息提供给第三方，法律法规另有规定的除外。</p>'
      + '<p>4. 完整条款以平台公示的正式政策为准。</p>'
  }
}

function openAgreement(kind) {
  const item = AGREEMENTS[kind] || AGREEMENTS.user
  agreementTitle.value = item.title
  agreementHtml.value = item.html
  agreementVisible.value = true
}

// 微信登录（预留 mock）：wechatCode 为 SDK 授权回调 code；mock 模式用可控 code
const wechatLoading = ref(false)
const wechatCode = ref('')
const bindVisible = ref(false)
const bindMobile = ref('13900000001')

// 微信 SDK 集成位（B9）：App 壳内授权回调拿到 code 后由原生层注入，
// 这里订阅并回填 wechatCode，走与 H5 mock 完全一致的登录链路。
const unsubscribeWechat = subscribeWechatCode((code) => {
  if (code) wechatCode.value = code
})

function fill(mobile) {
  form.mobile = mobile
  form.password = '123456'
  form.code = ''
}

/* ---------------- AUTH2 注册 ---------------- */

// 与后端 UserAuthDto.RegisterParam 同一正则：8~20 位，字母+数字，允许少量符号
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9!@#$%^&*()_+=.-]{8,20}$/

const registerVisible = ref(false)
const regLoading = ref(false)
// DEMA5：注册弹层自己的协议勾选状态，与登录页 agree 完全分离
const regAgree = ref(false)
const regForm = reactive({ mobile: '', password: '', confirmPassword: '', nickname: '' })

function openRegister() {
  // 已输入的手机号带过去，少打一次
  regForm.mobile = /^1[3-9]\d{9}$/.test(form.mobile) ? form.mobile : ''
  regForm.password = ''
  regForm.confirmPassword = ''
  regForm.nickname = ''
  regAgree.value = false
  registerVisible.value = true
}

async function onRegister() {
  if (regLoading.value) return
  if (!/^1[3-9]\d{9}$/.test(regForm.mobile)) {
    showToast('手机号格式不正确')
    return
  }
  if (!PASSWORD_RE.test(regForm.password)) {
    showToast('密码需 8~20 位，且同时包含字母和数字')
    return
  }
  if (regForm.password !== regForm.confirmPassword) {
    showToast('两次输入的密码不一致')
    return
  }
  if (!regAgree.value) {
    showToast('请先阅读并同意《用户协议》与《隐私政策》')
    return
  }
  regLoading.value = true
  try {
    const vo = await register({
      mobile: regForm.mobile,
      password: regForm.password,
      confirmPassword: regForm.confirmPassword,
      nickname: regForm.nickname
    })
    // 注册即登录：后端已签发 token，直接进大厅
    persistToken(vo.token)
    registerVisible.value = false
    showToast('注册成功，已自动登录')
    router.replace('/hall')
  } catch (err) {
    // request 拦截器已统一 showToast 后端 message（重复注册/弱密码等 400）
  } finally {
    regLoading.value = false
  }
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
  if (unsubscribeWechat) unsubscribeWechat()
})

async function onSendCode() {
  if (countdown.value > 0) return
  if (!/^1[3-9]\d{9}$/.test(form.mobile)) {
    showToast('手机号格式不正确')
    return
  }
  try {
    await sendSmsCode({ mobile: form.mobile })
    showToast('验证码已发送')
    startCountdown()
  } catch (err) {
    // 拦截器已统一提示（60s 冷却会提示操作太频繁）
  }
}

async function onSubmit() {
  if (loading.value) return
  if (!/^1[3-9]\d{9}$/.test(form.mobile)) {
    showToast('手机号格式不正确')
    return
  }
  if (!agree.value) {
    showToast('请先阅读并同意《用户协议》与《隐私政策》')
    return
  }
  loading.value = true
  try {
    let vo
    if (mode.value === 'password') {
      if (!form.password) {
        showToast('请输入密码')
        return
      }
      vo = await login({ mobile: form.mobile, password: form.password })
    } else {
      if (!form.code) {
        showToast('请输入验证码')
        return
      }
      vo = await smsLogin({ mobile: form.mobile, code: form.code })
    }
    persistToken(vo.token)
    showToast(`欢迎回来${vo.name ? '，' + vo.name : ''}`)
    router.replace(route.query.redirect || '/hall')
  } catch (err) {
    // request 拦截器已统一 showToast 后端 message，这里不重复提示
  } finally {
    loading.value = false
  }
}

// 微信按钮：先查开通状态；未配置（app-id 空 = mock）时 toast「未开通」。
// 资质到位后 enabled=true，此处接入 App 微信 SDK 授权回调拿到 code 再走 login。
async function onWechatLogin() {
  if (wechatLoading.value) return
  wechatLoading.value = true
  try {
    const cfg = await wechatConfig()
    if (!cfg.enabled) {
      showToast('微信登录未开通')
      return
    }
    // SDK 授权位预留：App 壳内拿到授权 code 后赋值 wechatCode；H5 未接入 SDK 时提示
    if (!wechatCode.value) {
      showToast('请在 App 内使用微信授权登录')
      return
    }
    await doWechatLogin(wechatCode.value)
  } catch (err) {
    // request 拦截器已统一提示
  } finally {
    wechatLoading.value = false
  }
}

async function doWechatLogin(code) {
  const vo = await wechatLogin({ code })
  if (vo.needBindPhone) {
    bindMobile.value = form.mobile || '13900000001'
    bindVisible.value = true
    return
  }
  finishLogin(vo)
}

async function onBindPhone() {
  if (!/^1[3-9]\d{9}$/.test(bindMobile.value)) {
    showToast('手机号格式不正确')
    return
  }
  try {
    const vo = await wechatBindPhone({ code: wechatCode.value, mobile: bindMobile.value })
    finishLogin(vo)
  } catch (err) {
    // request 拦截器已统一提示
  }
}

function finishLogin(vo) {
  persistToken(vo.token)
  showToast(`欢迎回来${vo.name ? '，' + vo.name : ''}`)
  router.replace(route.query.redirect || '/hall')
}
</script>

<style scoped lang="scss">
.login {
  min-height: 100vh;
  background: #fff;
}

.hero {
  padding: 54px 24px 34px;
  background: linear-gradient(150deg, #2d2456, #5b4be8);
  color: #fff;

  .logo {
    font-size: 13px;
    opacity: 0.75;
    margin-bottom: 26px;
    letter-spacing: 2px;
  }

  h1 {
    font-size: 22px;
    margin: 0 0 10px;
    font-weight: 600;
  }

  p {
    font-size: 12.5px;
    opacity: 0.72;
    margin: 0;
    line-height: 1.7;
  }
}

.form {
  margin-top: -18px;
  border-radius: 16px 16px 0 0;
  background: #fff;
  padding-top: 20px;
  position: relative;
}

.mode-tabs {
  margin: 0 6px 14px;
  --van-tabs-bottom-bar-color: #5b4be8;
}

.sms-btn {
  min-width: 108px;
}

/* AUTH2 注册入口 + 弹层表单 */
.reg-entry {
  padding: 12px 16px 0;
  text-align: center;
  font-size: 12.5px;
  color: #969799;

  .link {
    color: #5b4be8;
    margin-left: 2px;
  }
}

.reg-popup {
  padding-bottom: 18px;

  .reg-head {
    padding: 20px 20px 8px;
  }

  .reg-title {
    font-size: 17px;
    font-weight: 600;
    color: #323233;
  }

  .reg-sub {
    margin-top: 6px;
    font-size: 11.5px;
    color: #969799;
    line-height: 1.6;
  }

  .reg-actions {
    padding: 16px 16px 0;
  }

  /* DEMA5：弹层内协议勾选 */
  .reg-agree {
    padding: 14px 20px 0;
    --van-checkbox-size: 15px;

    .agree-text {
      font-size: 11.5px;
      color: #969799;
      line-height: 1.6;
    }

    .link {
      color: #5b4be8;
    }
  }

  .reg-back {
    margin-top: 14px;
    text-align: center;
    font-size: 12.5px;
    color: #969799;
  }
}

.agree {
  padding: 12px 16px 0;
  --van-checkbox-size: 15px;

  .agree-text {
    font-size: 11.5px;
    color: #969799;
    line-height: 1.6;
  }

  .link {
    color: #5b4be8;
  }
}

.agreement-body {
  padding: 8px 16px 12px;
  max-height: 46vh;
  overflow-y: auto;
  font-size: 12.5px;
  line-height: 1.8;
  color: #646566;

  p {
    margin: 0 0 8px;
  }
}

.wechat-entry {
  padding: 6px 16px 0;

  .wechat-btn {
    color: #07c160;
    border-color: #07c160;
    height: 44px;
    font-size: 14px;
  }

  .wechat-icon {
    margin-right: 4px;
    font-size: 17px;
    vertical-align: -2px;
  }
}

.bind-body {
  padding: 8px 16px 16px;

  p {
    margin: 0 0 12px;
    font-size: 13px;
    color: #646566;
  }
}

.tip {
  margin-top: 18px;
}

.demo {
  padding: 18px 24px 30px;

  .demo-title {
    font-size: 11.5px;
    color: #969799;
    margin-bottom: 8px;
  }

  .demo-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 0;
    font-size: 12.5px;

    .m {
      font-family: Consolas, monospace;
      color: #323233;
    }

    .r {
      color: #5b4be8;
      background: #f0edff;
      border-radius: 3px;
      padding: 1px 6px;
      font-size: 11px;
    }
  }
}
</style>

<template>
  <!-- 钱包子页 -->
  <WalletView v-if="view === 'wallet'" @back="view = 'profile'" />

  <!-- 资料编辑子页（B14）：保存后回到我的页并即时刷新 -->
  <ProfileEdit v-else-if="view === 'edit'" @back="view = 'profile'" @saved="loadProfile" />

  <!-- 我的邀约子页（OPT1）：不回路由，沿用既有子页模式，避免改动公共层 router -->
  <InviteList v-else-if="view === 'invites'" @back="view = 'profile'" />

  <!-- 我的整包（PKG1）：发布/审核/在售/售罄/下架/驳回全在子页内，同样不改公共层 router -->
  <MarketList v-else-if="view === 'packages'" @back="view = 'profile'" />

  <!-- 创作者经营看板（OPT7）：曝光/转化/收入/信誉趋势 + 作品表现，只读子页 -->
  <DashboardView v-else-if="view === 'dashboard'" @back="view = 'profile'" />

  <!-- 订阅条件（OPT8）：题材/画风/预算/关键词，命中新需求/新整包即推站内通知 -->
  <SubscribeView v-else-if="view === 'subscribe'" @back="view = 'profile'" />

  <div v-else class="profile-page">
    <header class="pf-head" @click="view = 'edit'">
      <i class="orb orb-a" aria-hidden="true"></i>
      <i class="orb orb-b" aria-hidden="true"></i>

      <div class="pf-top">
        <div class="avatar-ring">
          <img v-if="profile.avatar" class="avatar" :src="profile.avatar" alt="" />
          <div v-else class="avatar">{{ avatarChar }}</div>
        </div>

        <div class="pf-info">
          <div class="pf-name-row">
            <h1 class="name">{{ profile.nickname || '接单人' }}</h1>
            <van-icon name="arrow" class="head-arrow" />
          </div>
          <div class="pf-tags">
            <span class="lv">{{ profile.levelText || '青铜' }}</span>
            <span class="style-text">{{ styleText }}</span>
          </div>
        </div>
      </div>

      <div class="pf-hint">点击头像或昵称，完善资料与擅长题材</div>
    </header>

    <section class="credit card" @click="gotoCredit">
      <div class="credit-title">
        <span class="ct-left">
          <van-icon name="medal-o" />
          信誉表现
        </span>
        <span class="credit-score">
          信誉分 {{ profile.creditScore ?? '—' }}
          <van-icon name="arrow" />
        </span>
      </div>

      <div class="credit-row">
        <div class="item">
          <div class="v">{{ fmtRate(profile.firstPassRate) }}</div>
          <div class="k">一次通过</div>
        </div>
        <div class="item">
          <div class="v">{{ fmtRate(profile.reworkRate) }}</div>
          <div class="k">返工率</div>
        </div>
        <div class="item">
          <div class="v">{{ profile.finishedOrders ?? '—' }}</div>
          <div class="k">完成单</div>
        </div>
      </div>

      <div class="credit-tip">信誉分影响等级展示与接单资格，点击查看明细与规则</div>
    </section>

    <!-- OPT1：适合我的需求（匹配度 >= 门槛的招募中需求），点进去直接看「只看适合我」的大厅 -->
    <section class="suit card" @click="gotoSuitable">
      <div class="suit-main">
        <span class="suit-k">
          <van-icon name="fire-o" />
          适合我的需求
        </span>
        <span class="suit-v">
          {{ suitableEnabled ? suitableCount : '—' }}
          <em v-if="suitableEnabled">个</em>
        </span>
      </div>
      <div class="suit-sub">
        {{ suitableEnabled ? `当前 ${totalRecruiting} 个需求招募中，按匹配度排序` : suitableHint || '完善擅长题材后即可看到匹配推荐' }}
      </div>
      <van-icon name="arrow" class="suit-arrow" />
    </section>

    <div class="group-label">账户</div>
    <nav class="menu card">
      <!-- OPT7：创作者经营看板入口（曝光/转化/收入/信誉趋势 + 作品表现） -->
      <button type="button" class="menu-item" @click="view = 'dashboard'">
        <span class="mi-ico i-dash"><van-icon name="bar-chart-o" /></span>
        <span class="mi-label">经营看板</span>
        <span class="mi-value">曝光 · 转化 · 收入</span>
        <van-icon name="arrow" class="mi-arrow" />
      </button>

      <button type="button" class="menu-item" @click="view = 'wallet'">
        <span class="mi-ico i-wallet"><van-icon name="balance-o" /></span>
        <span class="mi-label">钱包与结算单</span>
        <span class="mi-value"></span>
        <van-icon name="arrow" class="mi-arrow" />
      </button>

      <!-- OPT8：订阅条件入口（题材/画风/预算/关键词，命中后消息中心提醒） -->
      <button type="button" class="menu-item" @click="view = 'subscribe'">
        <span class="mi-ico i-sub"><van-icon name="bookmark-o" /></span>
        <span class="mi-label">订阅条件</span>
        <span class="mi-value">新需求自动提醒</span>
        <van-icon name="arrow" class="mi-arrow" />
      </button>

      <!-- PKG1：C 端整包发布与「我的整包」入口 -->
      <button type="button" class="menu-item" @click="view = 'packages'">
        <span class="mi-ico i-pkg"><van-icon name="shop-o" /></span>
        <span class="mi-label">我的整包</span>
        <span class="mi-value">发布 · 审核 · 销量</span>
        <van-icon name="arrow" class="mi-arrow" />
      </button>

      <button type="button" class="menu-item" @click="go('/credit')">
        <span class="mi-ico i-credit"><van-icon name="chart-trending-o" /></span>
        <span class="mi-label">信誉分与流水</span>
        <span class="mi-value">{{ profile.creditScore ?? '—' }} 分</span>
        <van-icon name="arrow" class="mi-arrow" />
      </button>

      <button type="button" class="menu-item" @click="go('/notifications')">
        <span class="mi-ico i-bell"><van-icon name="bell" /></span>
        <span class="mi-label">消息中心</span>
        <span class="mi-value" :class="{ hot: unread > 0 }">{{ unreadText }}</span>
        <van-icon name="arrow" class="mi-arrow" />
      </button>

      <!-- OPT1：需求方定向邀请我的单子，接受 / 拒绝都在这一页 -->
      <button type="button" class="menu-item" @click="view = 'invites'">
        <span class="mi-ico i-invite"><van-icon name="envelop-o" /></span>
        <span class="mi-label">我的邀约</span>
        <span class="mi-value">需求方定向邀请</span>
        <van-icon name="arrow" class="mi-arrow" />
      </button>
    </nav>

    <div class="group-label">服务</div>
    <nav class="menu card">
      <button type="button" class="menu-item" @click="go('/reports')">
        <span class="mi-ico i-report"><van-icon name="warning-o" /></span>
        <span class="mi-label">我的举报</span>
        <van-icon name="arrow" class="mi-arrow" />
      </button>

      <button type="button" class="menu-item" @click="go('/orders')">
        <span class="mi-ico i-apply"><van-icon name="orders-o" /></span>
        <span class="mi-label">我的申请</span>
        <van-icon name="arrow" class="mi-arrow" />
      </button>

      <button type="button" class="menu-item" @click="go('/appeals')">
        <span class="mi-ico i-appeal"><van-icon name="shield-o" /></span>
        <span class="mi-label">争议与申诉</span>
        <van-icon name="arrow" class="mi-arrow" />
      </button>

      <button type="button" class="menu-item" @click="noop">
        <span class="mi-ico i-id"><van-icon name="idcard" /></span>
        <span class="mi-label">实名认证</span>
        <span class="mi-value">{{ realNameText }}</span>
        <van-icon name="arrow" class="mi-arrow" />
      </button>
    </nav>

    <div class="logout-wrap">
      <button type="button" class="logout" @click="logout">退出登录</button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { removeToken } from '@/utils/auth'
import WalletView from '@/features/wallet/views/index.vue'
import ProfileEdit from '@/features/profile/views/edit.vue'
import InviteList from '@/features/match/views/invites.vue'
import MarketList from '@/features/market/views/index.vue'
import DashboardView from '@/features/dashboard/views/index.vue'
import SubscribeView from '@/features/subscribe/views/index.vue'
import { getProfileInfo } from '@/features/profile/api'
import { getUnreadCount } from '@/features/notification/api'
import { getSuitableSummary } from '@/features/match/api'

const router = useRouter()
const route = useRoute()
const view = ref('profile')
const profile = ref({})
const unread = ref(0)

/* ==================== OPT1：适合我的需求 ==================== */
const suitableEnabled = ref(false)
const suitableCount = ref(0)
const totalRecruiting = ref(0)
const suitableHint = ref('')

/**
 * 未读通知数（U3）：消息中心的角标；接口失败不影响页面其它内容
 */
const unreadText = computed(() => (unread.value > 0 ? `${unread.value} 条未读` : ''))

async function loadUnread() {
  try {
    const res = await getUnreadCount()
    unread.value = Number(res?.unreadCount || 0)
  } catch (e) {
    unread.value = 0
  }
}

const avatarChar = computed(() => {
  const n = profile.value.nickname || '接单人'
  return n.slice(0, 1)
})

const styleText = computed(() => {
  const tags = Array.isArray(profile.value.styleTags) ? profile.value.styleTags : []
  return tags.length ? tags.join(' · ') : '点击完善擅长题材'
})

const realNameText = computed(() => {
  const map = { PASSED: '已认证', PENDING: '审核中', NONE: '未认证' }
  return map[profile.value.realNameStatus] || '未认证'
})

function fmtRate(v) {
  return v == null ? '—' : `${v}%`
}

/** 进入/保存/返回后都会重拉，保证卡片即时刷新 */
async function loadProfile() {
  try {
    profile.value = (await getProfileInfo()) || {}
  } catch (e) {
    // 拉取失败保持占位展示，不打断页面
  }
}

loadProfile()
loadUnread()
loadSuitable()

// OPT8：大厅空态「去订阅」带 ?view=subscribe 进来时直接打开订阅子页（沿用子页模式，不改公共层 router）
if (String(route.query.view || '') === 'subscribe') {
  view.value = 'subscribe'
}

/** 适合我的需求数（OPT1）：接口失败或匹配未启用时只是不展示数字，不影响页面 */
async function loadSuitable() {
  try {
    const data = await getSuitableSummary()
    suitableEnabled.value = !!data?.matchEnabled
    suitableCount.value = Number(data?.suitableCount || 0)
    totalRecruiting.value = Number(data?.totalRecruiting || 0)
    suitableHint.value = data?.disabledReason || ''
  } catch (e) {
    suitableEnabled.value = false
  }
}

/** 进大厅并自动打开「只看适合我」 */
function gotoSuitable() {
  if (!suitableEnabled.value) {
    // 未完善资料：直接去编辑页补擅长题材，比给一个空列表有用
    view.value = 'edit'
    return
  }
  router.push({ path: '/hall', query: { onlySuitable: '1' } })
}

function go(path) {
  router.push(path)
}

/** 实名认证暂无独立页面（原 van-cell 无跳转），保留同样的无操作语义 */
function noop() {}

function logout() {
  removeToken()
  router.replace('/login')
}

/** 信誉分入口（U4）：卡片与列表项都进「我的信誉分」页 */
function gotoCredit() {
  router.push('/credit')
}
</script>

<style scoped lang="scss">
.profile-page {
  padding-bottom: 12px;
}

/* ---------------------------------------------------------------- 头部 */
.pf-head {
  position: relative;
  overflow: hidden;
  padding: 26px var(--fl-gutter) 44px;
  color: #fff;
  background: var(--fl-grad);
  border-radius: 0 0 28px 28px;
  box-shadow: 0 12px 30px rgba(106, 92, 255, 0.22);
  cursor: pointer;

  .orb {
    position: absolute;
    border-radius: 50%;
    pointer-events: none;

    &.orb-a {
      width: 190px;
      height: 190px;
      right: -70px;
      top: -90px;
      background: radial-gradient(circle, rgba(255, 255, 255, 0.3), rgba(255, 255, 255, 0));
    }

    &.orb-b {
      width: 150px;
      height: 150px;
      left: -60px;
      bottom: -80px;
      background: radial-gradient(circle, rgba(255, 205, 255, 0.28), rgba(255, 255, 255, 0));
    }
  }

  .pf-top {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .avatar-ring {
    width: 68px;
    height: 68px;
    flex-shrink: 0;
    padding: 3px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.28);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.45);

    .avatar {
      width: 62px;
      height: 62px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.22);
      display: grid;
      place-items: center;
      font-size: 22px;
      font-weight: 600;
      object-fit: cover;
    }
  }

  .pf-info {
    flex: 1;
    min-width: 0;
  }

  .pf-name-row {
    display: flex;
    align-items: center;
    gap: 4px;

    .name {
      margin: 0;
      font-size: 21px;
      font-weight: 700;
      letter-spacing: -0.4px;
      line-height: 1.25;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .head-arrow {
      font-size: 14px;
      opacity: 0.7;
    }
  }

  .pf-tags {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 7px;
    min-width: 0;

    .lv {
      flex-shrink: 0;
      font-size: 10.5px;
      line-height: 1.5;
      padding: 2px 8px;
      border-radius: 999px;
      background: linear-gradient(135deg, #ffe3a1, #ffc766);
      color: #7a5410;
      font-weight: 600;
    }

    .style-text {
      font-size: 11.5px;
      color: rgba(255, 255, 255, 0.82);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .pf-hint {
    position: relative;
    margin-top: 16px;
    font-size: 10.5px;
    color: rgba(255, 255, 255, 0.62);
  }
}

/* ---------------------------------------------------------------- 信誉卡 */
.credit {
  position: relative;
  margin-top: -28px;
  padding: 16px;
  border-radius: var(--fl-r-lg);
  box-shadow: var(--fl-shadow);
  cursor: pointer;

  .credit-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;

    .ct-left {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 13.5px;
      font-weight: 600;

      .van-icon {
        color: var(--fl-brand);
        font-size: 16px;
      }
    }

    .credit-score {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      font-size: 11.5px;
      color: var(--fl-ink-3);

      .van-icon {
        font-size: 11px;
      }
    }
  }

  .credit-row {
    display: flex;
    gap: 8px;
    margin-top: 12px;

    .item {
      flex: 1;
      background: var(--fl-soft-2);
      border-radius: 12px;
      padding: 10px 0;
      text-align: center;

      .v {
        font-size: 18px;
        font-weight: 700;
        letter-spacing: -0.3px;
        color: var(--fl-ink);
        font-variant-numeric: tabular-nums;
      }

      .k {
        font-size: 10px;
        color: var(--fl-ink-3);
        margin-top: 2px;
      }

      &:first-child .v {
        color: var(--fl-brand);
      }
    }
  }

  .credit-tip {
    font-size: 10px;
    color: var(--fl-ink-3);
    margin-top: 10px;
  }
}

/* ---------------------------------------------------------------- 菜单 */
.group-label {
  padding: 12px var(--fl-gutter) 8px;
  font-size: 11px;
  font-weight: 500;
  color: var(--fl-ink-3);
  letter-spacing: 0.3px;
}

/* OPT1：适合我的需求 */
.suit {
  position: relative;
  margin: 10px var(--fl-gutter) 0;
  padding: 14px 34px 13px 16px;
  border-radius: var(--fl-r);
  cursor: pointer;

  .suit-main {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .suit-k {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--fl-ink);

    .van-icon {
      color: #ff6a3d;
    }
  }

  .suit-v {
    font-size: 20px;
    font-weight: 700;
    color: var(--fl-brand);
    font-variant-numeric: tabular-nums;

    em {
      font-style: normal;
      font-size: 11px;
      font-weight: 500;
      color: var(--fl-ink-3);
      margin-left: 2px;
    }
  }

  .suit-sub {
    margin-top: 5px;
    font-size: 11.5px;
    line-height: 1.6;
    color: var(--fl-ink-3);
  }

  .suit-arrow {
    position: absolute;
    right: 14px;
    top: 50%;
    transform: translateY(-50%);
    color: #c9c9d6;
  }
}

.menu {
  padding: 2px 14px;
  border-radius: var(--fl-r);

  .menu-item {
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    padding: 13px 0;
    border: 0;
    background: transparent;
    text-align: left;
    font-family: inherit;

    & + .menu-item {
      border-top: 1px solid var(--fl-line);
    }

    &:active {
      opacity: 0.7;
    }

    .mi-ico {
      width: 30px;
      height: 30px;
      flex-shrink: 0;
      display: grid;
      place-items: center;
      border-radius: 9px;
      font-size: 16px;

      &.i-wallet {
        color: #6a5cff;
        background: #efecff;
      }

      &.i-dash {
        color: #12b76a;
        background: #e9f8f0;
      }

      &.i-credit {
        color: #e07b1a;
        background: #fff3e4;
      }

      &.i-bell {
        color: #2f8bff;
        background: #e9f3ff;
      }

      &.i-report {
        color: #ff6a3d;
        background: #ffeee8;
      }

      &.i-apply {
        color: #0e9f5b;
        background: #e9f8f0;
      }

      &.i-appeal {
        color: #7a6bd8;
        background: #f2efff;
      }

      &.i-id {
        color: #4a8f9c;
        background: #e9f7f9;
      }

      &.i-invite {
        color: #c25bd8;
        background: #fbeaff;
      }

      &.i-pkg {
        color: #ff7a00;
        background: #fff3e8;
      }

      &.i-sub {
        color: #12a15c;
        background: #e8f7ef;
      }
    }

    .mi-label {
      flex: 1;
      min-width: 0;
      font-size: 14px;
      color: var(--fl-ink);
    }

    .mi-value {
      font-size: 12px;
      color: var(--fl-ink-3);

      &.hot {
        color: var(--fl-danger);
        font-weight: 500;
      }
    }

    .mi-arrow {
      font-size: 13px;
      color: #c8c8d6;
    }
  }
}

.logout-wrap {
  padding: 20px var(--fl-gutter) 8px;
  text-align: center;

  .logout {
    border: 0;
    background: transparent;
    font-family: inherit;
    font-size: 13px;
    color: var(--fl-ink-3);
    padding: 8px 18px;
  }
}
</style>

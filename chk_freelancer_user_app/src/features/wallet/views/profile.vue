<template>
  <!-- 钱包子页 -->
  <WalletView v-if="view === 'wallet'" @back="view = 'profile'" />

  <!-- 资料编辑子页（B14）：保存后回到我的页并即时刷新 -->
  <ProfileEdit v-else-if="view === 'edit'" @back="view = 'profile'" @saved="loadProfile" />

  <div v-else>
    <div class="profile-head" @click="view = 'edit'">
      <img v-if="profile.avatar" class="avatar" :src="profile.avatar" />
      <div v-else class="avatar">{{ avatarChar }}</div>
      <div class="info">
        <div class="name">{{ profile.nickname || '接单人' }}</div>
        <div class="tags">
          <span class="lv">{{ profile.levelText || '青铜' }}</span>
          <span>{{ styleText }}</span>
        </div>
      </div>
      <van-icon name="arrow" class="head-arrow" />
    </div>

    <div class="credit card" @click="gotoCredit">
      <div class="credit-title">
        <span>信誉</span>
        <span class="credit-score">信誉分 {{ profile.creditScore ?? '—' }}<van-icon name="arrow" /></span>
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
    </div>

    <van-cell-group inset>
      <van-cell title="钱包与结算单" is-link @click="view = 'wallet'" />
      <van-cell title="信誉分与流水" is-link to="/credit" :value="`${profile.creditScore ?? '—'} 分`" />
      <van-cell title="消息中心" is-link to="/notifications" :value="unreadText" />
      <van-cell title="我的举报" is-link to="/notifications?tab=1" />
      <van-cell title="实名认证" is-link :value="realNameText" />
      <van-cell title="我的申请" is-link to="/orders" />
      <van-cell title="争议与申诉" is-link to="/appeals" />
    </van-cell-group>

    <div style="padding: 16px">
      <van-button block round @click="logout">退出登录</van-button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { removeToken } from '@/utils/auth'
import WalletView from '@/features/wallet/views/index.vue'
import ProfileEdit from '@/features/profile/views/edit.vue'
import { getProfileInfo } from '@/features/profile/api'
import { getUnreadCount } from '@/features/notification/api'

const router = useRouter()
const view = ref('profile')
const profile = ref({})
const unread = ref(0)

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
.profile-head {
  background: linear-gradient(150deg, #5b4be8, #7a6bff);
  padding: 26px 18px 22px;
  color: #fff;
  display: flex;
  gap: 12px;
  align-items: center;
  cursor: pointer;

  .avatar {
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.24);
    display: grid;
    place-items: center;
    font-size: 18px;
    font-weight: 600;
    object-fit: cover;
    flex-shrink: 0;
  }

  .name {
    font-size: 17px;
    font-weight: 600;
  }

  .tags {
    font-size: 11.5px;
    opacity: 0.82;
    margin-top: 5px;
    display: flex;
    align-items: center;
    gap: 8px;

    .lv {
      background: rgba(255, 255, 255, 0.22);
      border-radius: 3px;
      padding: 1px 6px;
    }
  }

  .head-arrow {
    margin-left: auto;
    opacity: 0.8;
  }
}

.credit {
  margin-top: -12px;

  .credit-title {
    font-size: 12.5px;
    font-weight: 600;
    margin-bottom: 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;

    .credit-score {
      font-size: 11.5px;
      font-weight: 500;
      color: #5b4be8;
      display: flex;
      align-items: center;
      gap: 2px;
    }
  }

  .credit-row {
    display: flex;
    gap: 8px;

    .item {
      flex: 1;
      background: #f7f8fa;
      border-radius: 7px;
      padding: 8px 0;
      text-align: center;

      .v {
        font-size: 15px;
        font-weight: 600;
      }

      .k {
        font-size: 10.5px;
        color: #969799;
        margin-top: 2px;
      }
    }
  }

  .credit-tip {
    font-size: 10.5px;
    color: #969799;
    margin-top: 8px;
  }
}
</style>

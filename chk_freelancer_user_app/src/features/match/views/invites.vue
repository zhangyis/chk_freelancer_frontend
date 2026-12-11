<template>
  <div class="invite-page">
    <van-nav-bar title="我的邀约" left-arrow @click-left="back" />

    <van-tabs v-model:active="tab" sticky @change="reload">
      <van-tab v-for="t in tabs" :key="t.value" :title="t.label" :name="t.value" />
    </van-tabs>

    <div class="tip-bar">
      <van-icon name="info-o" />
      需求方定向邀请你接单，接受后可直接去大厅报价；邀约超过有效期自动失效。
    </div>

    <div v-if="error" class="empty-wrap">
      <van-empty image="error" description="邀约加载失败">
        <van-button size="small" round type="primary" @click="reload">重新加载</van-button>
      </van-empty>
    </div>

    <van-list
      v-else
      v-model:loading="loading"
      :finished="finished"
      :immediate-check="false"
      finished-text="没有更多了"
      @load="onLoad"
    >
      <article v-for="it in list" :key="it.id" class="card invite-card">
        <div class="ic-head">
          <h3 class="ic-title">{{ it.demandTitle || '需求已关闭' }}</h3>
          <span class="ic-status" :class="statusClass(it.status)">{{ it.statusDesc }}</span>
        </div>

        <div class="ic-meta">
          <span v-if="it.deliverTypeDesc" class="pill brand">{{ it.deliverTypeDesc }}</span>
          <span v-if="it.theme" class="pill">{{ it.theme }}</span>
          <span v-if="it.style" class="pill">{{ it.style }}</span>
        </div>

        <div class="ic-nums">
          <div class="num">
            <b>{{ it.shotTotal || 0 }} {{ ctOf(it).unit }}</b>
            <span>{{ ctOf(it).label }}</span>
          </div>
          <div class="num">
            <b>{{ priceShort(it.budgetMin) }}–{{ priceShort(it.budgetMax) }}</b>
            <span>预算</span>
          </div>
          <div class="num">
            <b>{{ it.deliveryDays || '—' }}</b>
            <span>交期(天)</span>
          </div>
        </div>

        <div v-if="it.matchScore != null" class="ic-match">
          <span class="score">匹配度 {{ it.matchScore }}</span>
          <span v-for="(r, i) in reasonList(it)" :key="i" class="reason">{{ r }}</span>
        </div>

        <div v-if="it.inviteNote" class="ic-note">需求方附言：{{ it.inviteNote }}</div>

        <div class="ic-foot">
          <span class="time">{{ datetime(it.createTime) }} 发出</span>
          <span v-if="it.status === 'PENDING' && it.remainSeconds != null" class="remain">
            {{ remainText(it.remainSeconds) }}
          </span>
          <span v-else-if="it.status === 'EXPIRED'" class="remain muted">已过期</span>
        </div>

        <div v-if="it.status === 'PENDING'" class="ic-actions">
          <van-button size="small" round plain type="primary" :loading="acting === it.id" @click="respond(it, false)">
            暂不接
          </van-button>
          <van-button size="small" round type="primary" :loading="acting === it.id" @click="respond(it, true)">
            接受邀约
          </van-button>
        </div>
      </article>

      <van-empty v-if="finished && !list.length" description="还没有收到邀约">
        <div class="empty-hint">完善擅长题材后，更匹配的需求方会找到你</div>
      </van-empty>
    </van-list>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { showToast, showConfirmDialog } from 'vant'
import { getMyInvites, respondInvite } from '@/features/match/api'
import { money, datetime } from '@/shared/format'
import { contentTypeInfo } from '@/features/demand/contentType'

const emit = defineEmits(['back'])

const tabs = [
  { label: '全部', value: '' },
  { label: '待响应', value: 'PENDING' },
  { label: '已接受', value: 'ACCEPTED' },
  { label: '已拒绝', value: 'REJECTED' },
  { label: '已过期', value: 'EXPIRED' }
]

const tab = ref('')
const list = ref([])
const pageNum = ref(1)
const pageSize = 10
const total = ref(0)
const loading = ref(false)
const finished = ref(false)
const error = ref(false)
const acting = ref(null)

function priceShort(v) {
  return money(v).replace(/\.00$/, '')
}

function reasonList(it) {
  if (!it.matchReason) return []
  return String(it.matchReason).split(',').filter(Boolean).slice(0, 3)
}

function statusClass(status) {
  return {
    's-pending': status === 'PENDING',
    's-accept': status === 'ACCEPTED',
    's-reject': status === 'REJECTED',
    's-expire': status === 'EXPIRED'
  }
}

function remainText(sec) {
  if (sec == null) return ''
  if (sec <= 0) return '即将失效'
  const day = Math.floor(sec / 86400)
  const hour = Math.floor((sec % 86400) / 3600)
  if (day > 0) return `剩 ${day} 天 ${hour} 小时`
  return `剩 ${hour} 小时`
}

function back() {
  emit('back')
}

async function fetchPage(next) {
  const data = await getMyInvites({ pageNum: next, pageSize, status: tab.value || undefined })
  const rows = data?.list || []
  list.value = next === 1 ? rows : list.value.concat(rows)
  total.value = data?.total || 0
  pageNum.value = next
  finished.value = list.value.length >= total.value || rows.length === 0
}

/** van-list 触底加载：页码自增；首屏由 reload() 主动触发 */
async function onLoad() {
  try {
    await fetchPage(pageNum.value + 1)
  } catch (e) {
    error.value = true
    finished.value = true
  } finally {
    loading.value = false
  }
}

/** 切 tab / 下拉刷新：清空后重新从第 1 页拉，避免页码错位 */
async function reload() {
  list.value = []
  pageNum.value = 0
  total.value = 0
  finished.value = false
  error.value = false
  loading.value = true
  await onLoad()
}

async function respond(item, accept) {
  if (acting.value) return
  try {
    if (!accept) {
      await showConfirmDialog({
        title: '不接这一单？',
        message: '拒绝后需求方会收到通知，之后仍可在需求大厅报价这一单。',
        confirmButtonText: '确认拒绝',
        cancelButtonText: '再想想'
      })
    }
    acting.value = item.id
    await respondInvite({ inviteId: item.id, accept })
    showToast(accept ? '已接受邀约' : '已拒绝')
    reload()
  } catch (e) {
    // 取消确认框或接口报错：接口错误已由拦截器提示
  } finally {
    acting.value = null
  }
}

reload()

/** DEMA13：邀请卡片上的内容类型（图片/视频/镜头/文案），后端下发优先 */
function ctOf(it) {
  return contentTypeInfo(it || {})
}
</script>

<style scoped lang="scss">
.invite-page {
  min-height: 100vh;
  background: #f4f4f8;
  padding-bottom: 24px;
}

.tip-bar {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 10px var(--fl-gutter) 0;
  padding: 9px 12px;
  border-radius: 12px;
  font-size: 11.5px;
  line-height: 1.6;
  color: #6d6a86;
  background: #efeafe;
}

.invite-card {
  margin: 10px var(--fl-gutter) 0;
  padding: 14px 14px 12px;

  .ic-head {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    justify-content: space-between;
  }

  .ic-title {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.42;
  }

  .ic-status {
    flex-shrink: 0;
    font-size: 11px;
    padding: 3px 9px;
    border-radius: 999px;
    background: #f1f1f6;
    color: var(--fl-ink-3);

    &.s-pending {
      color: #c47f00;
      background: #fff5e6;
    }

    &.s-accept {
      color: #0e9f5b;
      background: #e9f8f0;
    }

    &.s-reject {
      color: #a0a0b4;
      background: #f4f4f8;
    }

    &.s-expire {
      color: #a0a0b4;
      background: #f7f7fb;
    }
  }

  .ic-meta {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-top: 8px;
  }

  .ic-nums {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
    margin-top: 10px;
    padding: 9px 4px;
    border-radius: 12px;
    background: var(--fl-soft-2);

    .num {
      text-align: center;

      b {
        display: block;
        font-size: 13.5px;
        font-weight: 600;
        color: var(--fl-ink-2);
        font-variant-numeric: tabular-nums;
      }

      span {
        display: block;
        margin-top: 1px;
        font-size: 9.5px;
        color: var(--fl-ink-3);
      }
    }
  }

  .ic-match {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: 10px;

    .score {
      font-size: 11.5px;
      font-weight: 600;
      color: #fff;
      background: var(--fl-grad);
      border-radius: 999px;
      padding: 3px 10px;
    }

    .reason {
      font-size: 10.5px;
      color: #5b4be8;
      background: #f0edff;
      border-radius: 999px;
      padding: 2px 8px;
    }
  }

  .ic-note {
    margin-top: 8px;
    font-size: 11.5px;
    line-height: 1.6;
    color: var(--fl-ink-2);
  }

  .ic-foot {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;

    .time {
      font-size: 10.5px;
      color: var(--fl-ink-3);
    }

    .remain {
      margin-left: auto;
      font-size: 10.5px;
      color: var(--fl-brand);

      &.muted {
        color: var(--fl-ink-3);
      }
    }
  }

  .ic-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--fl-line);
  }
}

.empty-wrap {
  padding-top: 40px;
}

.empty-hint {
  margin-top: 6px;
  font-size: 11.5px;
  color: var(--fl-ink-3);
}
</style>

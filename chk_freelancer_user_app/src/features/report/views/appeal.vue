<template>
  <div class="appeal-page">
    <van-nav-bar title="我的申诉" left-arrow @click-left="back" />

    <van-tabs v-model:active="tab" sticky>
      <van-tab title="可申诉的处置">
        <van-pull-refresh v-model="punishRefreshing" @refresh="reloadPunish">
          <div v-if="punishError" class="empty-wrap">
            <van-empty image="error" description="处置记录加载失败">
              <van-button size="small" round type="primary" @click="reloadPunish">重新加载</van-button>
            </van-empty>
          </div>
          <van-list
            v-else
            v-model:loading="punishLoading"
            :finished="punishFinished"
            finished-text="没有更多了"
            @load="loadPunish"
          >
            <div v-for="item in punishments" :key="item.reportId" class="card item">
              <div class="row">
                <span class="title">{{ item.targetTypeText }}处置 · {{ item.reportType }}</span>
                <span class="time">{{ datetime(item.handledTime) }}</span>
              </div>
              <div v-if="item.workTitle" class="content">作品：{{ item.workTitle }}</div>
              <div class="content">处置：{{ item.handleActionText || '警告' }}</div>
              <div v-if="item.handleNote" class="content">说明：{{ item.handleNote }}</div>
              <div class="meta">
                <span v-if="item.appealable" class="tag st-pending">
                  可申诉（截止 {{ datetime(item.appealDeadline) }}）
                </span>
                <span v-else-if="item.appealId" class="tag" :class="statusClass(item.appealStatus)">
                  已申诉 · {{ item.appealStatusText }}
                </span>
                <span v-else-if="item.expired" class="tag st-rejected">已超过申诉期</span>
                <van-button
                  v-if="item.appealable"
                  size="mini"
                  round
                  type="primary"
                  @click="openAppeal(item)"
                >
                  申诉
                </van-button>
              </div>
            </div>
            <van-empty v-if="punishFinished && !punishments.length" description="暂无被处置记录" />
          </van-list>
        </van-pull-refresh>
      </van-tab>

      <van-tab title="我的申诉">
        <van-pull-refresh v-model="listRefreshing" @refresh="reloadList">
          <div v-if="listError" class="empty-wrap">
            <van-empty image="error" description="申诉记录加载失败">
              <van-button size="small" round type="primary" @click="reloadList">重新加载</van-button>
            </van-empty>
          </div>
          <van-list
            v-else
            v-model:loading="listLoading"
            :finished="listFinished"
            finished-text="没有更多了"
            @load="loadList"
          >
            <div v-for="item in appeals" :key="item.id" class="card item">
              <div class="row">
                <span class="title">{{ item.targetTypeText }} · {{ item.reportType }}</span>
                <span class="time">{{ datetime(item.createdTime) }}</span>
              </div>
              <div v-if="item.workTitle" class="content">作品：{{ item.workTitle }}</div>
              <div class="content">原处置：{{ item.handleActionText || '警告' }}</div>
              <div class="content">申诉理由：{{ item.reason }}</div>
              <div class="meta">
                <span class="tag" :class="statusClass(item.status)">{{ item.statusText }}</span>
                <span v-if="item.handledTime" class="note">复核于 {{ datetime(item.handledTime) }}</span>
              </div>
              <div v-if="item.handleNote" class="content">复核说明：{{ item.handleNote }}</div>
            </div>
            <van-empty v-if="listFinished && !appeals.length" description="还没有申诉记录" />
          </van-list>
        </van-pull-refresh>
      </van-tab>
    </van-tabs>

    <appeal-dialog v-model:show="dialog" :punish="current" @submitted="onSubmitted" />
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getMyAppealPage, getMyPunishments } from '@/features/report/api'
import AppealDialog from '@/features/report/components/appeal-dialog.vue'
import { datetime } from '@/shared/format'

const route = useRoute()
const router = useRouter()
const tab = ref(Number(route.query.tab) === 1 ? 1 : 0)

const dialog = ref(false)
const current = ref({})

/* -------------------- 可申诉的处置 -------------------- */
const punishments = ref([])
const punishLoading = ref(false)
const punishFinished = ref(false)
const punishError = ref(false)
const punishRefreshing = ref(false)
const punishPage = ref(1)

async function loadPunish() {
  punishLoading.value = true
  try {
    const res = await getMyPunishments({ pageNum: punishPage.value, pageSize: 10 })
    punishments.value = punishPage.value === 1 ? res.list || [] : punishments.value.concat(res.list || [])
    punishFinished.value = punishments.value.length >= (res.total || 0)
    punishPage.value += 1
    openFromRoute()
  } catch (e) {
    punishError.value = !punishments.value.length
    punishFinished.value = true
  } finally {
    punishLoading.value = false
    punishRefreshing.value = false
  }
}

function reloadPunish() {
  punishPage.value = 1
  punishFinished.value = false
  punishments.value = []
  loadPunish()
}

/* -------------------- 我的申诉 -------------------- */
const appeals = ref([])
const listLoading = ref(false)
const listFinished = ref(false)
const listError = ref(false)
const listRefreshing = ref(false)
const listPage = ref(1)

async function loadList() {
  listLoading.value = true
  try {
    const res = await getMyAppealPage({ pageNum: listPage.value, pageSize: 10 })
    appeals.value = listPage.value === 1 ? res.list || [] : appeals.value.concat(res.list || [])
    listFinished.value = appeals.value.length >= (res.total || 0)
    listPage.value += 1
  } catch (e) {
    listError.value = !appeals.value.length
    listFinished.value = true
  } finally {
    listLoading.value = false
    listRefreshing.value = false
  }
}

function reloadList() {
  listPage.value = 1
  listFinished.value = false
  appeals.value = []
  loadList()
}

/* -------------------- 交互 -------------------- */
function openAppeal(item) {
  current.value = item
  dialog.value = true
}

/**
 * 从通知点进来时带 ?reportId=xxx，自动打开对应处置的申诉弹窗
 */
function openFromRoute() {
  const reportId = route.query.reportId
  if (!reportId || dialog.value) return
  const target = punishments.value.find((one) => String(one.reportId) === String(reportId))
  if (target && target.appealable) openAppeal(target)
}

function onSubmitted() {
  dialog.value = false
  reloadPunish()
  reloadList()
}

function statusClass(status) {
  return {
    PENDING: 'st-pending',
    REVOKED: 'st-passed',
    UPHELD: 'st-rejected'
  }[status] || ''
}

function back() {
  if (window.history.length > 1) router.back()
  else router.replace('/profile')
}

onMounted(() => {
  loadPunish()
  loadList()
})
</script>

<style scoped lang="scss">
.appeal-page {
  min-height: 100vh;
  background: #f7f8fa;
  padding-bottom: 20px;
}

.empty-wrap {
  padding-top: 40px;
}

.item {
  margin: 10px 12px;
  padding: 12px 14px;

  .row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;

    .title {
      font-size: 14px;
      font-weight: 600;
      color: #323233;
    }

    .time {
      font-size: 11px;
      color: #969799;
    }
  }

  .content {
    margin-top: 6px;
    font-size: 13px;
    line-height: 1.6;
    color: #646566;
    word-break: break-all;
  }

  .meta {
    margin-top: 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;

    .tag {
      font-size: 11px;
      padding: 1px 6px;
      border-radius: 4px;
      background: #f2f3f5;
      color: #646566;

      &.st-pending {
        background: #fff7e6;
        color: #d48806;
      }

      &.st-passed {
        background: #e8f7ee;
        color: #0f9d58;
      }

      &.st-rejected {
        background: #feeceb;
        color: #ee0a24;
      }
    }

    .note {
      font-size: 11px;
      color: #969799;
    }
  }
}
</style>

<template>
  <div class="notice">
    <van-nav-bar title="消息中心" left-arrow @click-left="back">
      <template #right>
        <span class="read-all" @click="readAll">全部已读</span>
      </template>
    </van-nav-bar>

    <van-tabs v-model:active="tab" sticky>
      <van-tab title="通知">
        <div class="filters">
          <span
            v-for="c in categories"
            :key="c.value"
            class="chip"
            :class="{ active: category === c.value }"
            @click="changeCategory(c.value)"
          >
            {{ c.label }}
          </span>
        </div>
        <van-pull-refresh v-model="noticeRefreshing" @refresh="reloadNotice">
          <div v-if="noticeError" class="empty-wrap">
            <van-empty image="error" description="通知加载失败">
              <van-button size="small" round type="primary" @click="reloadNotice">重新加载</van-button>
            </van-empty>
          </div>
          <van-list
            v-else
            v-model:loading="noticeLoading"
            :finished="noticeFinished"
            finished-text="没有更多了"
            @load="loadNotice"
          >
            <div
              v-for="item in notices"
              :key="item.id"
              class="card item"
              :class="{ unread: !item.read }"
              @click="openNotice(item)"
            >
              <div class="row">
                <span class="title">{{ item.title }}</span>
                <span class="time">{{ datetime(item.createdTime) }}</span>
              </div>
              <div class="content">{{ item.content }}</div>
              <div class="meta">
                <span class="tag">{{ item.typeText }}</span>
                <span v-if="!item.read" class="dot">未读</span>
              </div>
            </div>
            <van-empty v-if="noticeFinished && !notices.length" description="暂无通知" />
          </van-list>
        </van-pull-refresh>
      </van-tab>

      <van-tab title="我的举报">
        <van-pull-refresh v-model="reportRefreshing" @refresh="reloadReport">
          <div v-if="reportError" class="empty-wrap">
            <van-empty image="error" description="举报记录加载失败">
              <van-button size="small" round type="primary" @click="reloadReport">重新加载</van-button>
            </van-empty>
          </div>
          <van-list
            v-else
            v-model:loading="reportLoading"
            :finished="reportFinished"
            finished-text="没有更多了"
            @load="loadReport"
          >
            <div
              v-for="item in reports"
              :key="item.id"
              class="card item"
              @click="router.push('/reports/' + item.id)"
            >
              <div class="row">
                <span class="title">{{ item.targetTypeText }}举报 · {{ item.reportType }}</span>
                <span class="time">{{ datetime(item.createdTime) }}</span>
              </div>
              <div v-if="item.workTitle" class="content">作品：{{ item.workTitle }}</div>
              <div class="content">说明：{{ item.reason }}</div>
              <div class="meta">
                <span class="tag" :class="statusClass(item.status)">{{ item.statusText }}</span>
                <span v-if="item.handleNote" class="note">处理意见：{{ item.handleNote }}</span>
              </div>
            </div>
            <van-empty v-if="reportFinished && !reports.length" description="还没有举报记录" />
          </van-list>
        </van-pull-refresh>
      </van-tab>
    </van-tabs>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showSuccessToast } from 'vant'
import { getNotificationPage, readNotification } from '@/features/notification/api'
import { getMyReportPage } from '@/features/report/api'
import { datetime } from '@/shared/format'

const route = useRoute()
const router = useRouter()
// 支持 /notifications?tab=1 直接打开「我的举报」
const tab = ref(Number(route.query.tab) === 1 ? 1 : 0)

/**
 * U6：申诉流程通知（申诉提交 / 复核结果），点击后进「我的申诉」查看进度
 */
const APPEAL_NOTICE_TYPES = ['APPEAL_SUBMITTED', 'APPEAL_APPROVED', 'APPEAL_REJECTED']

/**
 * O7：通知分类筛选条（与后端 NotificationTypeEnum.Category 一一对应）
 * 全部 = 不传 category；订单类点进去直达该订单详情
 */
const categories = [
  { value: '', label: '全部' },
  { value: 'SUBSCRIBE', label: '订阅' },
  { value: 'ORDER', label: '订单' },
  { value: 'INTERACTION', label: '互动' },
  { value: 'CONTENT', label: '内容' },
  { value: 'CREDIT', label: '信誉' },
  { value: 'REPORT', label: '举报' },
  { value: 'APPEAL', label: '申诉' }
]
const category = ref('')

function changeCategory(value) {
  if (category.value === value) return
  category.value = value
  reloadNotice()
}

/* -------------------- 通知 -------------------- */
const notices = ref([])
const noticeLoading = ref(false)
const noticeFinished = ref(false)
const noticeError = ref(false)
const noticeRefreshing = ref(false)
const noticePage = ref(1)

async function loadNotice() {
  noticeLoading.value = true
  try {
    const res = await getNotificationPage({
      pageNum: noticePage.value,
      pageSize: 10,
      category: category.value || undefined
    })
    notices.value = noticePage.value === 1 ? res.list || [] : notices.value.concat(res.list || [])
    noticeFinished.value = notices.value.length >= (res.total || 0)
    noticePage.value += 1
  } catch (e) {
    noticeError.value = !notices.value.length
    noticeFinished.value = true
  } finally {
    noticeLoading.value = false
    noticeRefreshing.value = false
  }
}

function reloadNotice() {
  noticePage.value = 1
  noticeFinished.value = false
  notices.value = []
  loadNotice()
}

async function openNotice(item) {
  if (!item.read) {
    try {
      await readNotification({ id: item.id })
      item.read = true
    } catch (e) {
      // 拦截器已提示
    }
  }
  // U6：与处置申诉相关的通知，直接进申诉页；处罚通知带上工单号，进页面自动弹出申诉表单
  if (item.type === 'VIOLATION_PENALTY' && item.refType === 'REPORT') {
    router.push({ path: '/appeals', query: { reportId: item.refId } })
    return
  }
  if (APPEAL_NOTICE_TYPES.includes(item.type)) {
    router.push('/appeals')
    return
  }
  // 原举报人收到「处置已撤销」，回到我的举报看结果
  if (item.type === 'REPORT_REVOKED') {
    router.push({ path: '/notifications', query: { tab: 1 } })
    return
  }
  // O7：订单类通知（报价/给单/验收/结算/截止提醒）直达该订单详情
  if (item.refType === 'ORDER' && item.refId && item.category === 'ORDER') {
    router.push({ path: '/orders', query: { orderId: String(item.refId) } })
    return
  }
  // OPT8：订阅命中（新需求 / 新整包）—— 需求进大厅、整包进「我的整包」的市场面，
  // 大厅带上关键词直接看到命中的条，省得用户再手动搜一次
  if (item.type === 'SUBSCRIPTION_MATCH') {
    const kw = extractKeyword(item.title)
    router.push(kw ? { path: '/hall', query: { keyword: kw } } : '/hall')
    return
  }
  // 报价类通知没有订单号，回派单大厅继续找需求
  if (item.refType === 'APPLY') {
    router.push('/hall')
  }
}

/**
 * 从通知标题里还原关键词：后端标题形如「订阅命中：新需求《都市悬疑短剧》」，
 * 取书名号里的内容当大厅搜索词，点通知就能直接看到那一条。
 */
function extractKeyword(title) {
  const matched = /《(.+?)》/.exec(String(title || ''))
  if (!matched) return ''
  // 标题过长时后端按 40 字截断并补「...」，这种尾巴不能当搜索词带进大厅
  return matched[1].replace(/\.{2,}$/, '').trim()
}

async function readAll() {
  try {
    await readNotification({ all: true })
    notices.value.forEach((n) => (n.read = true))
    showSuccessToast('已全部标记为已读')
  } catch (e) {
    // 拦截器已提示
  }
}

/* -------------------- 我的举报 -------------------- */
const reports = ref([])
const reportLoading = ref(false)
const reportFinished = ref(false)
const reportError = ref(false)
const reportRefreshing = ref(false)
const reportPage = ref(1)

async function loadReport() {
  reportLoading.value = true
  try {
    const res = await getMyReportPage({ pageNum: reportPage.value, pageSize: 10 })
    reports.value = reportPage.value === 1 ? res.list || [] : reports.value.concat(res.list || [])
    reportFinished.value = reports.value.length >= (res.total || 0)
    reportPage.value += 1
  } catch (e) {
    reportError.value = !reports.value.length
    reportFinished.value = true
  } finally {
    reportLoading.value = false
    reportRefreshing.value = false
  }
}

function reloadReport() {
  reportPage.value = 1
  reportFinished.value = false
  reports.value = []
  loadReport()
}

function statusClass(status) {
  return {
    PENDING: 'st-pending',
    PROCESSING: 'st-pending',
    APPROVED: 'st-passed',
    REJECTED: 'st-rejected'
  }[status] || ''
}

function back() {
  if (window.history.length > 1) router.back()
  else router.replace('/profile')
}
</script>

<style scoped lang="scss">
.notice {
  min-height: 100vh;
  background: #f7f8fa;
  padding-bottom: 20px;
}

.read-all {
  font-size: 13px;
  color: #5b4be8;
}

.empty-wrap {
  padding-top: 40px;
}

/* O7：分类筛选条（横向滚动，窄屏不换行） */
.filters {
  display: flex;
  gap: 8px;
  padding: 10px 12px 0;
  overflow-x: auto;
  white-space: nowrap;

  .chip {
    flex: 0 0 auto;
    padding: 5px 12px;
    font-size: 12px;
    color: #646566;
    background: #fff;
    border-radius: 14px;
    border: 1px solid #ebedf0;

    &.active {
      color: #fff;
      background: linear-gradient(135deg, #7a6bff, #5b4be8);
      border-color: transparent;
    }
  }
}

.item {
  margin: 10px 12px;
  padding: 12px 14px;

  &.unread {
    border-left: 3px solid #ee0a24;
  }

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

    .dot {
      font-size: 11px;
      color: #ee0a24;
    }

    .note {
      font-size: 11px;
      color: #969799;
    }
  }
}
</style>

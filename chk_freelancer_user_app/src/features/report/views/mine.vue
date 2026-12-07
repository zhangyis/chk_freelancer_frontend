<template>
  <div class="mine-page">
    <van-nav-bar title="我的举报" left-arrow fixed placeholder @click-left="back" />

    <van-tabs v-model:active="tab" sticky @change="reload">
      <van-tab v-for="t in TABS" :key="t.value" :title="t.label" :name="t.value" />
    </van-tabs>

    <van-pull-refresh v-model="refreshing" @refresh="reload">
      <div v-if="error" class="empty-wrap">
        <van-empty image="error" description="举报记录加载失败">
          <van-button size="small" round type="primary" @click="reload">重新加载</van-button>
        </van-empty>
      </div>

      <van-list
        v-else
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        @load="load"
      >
        <div v-for="item in list" :key="item.id" class="card item" @click="openDetail(item)">
          <div class="row">
            <span class="title">{{ item.targetTypeText }}举报 · {{ item.reportType }}</span>
            <span class="tag" :class="statusClass(item.status)">{{ item.statusText }}</span>
          </div>
          <div v-if="item.workTitle" class="content">作品：{{ item.workTitle }}</div>
          <div class="content">说明：{{ item.reason }}</div>
          <div class="meta">
            <span class="time">提交于 {{ datetime(item.createdTime) }}</span>
            <span v-if="item.handledTime" class="time">处理于 {{ datetime(item.handledTime) }}</span>
            <van-icon name="arrow" class="arrow" />
          </div>
        </div>
        <van-empty v-if="finished && !list.length" description="还没有举报记录" />
      </van-list>
    </van-pull-refresh>

    <div class="foot-tip">
      举报成立后平台会处置违规内容并通过消息中心通知你；点开每条可查看处理进度与结果。
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getMyReportPage } from '@/features/report/api'
import { datetime } from '@/shared/format'

const route = useRoute()
const router = useRouter()

/** 筛选与服务端 status 码一致：空=全部（OPT5 ⑤ 空状态不报错） */
const TABS = [
  { label: '全部', value: '' },
  { label: '待处理', value: 'PENDING' },
  { label: '已处置', value: 'APPROVED' },
  { label: '已驳回', value: 'REJECTED' }
]

const tab = ref(typeof route.query.status === 'string' ? route.query.status : '')
const list = ref([])
const pageNum = ref(1)
const loading = ref(false)
const finished = ref(false)
const error = ref(false)
const refreshing = ref(false)

async function load() {
  loading.value = true
  try {
    const res = await getMyReportPage({ pageNum: pageNum.value, pageSize: 10, status: tab.value || undefined })
    const rows = res?.list || []
    list.value = pageNum.value === 1 ? rows : list.value.concat(rows)
    finished.value = list.value.length >= Number(res?.total || 0) || rows.length === 0
    pageNum.value += 1
    error.value = false
  } catch (e) {
    error.value = !list.value.length
    finished.value = true
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

function reload() {
  pageNum.value = 1
  list.value = []
  finished.value = false
  error.value = false
  load()
}

function openDetail(item) {
  router.push(`/reports/${item.id}`)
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

onMounted(reload)
</script>

<style scoped lang="scss">
.mine-page {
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
    align-items: center;
    gap: 8px;

    .title {
      font-size: 14px;
      font-weight: 600;
      color: #323233;
      flex: 1;
      min-width: 0;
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
    gap: 10px;

    .time {
      font-size: 11px;
      color: #969799;
    }

    .arrow {
      margin-left: auto;
      color: #c8c9cc;
    }
  }

  .tag {
    font-size: 11px;
    padding: 2px 7px;
    border-radius: 4px;
    background: #f2f3f5;
    color: #646566;
    flex-shrink: 0;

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
}

.foot-tip {
  font-size: 10.5px;
  color: #969799;
  padding: 14px 16px 0;
  line-height: 1.6;
}
</style>

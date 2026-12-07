<template>
  <div class="detail-page">
    <van-nav-bar title="举报详情" left-arrow fixed placeholder @click-left="back" />

    <div v-if="loading" class="empty-wrap">
      <van-skeleton title :row="4" v-for="n in 2" :key="n" />
    </div>

    <div v-else-if="error" class="empty-wrap">
      <van-empty image="error" :description="errorText">
        <van-button v-if="errorText !== '举报记录不存在或已被删除'" size="small" round type="primary" @click="load">
          重新加载
        </van-button>
      </van-empty>
    </div>

    <template v-else>
      <!-- 状态头：状态 + 时限 -->
      <div class="hero" :class="statusClass(d.status)">
        <div class="hero-top">
          <div class="status">{{ d.statusText || '—' }}</div>
          <div class="no">工单 {{ d.id }}</div>
        </div>
        <div class="hero-desc">{{ slaText }}</div>
      </div>

      <!-- 处理结果 -->
      <van-cell-group v-if="d.handledTime" inset title="处理结果">
        <van-cell title="处置动作" :value="d.handleActionText || '仅警告，不改状态'" />
        <van-cell title="处理时间" :value="datetime(d.handledTime)" />
        <van-cell v-if="d.handleNote" title="处理说明" :label="d.handleNote" />
        <van-cell v-if="d.appealStatusText" title="申诉情况" :value="d.appealStatusText" />
      </van-cell-group>

      <!-- 时间线 -->
      <van-cell-group inset title="处理进度">
        <div class="timeline">
          <van-steps direction="vertical" :active="activeStep">
            <van-step v-for="(n, i) in d.timeline || []" :key="i">
              <div class="step-title" :class="{ dim: !n.done }">{{ n.title }}</div>
              <div class="step-desc" :class="{ dim: !n.done }">{{ n.desc }}</div>
              <div v-if="n.time" class="step-time">{{ datetime(n.time) }}</div>
            </van-step>
          </van-steps>
        </div>
      </van-cell-group>

      <!-- 举报内容 -->
      <van-cell-group inset title="举报内容">
        <van-cell title="举报对象" :value="d.targetTypeText || '—'" />
        <van-cell v-if="d.workTitle" title="关联作品" :value="d.workTitle" />
        <van-cell title="举报分类" :value="d.reportTypeText || d.reportType || '—'" />
        <van-cell title="举报说明" :label="d.reason" />
        <van-cell title="提交时间" :value="datetime(d.createdTime)" />
        <div v-if="(d.evidenceUrls || []).length" class="evidence">
          <div class="evidence-label">证据图片（{{ d.evidenceUrls.length }}）</div>
          <van-image
            v-for="(url, i) in d.evidenceUrls"
            :key="i"
            :src="url"
            width="76"
            height="76"
            radius="6"
            fit="cover"
            @click="preview(url)"
          />
        </div>
      </van-cell-group>

      <div class="foot-tip">
        处理结果同时会通过「消息中心」推送；对结果有疑问可联系平台客服。
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showImagePreview } from 'vant'
import { getReportDetail } from '@/features/report/api'
import { datetime } from '@/shared/format'

const route = useRoute()
const router = useRouter()

const d = ref({})
const loading = ref(true)
const error = ref(false)
const errorText = ref('举报记录不存在或已被删除')

/** 时间线高亮到最后一个已发生节点 */
const activeStep = computed(() => {
  const nodes = d.value.timeline || []
  const doneIndex = nodes.reduce((acc, n, i) => (n.done ? i : acc), 0)
  return doneIndex
})

/** 时限文案：待处理显示承诺时间/已超时，已结案显示处理耗时口径 */
const slaText = computed(() => {
  if (!d.value.id) return ''
  if (d.value.overdue) return `已超过承诺的 ${d.value.slaHours || 0} 小时处理时限，平台正在加急处理`
  if (d.value.handledTime) return `平台已于 ${datetime(d.value.handledTime)} 完成处理`
  if (d.value.slaDeadline) return `承诺 ${d.value.slaHours || 0} 小时内处理，预计 ${datetime(d.value.slaDeadline)} 前出结果`
  return ''
})

async function load() {
  loading.value = true
  error.value = false
  try {
    const res = await getReportDetail({ id: route.params.id })
    if (!res || !res.id) {
      errorText.value = '举报记录不存在或已被删除'
      error.value = true
      return
    }
    d.value = res
  } catch (e) {
    errorText.value = e?.message || '举报记录不存在或已被删除'
    error.value = true
  } finally {
    loading.value = false
  }
}

function preview(url) {
  showImagePreview({ images: d.value.evidenceUrls || [url], startPosition: (d.value.evidenceUrls || []).indexOf(url) })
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
  else router.replace('/reports')
}

onMounted(load)
</script>

<style scoped lang="scss">
.detail-page {
  min-height: 100vh;
  background: #f7f8fa;
  padding-bottom: 24px;
}

.empty-wrap {
  padding-top: 40px;
}

.hero {
  margin: 10px 12px 0;
  padding: 14px 16px;
  border-radius: 10px;
  background: #fff;
  border-left: 4px solid #c8c9cc;

  &.st-pending {
    border-left-color: #d48806;
  }

  &.st-passed {
    border-left-color: #0f9d58;
  }

  &.st-rejected {
    border-left-color: #ee0a24;
  }

  .hero-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;

    .status {
      font-size: 17px;
      font-weight: 700;
      color: #323233;
    }

    .no {
      font-size: 11px;
      color: #c8c9cc;
    }
  }

  .hero-desc {
    margin-top: 6px;
    font-size: 12px;
    color: #646566;
    line-height: 1.6;
  }
}

.timeline {
  padding: 8px 6px 2px;
}

.step-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #323233;

  &.dim {
    color: #c8c9cc;
    font-weight: 500;
  }
}

.step-desc {
  font-size: 12px;
  color: #646566;
  line-height: 1.6;
  margin-top: 3px;
  word-break: break-all;

  &.dim {
    color: #c8c9cc;
  }
}

.step-time {
  font-size: 11px;
  color: #969799;
  margin-top: 3px;
}

.evidence {
  padding: 8px 16px 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;

  .evidence-label {
    width: 100%;
    font-size: 12px;
    color: #969799;
    margin-bottom: 2px;
  }
}

.foot-tip {
  font-size: 10.5px;
  color: #969799;
  padding: 14px 16px 0;
  line-height: 1.6;
}
</style>

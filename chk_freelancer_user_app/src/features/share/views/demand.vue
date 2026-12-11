<template>
  <div class="sp">
    <header class="sp-head">
      <span class="sp-brand">辰漫坊 · 派单</span>
      <button v-if="d" type="button" class="sp-share" @click="shareOpen = true">
        <van-icon name="share-o" />
        <span>分享</span>
      </button>
    </header>

    <div v-if="loading" class="sp-skel">
      <div class="sk-card">
        <i class="sk-line w70"></i>
        <i class="sk-line w40"></i>
        <i class="sk-line w90"></i>
      </div>
    </div>

    <div v-else-if="error" class="sp-fail">
      <van-empty image="error" :description="errMsg">
        <van-button type="primary" size="small" round @click="goHome">打开辰漫坊看更多需求</van-button>
      </van-empty>
    </div>

    <template v-else>
      <section class="sp-hero">
        <div class="hero-top">
          <span class="hero-status">{{ d.statusDesc || demandStatusText(d.status) }}</span>
          <span class="hero-no">{{ d.demandNo }}</span>
        </div>

        <h1 class="hero-title">{{ d.title }}</h1>

        <div class="hero-tags">
          <span class="pill brand">{{ d.deliverTypeDesc || d.deliverType }}</span>
          <span v-if="d.theme" class="pill">{{ d.theme }}</span>
          <span v-if="d.style" class="pill">{{ d.style }}</span>
        </div>

        <div class="hero-budget">
          <span class="hb-label">预算</span>
          <span class="hb-num">{{ priceShort(d.budgetMin) }}</span>
          <span class="hb-dash">–</span>
          <span class="hb-num">{{ priceShort(d.budgetMax) }}</span>
        </div>

        <div class="hero-metrics">
          <div class="hm">
            <b>{{ d.materialTotal || d.shotTotal || 0 }} {{ unit }}</b>
            <span>{{ ct.label }}总数</span>
          </div>
          <div class="hm">
            <b>{{ d.deliveryDays || 0 }}</b>
            <span>交期（天）</span>
          </div>
          <div class="hm">
            <b>{{ d.applyCount || 0 }}</b>
            <span>已报价</span>
          </div>
        </div>
      </section>

      <section v-if="d.deliverTypeNote" class="sp-card note">
        <van-icon name="info-o" />
        <span>{{ d.deliverTypeNote }}</span>
      </section>

      <section v-if="d.deliverSummary" class="sp-card">
        <div class="sec-title">交付要求</div>
        <p class="sec-text">{{ d.deliverSummary }}</p>
      </section>

      <section class="sp-card">
        <div class="row">
          <span class="row-k">交付类型</span>
          <span class="row-v">{{ d.deliverTypeDesc || d.deliverType || '-' }}</span>
        </div>
        <div class="row">
          <span class="row-k">验收粒度</span>
          <span class="row-v">{{ d.acceptGranularityDesc || '-' }}</span>
        </div>
        <div class="row">
          <span class="row-k">报价截止</span>
          <span class="row-v">
            {{ datetime(d.deadline) }}
            <b v-if="remainText" class="remain" :class="{ over: remainSeconds <= 0 }">{{ remainText }}</b>
          </span>
        </div>
      </section>

      <p class="sp-foot">来自辰漫坊 · {{ datetime(d.publishTime) }} 发布</p>

      <AppCta />
      <ShareSheet v-model="shareOpen" type="demand" :id="demandId" :title="d.title" />
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getDemandShare } from '@/features/share/api'
import ShareSheet from '@/features/share/components/share-sheet.vue'
import AppCta from '@/features/share/components/app-cta.vue'
import { datetime, demandStatusText } from '@/shared/format'
import { contentTypeInfo, contentUnit } from '@/features/demand/contentType'
import { setShareMeta } from '@/shared/share'

const route = useRoute()
const router = useRouter()

const demandId = route.params.id
const loading = ref(true)
const error = ref(false)
const errMsg = ref('需求不存在或已下架')
const d = ref(null)

/** DEMA13：内容类型与量词（图片 张 / 视频 条 / 镜头 镜 / 文案 篇） */
const ct = computed(() => contentTypeInfo(d.value || {}))
const unit = computed(() => d.value?.contentUnit || contentUnit(d.value || {}))
const shareOpen = ref(false)

const remainSeconds = computed(() => (d.value?.remainSeconds == null ? null : Number(d.value.remainSeconds)))

/** 剩余时间口语化：>1 天说「剩余 X 天」，<1 天说「剩余 X 小时」，已截止直说 */
const remainText = computed(() => {
  const s = remainSeconds.value
  if (s == null) return ''
  if (s <= 0) return '已截止'
  if (s >= 86400) return `剩余 ${Math.floor(s / 86400)} 天`
  if (s >= 3600) return `剩余 ${Math.floor(s / 3600)} 小时`
  return `剩余 ${Math.max(1, Math.floor(s / 60))} 分钟`
})

function priceShort(v) {
  const text = v === null || v === undefined || v === '' ? '-' : Number(v)
  if (Number.isNaN(text)) return '-'
  return `¥${text.toLocaleString('zh-CN', { maximumFractionDigits: 0 })}`
}

function goHome() {
  router.replace('/hall')
}

async function load() {
  loading.value = true
  error.value = false
  try {
    const res = await getDemandShare(demandId)
    if (!res) {
      error.value = true
      return
    }
    d.value = res
    setShareMeta(
      `${res.title} · 辰漫坊派单`,
      `${res.deliverTypeDesc || '漫剧需求'}｜预算 ${priceShort(res.budgetMin)}-${priceShort(res.budgetMax)}｜${res.shotTotal || 0} 镜`
    )
  } catch (e) {
    error.value = true
    errMsg.value = e?.message && e.message.length < 30 ? e.message : '需求不存在或已下架'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.sp {
  min-height: 100vh;
  padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px));
  background: var(--fl-bg);
}

.sp-head {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px var(--fl-gutter);
  background: rgba(244, 244, 248, 0.92);
  backdrop-filter: saturate(180%) blur(12px);

  .sp-brand {
    font-size: 15px;
    font-weight: 700;
    letter-spacing: -0.3px;
  }

  .sp-share {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 28px;
    padding: 0 12px;
    border: 0;
    border-radius: 999px;
    background: #fff;
    color: var(--fl-brand);
    font-size: 12.5px;
    font-weight: 600;
    box-shadow: var(--fl-shadow-sm);
  }
}

.sp-hero {
  margin: 0 var(--fl-gutter) 12px;
  padding: 16px;
  border-radius: var(--fl-r-lg);
  background: linear-gradient(140deg, #fbfaff 0%, #fff 46%, #f6f2ff 100%);
  border: 0.5px solid rgba(106, 92, 255, 0.12);
  box-shadow: var(--fl-shadow-sm);

  .hero-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .hero-status {
    font-size: 10.5px;
    line-height: 1.6;
    padding: 2px 9px;
    border-radius: 999px;
    color: #0e9f5b;
    background: #e9f8f0;
    font-weight: 500;
  }

  .hero-no {
    font-size: 10px;
    color: #b9b9c7;
    font-family: Consolas, monospace;
  }

  .hero-title {
    margin: 10px 0 0;
    font-size: 19px;
    font-weight: 700;
    line-height: 1.4;
    letter-spacing: -0.4px;
    word-break: break-word;
  }

  .hero-tags {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
    margin-top: 9px;
  }

  .hero-budget {
    display: flex;
    align-items: baseline;
    gap: 4px;
    margin-top: 14px;

    .hb-label {
      font-size: 10.5px;
      color: var(--fl-ink-3);
      margin-right: 2px;
    }

    .hb-num {
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.6px;
      color: var(--fl-danger);
      font-variant-numeric: tabular-nums;
    }

    .hb-dash {
      font-size: 14px;
      color: #ffb3bb;
    }
  }

  .hero-metrics {
    display: flex;
    margin-top: 14px;
    padding-top: 11px;
    border-top: 1px solid #f0edfb;

    .hm {
      flex: 1;
      text-align: center;

      b {
        display: block;
        font-size: 17px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }

      span {
        display: block;
        margin-top: 2px;
        font-size: 10px;
        color: var(--fl-ink-3);
      }
    }
  }
}

.sp-card {
  margin: 0 var(--fl-gutter) 12px;
  padding: 14px 16px;
  border-radius: var(--fl-r-lg);
  background: #fff;
  box-shadow: var(--fl-shadow-sm);

  &.note {
    display: flex;
    gap: 6px;
    align-items: flex-start;
    background: #f4f1ff;
    font-size: 11.5px;
    line-height: 1.6;
    color: var(--fl-ink-2);

    .van-icon {
      margin-top: 2px;
      color: var(--fl-brand);
    }
  }

  .sec-title {
    font-size: 14px;
    font-weight: 600;
    padding-left: 9px;
    position: relative;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 3px;
      bottom: 3px;
      width: 3px;
      border-radius: 3px;
      background: var(--fl-grad-cta);
    }
  }

  .sec-text {
    margin: 10px 0 0;
    font-size: 12.5px;
    line-height: 1.7;
    color: var(--fl-ink-2);
    word-break: break-word;
  }

  .row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 0;

    & + .row {
      border-top: 0.5px solid var(--fl-line);
    }

    .row-k {
      flex-shrink: 0;
      font-size: 12px;
      color: var(--fl-ink-3);
    }

    .row-v {
      flex: 1;
      min-width: 0;
      text-align: right;
      font-size: 12.5px;
      color: var(--fl-ink);
      word-break: break-word;
    }

    .remain {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 7px;
      border-radius: 999px;
      background: #fff1e8;
      color: var(--fl-warn);
      font-size: 10.5px;
      font-weight: 500;

      &.over {
        background: #f2f2f7;
        color: var(--fl-ink-3);
      }
    }
  }
}

.sp-foot {
  margin: 6px 0 0;
  font-size: 10.5px;
  color: #b9b9c7;
  text-align: center;
}

.sp-fail {
  padding-top: 40px;
}

.sp-skel {
  padding: 0 var(--fl-gutter);

  .sk-card {
    padding: 16px;
    border-radius: var(--fl-r-lg);
    background: #fff;
  }

  .sk-line {
    display: block;
    height: 12px;
    margin-bottom: 10px;
    border-radius: 6px;
    background: #f1f1f6;

    &.w70 { width: 70%; }
    &.w40 { width: 40%; }
    &.w90 { width: 90%; }
  }
}
</style>

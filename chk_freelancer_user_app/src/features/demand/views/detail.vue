<template>
  <div class="detail-page">
    <van-nav-bar title="需求详情" left-arrow @click-left="$emit('back')">
      <template #right>
        <!-- O15：需求也能分享到微信，落地页免登录可看 -->
        <span v-if="d" class="share-btn" @click="shareOpen = true">
          <van-icon name="share-o" />
        </span>
      </template>
    </van-nav-bar>

    <div v-if="loading" class="sk-wrap">
      <div class="sk-hero"></div>
      <div class="sk-card">
        <i class="sk-line w60"></i>
        <i class="sk-line w90"></i>
        <i class="sk-block"></i>
      </div>
    </div>

    <div v-else-if="error" class="empty-wrap">
      <van-empty image="error" description="详情加载失败">
        <van-button type="primary" size="small" round @click="load">重新加载</van-button>
      </van-empty>
    </div>

    <div v-else-if="!d" class="empty-wrap">
      <van-empty description="需求不存在或已下架" />
    </div>

    <div v-else class="detail-body">
      <!-- 头部摘要：一眼看清预算、数量与交期 -->
      <section class="hero-card">
        <div class="hero-top">
          <span class="hero-status">{{ demandStatusText(d.status) }}</span>
          <span class="hero-no">{{ d.demandNo }}</span>
        </div>

        <h1 class="hero-title">{{ d.title }}</h1>

        <div class="hero-tags">
          <span class="pill ct">{{ ct.label }}</span>
          <span class="pill brand">{{ deliverTypeText(d) }}</span>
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
            <b>{{ d.materialTotal || d.shotTotal }} {{ unit }}</b>
            <span>{{ ct.label }}总数</span>
          </div>
          <div class="hm">
            <b>{{ d.deliveryDays }}</b>
            <span>交期（天）</span>
          </div>
          <div class="hm">
            <b>{{ granularityText(d) }}</b>
            <span>验收粒度</span>
          </div>
        </div>

        <!-- 交付类型说明（O6）：Boss 反馈只看「画面 / 合成」分不清这单到底要交什么 -->
        <div v-if="d.deliverTypeNote" class="hero-note">
          <van-icon name="info-o" />
          <span>{{ d.deliverTypeNote }}</span>
        </div>
      </section>

      <!-- CR5/CR6：雇主信用（公开接口按需求拉取：等级/分数/合作单数/准时率/评价均分/认证标识） -->
      <EmployerCreditCard
        v-if="showEmployer"
        :demand-id="demandId"
        :verified="Number(enterpriseVerified) === 1"
        :ent-type="enterpriseType || ''"
        :hint="creditHint"
      />

      <section class="card">
        <div class="sec-head">
          <span class="sec-title">{{ ct.label }}分级配比</span>
          <span class="sec-extra">A / B / C 三级</span>
        </div>

        <div class="shot-bars">
          <div class="sb">
            <div class="sb-top"><span>A 级</span><b>{{ d.shotA }} {{ unit }}</b></div>
            <div class="sb-bar"><i class="a" :style="{ width: shotPct(d.shotA) + '%' }"></i></div>
          </div>
          <div class="sb">
            <div class="sb-top"><span>B 级</span><b>{{ d.shotB }} {{ unit }}</b></div>
            <div class="sb-bar"><i class="b" :style="{ width: shotPct(d.shotB) + '%' }"></i></div>
          </div>
          <div class="sb">
            <div class="sb-top"><span>C 级</span><b>{{ d.shotC }} {{ unit }}</b></div>
            <div class="sb-bar"><i class="c" :style="{ width: shotPct(d.shotC) + '%' }"></i></div>
          </div>
        </div>
      </section>

      <section v-if="d.background" class="card">
        <div class="sec-head">
          <span class="sec-title">需求背景</span>
        </div>
        <div class="d-text">{{ d.background }}</div>
      </section>

      <section class="card">
        <div class="sec-head">
          <span class="sec-title">制作要求</span>
        </div>

        <div class="spec-list">
          <div v-if="d.referenceDrama" class="spec-row">
            <span class="sr-k">参考剧目</span><span class="sr-v">{{ d.referenceDrama }}</span>
          </div>
          <div v-if="d.targetPlatform" class="spec-row">
            <span class="sr-k">投放平台</span><span class="sr-v">{{ d.targetPlatform }}</span>
          </div>
          <div v-if="d.aspectRatio" class="spec-row">
            <span class="sr-k">画面比例</span><span class="sr-v">{{ d.aspectRatio }}</span>
          </div>
          <div v-if="d.resolution" class="spec-row">
            <span class="sr-k">分辨率</span><span class="sr-v">{{ d.resolution }}</span>
          </div>
          <div v-if="d.outsourceMode !== 'MATERIAL' && d.episodeCount" class="spec-row">
            <span class="sr-k">集数</span><span class="sr-v">{{ d.episodeCount }}</span>
          </div>
          <div v-if="d.outsourceMode !== 'MATERIAL' && d.episodeDuration" class="spec-row">
            <span class="sr-k">单集时长</span><span class="sr-v">{{ d.episodeDuration }}</span>
          </div>
          <div class="spec-row">
            <span class="sr-k">署名要求</span>
            <span class="sr-v">{{ d.signatureRequired ? '需要署名' : '无' }}</span>
          </div>
          <div class="spec-row">
            <span class="sr-k">保密要求</span>
            <span class="sr-v">{{ d.confidential ? '需保密' : '无' }}</span>
          </div>
          <div class="spec-row">
            <span class="sr-k">IP 授权</span>
            <span class="sr-v" :class="{ ok: d.ipAuthorized }">{{ d.ipAuthorized ? '已授权' : '无' }}</span>
          </div>
          <div v-if="d.filingStatus" class="spec-row">
            <span class="sr-k">备案状态</span><span class="sr-v">{{ d.filingStatus }}</span>
          </div>
        </div>

        <div v-if="d.forbiddenElements" class="forbid">
          <van-icon name="warning-o" />
          <span>禁忌元素：{{ d.forbiddenElements }}</span>
        </div>
      </section>

      <section v-if="shotPlans.length" class="card">
        <div class="sec-head">
          <span class="sec-title">{{ ct.label }}参考价</span>
          <span class="sec-extra">仅参考</span>
        </div>

        <div v-for="(p, i) in shotPlans" :key="i" class="plan-row">
          <span class="plv">{{ p.shotLevel }} 级 · {{ p.quantity }} {{ unit }}</span>
          <span class="plp">{{ priceShort(p.refPrice) }}/{{ unit }}</span>
          <span class="pla">{{ priceShort(p.amount) }}</span>
        </div>
      </section>

      <section v-if="baselines.length" class="card">
        <div class="sec-head">
          <span class="sec-title">一致性基准</span>
          <span class="sec-extra">对齐画风</span>
        </div>

        <div v-for="(b, i) in baselines" :key="i" class="base-row">
          <span class="base-ico"><van-icon name="description" /></span>
          <div class="base-info">
            <div class="bn">{{ b.name || b.fileType }}</div>
            <div v-if="b.remark" class="br">{{ b.remark }}</div>
          </div>
          <a v-if="b.fileUrl" :href="b.fileUrl" target="_blank" class="bl">查看</a>
        </div>
      </section>
    </div>

    <div v-if="d && d.status === 'RECRUITING'" class="apply-bar">
      <div class="ab-info">
        <span class="ab-k">预算</span>
        <span class="ab-v">{{ priceShort(d.budgetMin) }} – {{ priceShort(d.budgetMax) }}</span>
      </div>
      <!-- DEMA14：已提交过有效报价 → 按钮锁定，点击只提示，不再打开报价表单 -->
      <van-button v-if="myApply" class="ab-btn ab-done" round @click="remindApplied">{{ appliedText }}</van-button>
      <van-button v-else class="ab-btn" type="primary" round @click="$emit('go-apply', d.id)">立即报价</van-button>
    </div>
    <div v-else-if="d" class="apply-bar">
      <van-button class="ab-btn" type="primary" block round disabled>当前状态不可报价</van-button>
    </div>

    <!-- O15：分享弹层（复制链接 + 二维码） -->
    <ShareSheet v-model="shareOpen" type="demand" :id="d && d.id" :title="d && d.title" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { showToast } from 'vant'
import { getDemandDetail } from '@/features/demand/api'
import ShareSheet from '@/features/share/components/share-sheet.vue'
import EmployerCreditCard from '@/features/review/components/employer-credit-card.vue'
import { contentTypeInfo, contentUnit } from '@/features/demand/contentType'
import {
  money, demandStatusText, deliverTypeText, granularityText
} from '@/shared/format'

const props = defineProps({
  demandId: { type: [Number, String], required: true },
  /** 大厅列表带下来的需求方认证标识：1 已认证 0 未认证（详情接口不返回企业信息） */
  enterpriseVerified: { type: [Number, String], default: null },
  enterpriseType: { type: String, default: '' }
})
defineEmits(['back', 'go-apply'])

/** 有认证标识才展示卡片，避免空白卡 */
const showEmployer = computed(() => props.enterpriseVerified !== null && props.enterpriseVerified !== undefined)

const creditHint = computed(() =>
  Number(props.enterpriseVerified) === 1
    ? '信用数据来自平台动态信用（认证 + 交易 + 口碑），接单前请核对合作订单与结算记录。'
    : '需求方尚未通过企业主体认证，合作时请保留完整沟通记录。'
)

const loading = ref(false)
const error = ref(false)
const d = ref(null)
const shareOpen = ref(false)

const shotPlans = computed(() => d.value?.shotPlans || [])
const baselines = computed(() => d.value?.baselines || [])

/**
 * DEMA14：我对这条需求仍然有效的报价（后端只在下发「有效」时返回，失效自动为 null）
 * 有效 = 待审核 / 已通过 / 已中选且订单未终结；失效（驳回·撤回·过期·订单终止）时按钮回到「立即报价」。
 */
const myApply = computed(() => d.value?.myApply || null)

/** 已报价按钮文案：进行中 / 已中选 / 已通过 / 待审核 */
const appliedText = computed(() => {
  const m = myApply.value
  if (!m) return '立即报价'
  return `已报价 · ${m.orderActive ? '进行中' : (m.statusDesc || '待审核')}`
})

/** 已报价时的点击反馈：只提示，绝不打开报价表单 */
function remindApplied() {
  showToast('您已提交过该需求的报价，请勿重复提交')
}

/** 金额展示去掉“.00” */
function priceShort(v) {
  return money(v).replace(/\.00$/, '')
}

/** DEMA13：内容类型（图片/视频/镜头/文案）—— 后端下发优先，缺字段按同一规则兜底 */
const ct = computed(() => contentTypeInfo(d.value || {}))
const unit = computed(() => d.value?.contentUnit || contentUnit(d.value || {}))

/** 单级数量占总数比例（视觉条，满值为最大一级） */
function shotPct(n) {
  const total = Number(d.value?.shotTotal) || 0
  if (!total) return 0
  return Math.min(100, Math.round((Number(n) / total) * 100))
}

async function load() {
  loading.value = true
  error.value = false
  try {
    d.value = await getDemandDetail(props.demandId)
  } catch (err) {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.detail-page {
  min-height: 100vh;
  /* 底部报价条 + Tabbar 双预留，避免互相遮挡 */
  padding-bottom: calc(150px + env(safe-area-inset-bottom, 0px));
  background: var(--fl-bg);
}

.detail-body {
  padding: 12px 0 4px;
}

/* O15：右上角分享按钮 */
.share-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #f4f4f8;
  color: var(--fl-ink-2);
  font-size: 15px;
}

/* ---------------------------------------------------------------- 头部摘要 */
.hero-card {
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
    font-size: 20px;
    font-weight: 700;
    line-height: 1.36;
    letter-spacing: -0.4px;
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
    padding: 11px 0;
    border-top: 1px solid #f0edfb;

    .hm {
      flex: 1;
      text-align: center;
      position: relative;

      & + .hm::before {
        content: '';
        position: absolute;
        left: 0;
        top: 50%;
        transform: translateY(-50%);
        width: 0.5px;
        height: 24px;
        background: #eae6f8;
      }

      b {
        display: block;
        font-size: 17px;
        font-weight: 700;
        color: var(--fl-ink);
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

  .hero-note {
    display: flex;
    gap: 4px;
    align-items: flex-start;
    margin-top: 12px;
    padding: 8px 10px;
    border-radius: 10px;
    background: #f4f1ff;
    font-size: 11px;
    color: var(--fl-ink-2);
    line-height: 1.55;

    .van-icon {
      margin-top: 1px;
      color: var(--fl-brand);
    }
  }
}

/* ---------------------------------------------------------------- 区块 */
.sec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 12px;

  .sec-title {
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.2px;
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

  .sec-extra {
    font-size: 10.5px;
    color: var(--fl-ink-3);
  }
}

.shot-bars {
  display: flex;
  flex-direction: column;
  gap: 11px;

  .sb-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    font-size: 11.5px;
    color: var(--fl-ink-2);

    b {
      font-size: 12.5px;
      color: var(--fl-ink);
      font-variant-numeric: tabular-nums;
    }
  }

  .sb-bar {
    height: 7px;
    margin-top: 6px;
    border-radius: 999px;
    background: #f2f2f8;
    overflow: hidden;

    i {
      display: block;
      height: 100%;
      border-radius: 999px;

      &.a {
        background: linear-gradient(90deg, #6a5cff, #9d7bff);
      }

      &.b {
        background: linear-gradient(90deg, #a48bff, #c9a6ff);
      }

      &.c {
        background: linear-gradient(90deg, #d8c9ff, #eddcff);
      }
    }
  }
}

.d-text {
  font-size: 13px;
  color: var(--fl-ink-2);
  line-height: 1.8;
  white-space: pre-wrap;
}

/* 规格清单：两列对齐的轻量行，替代嵌套 cell-group */
.spec-list {
  .spec-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    padding: 9px 0;
    font-size: 12.5px;
    border-bottom: 1px solid #f7f7fc;

    &:last-child {
      border-bottom: 0;
    }

    .sr-k {
      color: var(--fl-ink-3);
      flex-shrink: 0;
    }

    .sr-v {
      color: var(--fl-ink);
      text-align: right;
      word-break: break-word;

      &.ok {
        color: #0e9f5b;
      }
    }
  }
}

.forbid {
  display: flex;
  gap: 5px;
  align-items: flex-start;
  margin-top: 12px;
  padding: 9px 11px;
  border-radius: 10px;
  background: #fff5f6;
  font-size: 11.5px;
  color: var(--fl-danger);
  line-height: 1.6;
}

.plan-row {
  display: flex;
  align-items: center;
  padding: 10px 0;
  font-size: 12.5px;
  border-bottom: 1px solid #f7f7fc;

  &:last-child {
    border-bottom: none;
  }

  .plv {
    flex: 1;
    color: var(--fl-ink);
  }

  .plp {
    color: var(--fl-ink-3);
    margin-right: 14px;
    font-size: 11.5px;
  }

  .pla {
    color: var(--fl-danger);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
}

.base-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid #f7f7fc;

  &:last-child {
    border-bottom: none;
  }

  .base-ico {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 10px;
    background: var(--fl-soft);
    color: var(--fl-brand);
    font-size: 16px;
  }

  .base-info {
    flex: 1;
    min-width: 0;

    .bn {
      font-size: 13px;
      color: var(--fl-ink);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .br {
      font-size: 10.5px;
      color: var(--fl-ink-3);
      margin-top: 2px;
    }
  }

  .bl {
    flex-shrink: 0;
    font-size: 11.5px;
    color: var(--fl-brand);
    text-decoration: none;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--fl-soft);
  }
}

/* 底部报价条：停在 Tabbar 上方，不再盖住底部导航 */
.apply-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(58px + env(safe-area-inset-bottom, 0px));
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px var(--fl-gutter);
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: saturate(180%) blur(14px);
  border-top: 0.5px solid rgba(24, 24, 39, 0.06);
  box-shadow: 0 -8px 24px rgba(40, 30, 90, 0.06);

  .ab-info {
    flex: 1;
    min-width: 0;
    line-height: 1.3;

    .ab-k {
      display: block;
      font-size: 9.5px;
      color: var(--fl-ink-3);
    }

    .ab-v {
      display: block;
      margin-top: 2px;
      font-size: 13.5px;
      font-weight: 600;
      color: var(--fl-ink);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  .ab-btn {
    flex-shrink: 0;
    width: 132px;
    height: 42px;
    font-size: 14px;
    font-weight: 600;
  }

  .ab-btn.van-button--block {
    width: 100%;
  }

  /* DEMA14：已报价态用灰底锁定样式，与「可报价」的紫色主按钮区分 */
  .ab-btn.ab-done {
    color: #969799;
    background: #f2f3f5;
    border-color: #ebedf0;
    font-weight: 500;
  }
}

/* ---------------------------------------------------------------- 骨架屏 */
.sk-wrap {
  padding-top: 12px;
}

.sk-hero {
  margin: 0 var(--fl-gutter) 12px;
  height: 190px;
  border-radius: var(--fl-r-lg);
  background: linear-gradient(120deg, #eeebfa 20%, #f9f8ff 40%, #eeebfa 60%);
  background-size: 300% 100%;
  animation: sk-shine 1.4s ease infinite;
}

.sk-card {
  margin: 0 var(--fl-gutter);
  padding: 16px;
  border-radius: var(--fl-r);
  background: #fff;

  .sk-line {
    display: block;
    height: 12px;
    border-radius: 6px;
    background: #f1f1f6;

    & + .sk-line {
      margin-top: 11px;
    }

    &.w60 {
      width: 60%;
    }

    &.w90 {
      width: 90%;
    }
  }

  .sk-block {
    display: block;
    height: 64px;
    margin-top: 12px;
    border-radius: 12px;
    background: #f6f6fa;
  }
}

@keyframes sk-shine {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}
</style>

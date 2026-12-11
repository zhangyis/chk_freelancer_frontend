<template>
  <section class="emp-card" :class="{ compact, low: isLowLevel(cLevel) }">
    <div class="ec-head">
      <div v-if="hasCredit" class="ec-badge" :style="{ color: st.color, background: st.bg, borderColor: st.border }">
        <b>{{ cLevel || '—' }}</b>
        <span>信用等级</span>
      </div>
      <div v-else class="ec-shield" :class="{ on: cVerified }">
        <van-icon :name="cVerified ? 'shield-o' : 'info-o'" />
      </div>
      <div class="ec-title">
        <div class="ec-name">
          {{ cName || (hasCredit ? '需求方企业' : '需求方主体') }}
          <span v-if="cVerified" class="ec-verified"><van-icon name="passed" />已认证</span>
        </div>
        <div class="ec-sub">{{ hasCredit ? `${st.text} · 平台动态信用（认证 + 交易 + 口碑）` : '雇主信用信息' }}</div>
      </div>
      <div v-if="hasCredit && cScore != null" class="ec-score">
        <b>{{ cScore }}</b>
        <span>信用分</span>
      </div>
    </div>

    <div v-if="hasMetrics" class="ec-metrics">
      <div v-if="cGrowth != null" class="em">
        <b>{{ cGrowth }}</b>
        <span>成长值</span>
      </div>
      <div v-if="cOrderCount != null" class="em">
        <b>{{ cOrderCount }}</b>
        <span>合作订单</span>
      </div>
      <div v-if="cOntimeRate != null" class="em">
        <b>{{ ontimeText }}</b>
        <span>结算准时率</span>
      </div>
      <div v-if="cReviewAvg != null" class="em">
        <b>{{ reviewAvgText }}</b>
        <span>评价均分{{ reviewCountText }}</span>
      </div>
    </div>

    <div v-if="showCertRow" class="ec-certs">
      <span class="cert" :class="{ on: cVerified }">
        <van-icon :name="cVerified ? 'passed' : 'info-o'" />{{ cVerified ? '企业已认证' : '企业未认证' }}
      </span>
      <span v-if="cAuthComplete" class="cert on"><van-icon name="passed" />资质齐全</span>
      <span v-else-if="certPendingText" class="cert">{{ certPendingText }}</span>
      <span v-if="cPublicAccount" class="cert on"><van-icon name="passed" />对公已认证</span>
      <span v-if="cEntTypeText" class="cert">{{ cEntTypeText }}</span>
    </div>

    <div v-if="isLowLevel(cLevel)" class="ec-warn">
      <van-icon name="warning-o" />
      <span>{{ lowTip }}</span>
    </div>

    <div v-if="hint" class="ec-hint">{{ hint }}</div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { levelStyle, isLowLevel, LOW_LEVEL_TIP, getEnterpriseCredit, getDemandEnterpriseCredit } from '../api'

/**
 * 雇主信用卡片（CR5 / CR6）
 * <p>
 * 两种取数方式：
 * 1) 父组件直接传字段（订单场景的等级/分数来自 /review/panel/{orderId}）；
 * 2) 传 enterpriseId 或 demandId 时，卡片自己拉公开信用接口补齐
 *    合作订单数 / 结算准时率 / 评价均分 / 认证标识（CR6 新增），
 *    父组件传值优先，接口缺失的字段不渲染（不编造 0 或占位符）。
 */
const props = defineProps({
  enterpriseName: { type: String, default: '' },
  level: { type: String, default: '' },
  score: { type: [Number, String], default: null },
  growth: { type: [Number, String], default: null },
  orderCount: { type: [Number, String], default: null },
  ontimeRate: { type: [Number, String], default: null },
  reviewAvg: { type: [Number, String], default: null },
  verified: { type: [Boolean, Number], default: false },
  publicAccount: { type: Boolean, default: false },
  entType: { type: String, default: '' },
  hint: { type: String, default: '' },
  compact: { type: Boolean, default: false },
  /** 企业 ID：给了就自取公开信用（订单 / 评价场景） */
  enterpriseId: { type: [Number, String], default: null },
  /** 需求 ID：给了就自取需求方公开信用（需求详情场景，不暴露企业 ID） */
  demandId: { type: [Number, String], default: null }
})

/** 公开接口返回（可能为 null：需求方还没建企业主体） */
const remote = ref(null)

async function loadCredit() {
  if (!props.enterpriseId && !props.demandId) {
    remote.value = null
    return
  }
  try {
    remote.value = props.enterpriseId
      ? await getEnterpriseCredit(props.enterpriseId)
      : await getDemandEnterpriseCredit(props.demandId)
  } catch (e) {
    // 公开信用不可用不影响页面主流程（订单仍可确认、需求仍可报价）
    remote.value = null
  }
}

watch(() => [props.enterpriseId, props.demandId], loadCredit, { immediate: true })

/** 父组件传值优先，其次接口值 */
const pick = (local, key) => (local !== null && local !== undefined && local !== '' ? local : remote.value?.[key] ?? null)

const cName = computed(() => props.enterpriseName || remote.value?.entName || '')
const cLevel = computed(() => pick(props.level, 'level') || '')
const cScore = computed(() => pick(props.score, 'creditScore'))
const cGrowth = computed(() => pick(props.growth, 'growthValue'))
const cOrderCount = computed(() => pick(props.orderCount, 'orderCount'))
const cOntimeRate = computed(() => pick(props.ontimeRate, 'ontimeRate'))
const cReviewAvg = computed(() => pick(props.reviewAvg, 'reviewAvg'))
const reviewCount = computed(() => remote.value?.reviewCount ?? null)
const cEntType = computed(() => props.entType || remote.value?.entType || '')

/** verified：父组件显式传了就用父组件，否则看接口的「主体审核通过」 */
const cVerified = computed(() => {
  if (props.verified !== false && props.verified !== null && props.verified !== undefined) {
    return !!Number(props.verified)
  }
  return !!remote.value?.verified
})

/** 认证齐全（信用代码 + 法人 + 对公三项都填） */
const cAuthComplete = computed(() => !!remote.value?.authComplete)
const cPublicAccount = computed(() => props.publicAccount || !!remote.value?.certBankAccount)

const st = computed(() => levelStyle(cLevel.value))
const lowTip = computed(() => LOW_LEVEL_TIP[cLevel.value] || '')

/** 有等级或分数才渲染信用徽章；否则退化为「认证」卡片 */
const hasCredit = computed(() => !!cLevel.value || cScore.value != null)

const hasMetrics = computed(
  () => cGrowth.value != null || cOrderCount.value != null || cOntimeRate.value != null || cReviewAvg.value != null
)

const cEntTypeText = computed(() => {
  if (cEntType.value === 'COMPANY') return '企业主体'
  if (cEntType.value === 'PERSONAL') return '个人主体'
  return ''
})

/** 资质未齐全时提示还缺哪几项（只说缺什么，不展示证件号） */
const certPendingText = computed(() => {
  const r = remote.value
  if (!r) return ''
  const miss = []
  if (r.certCreditCode === false) miss.push('信用代码')
  if (r.certLegalPerson === false) miss.push('法人')
  if (r.certBankAccount === false) miss.push('对公账户')
  return miss.length ? `待补全：${miss.join(' / ')}` : ''
})

const reviewCountText = computed(() => (reviewCount.value ? ` (${reviewCount.value} 条)` : ''))

const showCertRow = computed(() => cVerified.value !== false || cPublicAccount.value || !!cEntTypeText.value || cAuthComplete.value)

const ontimeText = computed(() => {
  const v = Number(cOntimeRate.value)
  if (Number.isNaN(v)) return cOntimeRate.value
  // 后端口径是 0-1 小数（两位），>1 视为已是百分数，兼容历史数据
  return `${v <= 1 ? Math.round(v * 100) : Math.round(v)}%`
})

const reviewAvgText = computed(() => {
  const v = Number(cReviewAvg.value)
  return Number.isNaN(v) ? cReviewAvg.value : v.toFixed(1)
})
</script>

<style scoped lang="scss">
.emp-card {
  margin: 0 var(--fl-gutter) 12px;
  padding: 14px;
  border-radius: var(--fl-r-lg);
  background: #fff;
  border: 0.5px solid rgba(24, 24, 39, 0.06);
  box-shadow: var(--fl-shadow-sm);

  &.low {
    border-color: rgba(255, 77, 94, 0.28);
  }

  &.compact {
    margin: 0 0 10px;
  }
}

.ec-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ec-badge {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  border: 0.5px solid;

  b {
    font-size: 19px;
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.4px;
  }

  span {
    margin-top: 3px;
    font-size: 9px;
    opacity: 0.8;
  }
}

.ec-shield {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: #f7f8fa;
  color: var(--fl-ink-3);
  font-size: 24px;

  &.on {
    background: #e9f8f0;
    color: #0e9f5b;
  }
}

.ec-title {
  flex: 1;
  min-width: 0;

  .ec-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--fl-ink);
    display: flex;
    align-items: center;
    gap: 6px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ec-verified {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    flex-shrink: 0;
    font-size: 10px;
    font-weight: 500;
    color: #0e9f5b;
    background: #e9f8f0;
    border-radius: 999px;
    padding: 1px 7px;
  }

  .ec-sub {
    margin-top: 4px;
    font-size: 10.5px;
    color: var(--fl-ink-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.ec-score {
  flex-shrink: 0;
  text-align: right;

  b {
    display: block;
    font-size: 20px;
    font-weight: 700;
    color: var(--fl-ink);
    font-variant-numeric: tabular-nums;
    line-height: 1;
  }

  span {
    display: block;
    margin-top: 3px;
    font-size: 9.5px;
    color: var(--fl-ink-3);
  }
}

.ec-metrics {
  display: flex;
  margin-top: 12px;
  padding-top: 11px;
  border-top: 1px solid #f4f4f9;

  .em {
    flex: 1;
    text-align: center;
    position: relative;

    & + .em::before {
      content: '';
      position: absolute;
      left: 0;
      top: 50%;
      transform: translateY(-50%);
      width: 0.5px;
      height: 22px;
      background: #eeedf6;
    }

    b {
      display: block;
      font-size: 15px;
      font-weight: 700;
      color: var(--fl-ink);
      font-variant-numeric: tabular-nums;
    }

    span {
      display: block;
      margin-top: 2px;
      font-size: 9.5px;
      color: var(--fl-ink-3);
    }
  }
}

.ec-certs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 11px;

  .cert {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 10.5px;
    color: var(--fl-ink-3);
    background: #f7f8fa;
    border-radius: 999px;
    padding: 2px 8px;

    &.on {
      color: #0e9f5b;
      background: #e9f8f0;
    }
  }
}

.ec-warn {
  display: flex;
  gap: 5px;
  align-items: flex-start;
  margin-top: 11px;
  padding: 8px 10px;
  border-radius: 10px;
  background: #fff5f6;
  font-size: 11px;
  color: var(--fl-danger);
  line-height: 1.6;
}

.ec-hint {
  margin-top: 10px;
  font-size: 10.5px;
  color: var(--fl-ink-3);
  line-height: 1.6;
}
</style>

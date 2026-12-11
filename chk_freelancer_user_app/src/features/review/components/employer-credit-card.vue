<template>
  <section class="emp-card" :class="{ compact, low: isLowLevel(level) }">
    <div class="ec-head">
      <div v-if="hasCredit" class="ec-badge" :style="{ color: st.color, background: st.bg, borderColor: st.border }">
        <b>{{ level || '—' }}</b>
        <span>信用等级</span>
      </div>
      <div v-else class="ec-shield" :class="{ on: verified }">
        <van-icon :name="verified ? 'shield-o' : 'info-o'" />
      </div>
      <div class="ec-title">
        <div class="ec-name">
          {{ enterpriseName || (hasCredit ? '需求方企业' : '需求方主体') }}
          <span v-if="verified" class="ec-verified"><van-icon name="passed" />已认证</span>
        </div>
        <div class="ec-sub">{{ hasCredit ? `${st.text} · 平台动态信用（认证 + 交易 + 口碑）` : '雇主信用信息' }}</div>
      </div>
      <div v-if="hasCredit && score != null" class="ec-score">
        <b>{{ score }}</b>
        <span>信用分</span>
      </div>
    </div>

    <div v-if="hasMetrics" class="ec-metrics">
      <div v-if="growth != null" class="em">
        <b>{{ growth }}</b>
        <span>成长值</span>
      </div>
      <div v-if="orderCount != null" class="em">
        <b>{{ orderCount }}</b>
        <span>合作订单</span>
      </div>
      <div v-if="ontimeRate != null" class="em">
        <b>{{ ontimeText }}</b>
        <span>结算准时率</span>
      </div>
      <div v-if="reviewAvg != null" class="em">
        <b>{{ reviewAvgText }}</b>
        <span>评价均分</span>
      </div>
    </div>

    <div v-if="showCertRow" class="ec-certs">
      <span class="cert" :class="{ on: verified }">
        <van-icon :name="verified ? 'passed' : 'info-o'" />{{ verified ? '企业已认证' : '企业未认证' }}
      </span>
      <span v-if="publicAccount" class="cert on"><van-icon name="passed" />对公已认证</span>
      <span v-if="entTypeText" class="cert">{{ entTypeText }}</span>
    </div>

    <div v-if="isLowLevel(level)" class="ec-warn">
      <van-icon name="warning-o" />
      <span>{{ lowTip }}</span>
    </div>

    <div v-if="hint" class="ec-hint">{{ hint }}</div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { levelStyle, isLowLevel, LOW_LEVEL_TIP } from '../api'

/**
 * 雇主信用卡片（CR5）
 * <p>
 * 数据全部由父组件传入：字段缺失时不渲染对应格子（不编造数据）。
 * 订单场景数据来自 GET /api/user/review/panel/{orderId}；
 * 需求详情场景目前只有「企业已认证」标识可用。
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
  compact: { type: Boolean, default: false }
})

const st = computed(() => levelStyle(props.level))
const lowTip = computed(() => LOW_LEVEL_TIP[props.level] || '')

/** 有等级或分数才渲染信用徽章；否则退化为「认证」卡片（需求详情场景） */
const hasCredit = computed(() => !!props.level || props.score != null)

const hasMetrics = computed(
  () => props.growth != null || props.orderCount != null || props.ontimeRate != null || props.reviewAvg != null
)

const entTypeText = computed(() => {
  if (props.entType === 'COMPANY') return '企业主体'
  if (props.entType === 'PERSONAL') return '个人主体'
  return ''
})

const showCertRow = computed(() => props.verified !== false || props.publicAccount || !!entTypeText.value)

const ontimeText = computed(() => {
  const v = Number(props.ontimeRate)
  if (Number.isNaN(v)) return props.ontimeRate
  // 后端口径可能是 0-1 小数或 0-100 百分数，>1 视为已是百分数
  return `${v <= 1 ? Math.round(v * 100) : Math.round(v)}%`
})

const reviewAvgText = computed(() => {
  const v = Number(props.reviewAvg)
  return Number.isNaN(v) ? props.reviewAvg : v.toFixed(1)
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

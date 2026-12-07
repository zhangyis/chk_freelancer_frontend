<template>
  <div class="trend">
    <div class="trend-head">
      <span class="trend-peak">峰值 {{ fmt(peak) }}</span>
      <span class="trend-total">合计 {{ fmt(total) }}</span>
    </div>

    <svg class="trend-svg" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="ariaLabel">
      <defs>
        <linearGradient :id="gradId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="color" stop-opacity="0.26" />
          <stop offset="100%" :stop-color="color" stop-opacity="0" />
        </linearGradient>
      </defs>

      <!-- 基线：无数据时也能看出「这一段是 0」 -->
      <line :x1="PAD_L" :y1="baseline" :x2="W - PAD_R" :y2="baseline" class="trend-base" />

      <path :d="areaPath" :fill="`url(#${gradId})`" />
      <polyline
        :points="linePoints"
        fill="none"
        :stroke="color"
        stroke-width="2"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
      <circle v-if="peakIndex >= 0 && peak > 0" :cx="peakX" :cy="peakY" r="3" :fill="color" class="trend-dot" />
    </svg>

    <div class="trend-axis">
      <span>{{ labels[0] || '' }}</span>
      <span v-if="labels.length > 2" class="trend-mid">{{ labels[Math.floor(labels.length / 2)] }}</span>
      <span>{{ labels[labels.length - 1] || '' }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

/**
 * 轻量折线图（OPT7）
 * <p>
 * C 端没有引入 ECharts（体积换不来一个折线），这里用一段 SVG 画：
 * 区域填充 + 折线 + 峰值点，零依赖、按比例自适应宽度。
 * 只做「看趋势」这一件事，数值明细在下方列表/指标卡里给，图表不负责精确读数。
 */
const props = defineProps({
  /** [{ date, value }]，按日期升序 */
  data: { type: Array, default: () => [] },
  /** 线色（与卡片主题一致） */
  color: { type: String, default: '#6a5cff' },
  /** 数值格式化，金额传 money，计数可不传 */
  formatter: { type: Function, default: null },
  /** 无障碍描述 */
  ariaLabel: { type: String, default: '趋势折线图' }
})

const W = 320
const H = 96
const PAD_L = 4
const PAD_R = 4
const PAD_T = 8
const PAD_B = 6

const gradId = `trend-grad-${Math.random().toString(36).slice(2, 8)}`

const values = computed(() => (props.data || []).map((p) => Number(p.value) || 0))
const labels = computed(() => (props.data || []).map((p) => shortDate(p.date)))

const total = computed(() => values.value.reduce((a, b) => a + b, 0))
const peak = computed(() => (values.value.length ? Math.max(...values.value) : 0))

function fmt(v) {
  if (props.formatter) return props.formatter(v)
  return Number(v || 0).toLocaleString('zh-CN')
}

/** 2026-12-04 -> 12/04 */
function shortDate(d) {
  const s = String(d || '')
  return s.length >= 10 ? `${s.slice(5, 7)}/${s.slice(8, 10)}` : s
}

/** 纵轴上限：取峰值向上取整，避免 0 数据时除零 */
const maxValue = computed(() => (peak.value > 0 ? peak.value : 1))
const baseline = H - PAD_B

function xAt(i) {
  const n = values.value.length
  if (n <= 1) return (PAD_L + W - PAD_R) / 2
  const usable = W - PAD_L - PAD_R
  return PAD_L + (usable * i) / (n - 1)
}

function yAt(v) {
  const usable = H - PAD_T - PAD_B
  return baseline - (usable * v) / maxValue.value
}

const points = computed(() => values.value.map((v, i) => [xAt(i), yAt(v)]))

const linePoints = computed(() => points.value.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '))

/** 面积：折线 + 回到基线闭合 */
const areaPath = computed(() => {
  if (!points.value.length) return ''
  const line = points.value.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const lastX = points.value[points.value.length - 1][0].toFixed(1)
  const firstX = points.value[0][0].toFixed(1)
  return `${line} L${lastX},${baseline} L${firstX},${baseline} Z`
})

const peakIndex = computed(() => (values.value.length ? values.value.indexOf(peak.value) : -1))
const peakX = computed(() => (peakIndex.value >= 0 ? points.value[peakIndex.value][0] : 0))
const peakY = computed(() => (peakIndex.value >= 0 ? points.value[peakIndex.value][1] : 0))
</script>

<style scoped lang="scss">
.trend {
  margin-top: 8px;

  .trend-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    font-size: 10.5px;
    color: var(--fl-ink-3);
    padding: 0 2px;
  }

  .trend-peak {
    color: var(--fl-ink-2);
  }

  .trend-svg {
    display: block;
    width: 100%;
    height: auto;
    margin-top: 2px;
  }

  .trend-base {
    stroke: var(--fl-line);
    stroke-width: 1;
  }

  .trend-dot {
    stroke: #fff;
    stroke-width: 1.4;
  }

  .trend-axis {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 10px;
    color: var(--fl-ink-3);
    font-variant-numeric: tabular-nums;
    padding: 0 2px;

    .trend-mid {
      color: #c4c5d4;
    }
  }
}
</style>

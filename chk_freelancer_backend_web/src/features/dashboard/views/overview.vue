<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">数据看板</div>
        <div class="sub">平台经营数据总览 · 只读（服务端聚合，POST /api/backend/dashboard/overview）</div>
      </div>
      <div class="actions">
        <el-radio-group v-model="statRange" @change="load">
          <el-radio-button v-for="r in DASHBOARD_RANGES" :key="r.value" :label="r.value">
            {{ r.label }}
          </el-radio-button>
        </el-radio-group>
        <el-button :loading="loading" @click="load">刷新</el-button>
      </div>
    </div>

    <EmptyState
      v-if="missed"
      title="看板接口暂无响应"
      description="backend 未响应 /api/backend/dashboard/overview（服务未启动或该接口未实现）。接口恢复后点「重新加载」即可。"
      icon="！"
    >
      <el-button :loading="loading" @click="load">重新加载</el-button>
    </EmptyState>

    <template v-else>
      <div class="stat-row">
        <div v-for="c in kpiCards" :key="c.key" class="stat-card">
          <div class="label">{{ c.label }}</div>
          <div class="value" :class="{ money: c.money }">{{ c.value }}</div>
          <div class="foot">{{ c.foot }}</div>
        </div>
      </div>

      <div class="chart-grid">
        <div class="page-card chart-card">
          <div class="sec-title">
            近 30 天趋势
            <span class="sec-sub">按自然日聚合，无数据日期补 0</span>
          </div>
          <div ref="trendRef" class="chart"></div>
          <div v-if="trendEmpty" class="chart-empty">区间内暂无数据</div>
        </div>

        <div class="page-card chart-card">
          <div class="sec-title">
            接单方信誉分分布
            <span class="sec-sub">当前分数快照</span>
          </div>
          <div ref="pieRef" class="chart"></div>
          <div v-if="creditEmpty" class="chart-empty">暂无信誉分数据</div>
        </div>
      </div>

      <div class="page-card caliber-card">
        <div class="sec-title">展示口径</div>
        <p class="caliber">{{ overview.caliber }}</p>
        <p class="muted">
          统计区间：{{ rangeLabel }}（{{ datetime(overview.startTime) }} ~ {{ datetime(overview.endTime) }}）
        </p>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart, BarChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { fetchDashboardOverview, DASHBOARD_RANGES } from '@/features/dashboard/api'
import EmptyState from '@/components/EmptyState.vue'
import { money, datetime } from '@/utils/format'

// 按需注册：只装看板用到的图表与组件，避免整包 echarts 进首屏
echarts.use([LineChart, BarChart, PieChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])

const statRange = ref('D30')
const loading = ref(false)
const missed = ref(false)

/** 空态骨架：接口未返回前也保证页面显示 0 而不是空白/报错 */
const emptyKpi = () => ({
  newUserCount: 0,
  creatorAccountCount: 0,
  enterpriseAccountCount: 0,
  demandCount: 0,
  applyCount: 0,
  dealCount: 0,
  settleAmount: 0,
  serviceFee: 0,
  workCount: 0,
  interactionCount: 0
})

const overview = ref({
  statRange: 'D30',
  startTime: null,
  endTime: null,
  kpi: emptyKpi(),
  trend: [],
  creditDistribution: [],
  caliber: ''
})

const trendRef = ref(null)
const pieRef = ref(null)
let trendChart = null
let pieChart = null

const num = (v) => Number(v || 0).toLocaleString('zh-CN')

/** 区间中文名由前端筛选项给出，后端只回传白名单编码 + 起止时间 */
const rangeLabel = computed(
  () => DASHBOARD_RANGES.find((r) => r.value === overview.value.statRange)?.label || '近30日'
)

const kpiCards = computed(() => {
  const k = overview.value.kpi || emptyKpi()
  return [
    { key: 'user', label: '新增用户', value: num(k.newUserCount), foot: `接单方 ${num(k.creatorAccountCount)} · 需求方 ${num(k.enterpriseAccountCount)}` },
    { key: 'demand', label: '新增需求', value: num(k.demandCount), foot: '需求单创建数' },
    { key: 'apply', label: '投递数', value: num(k.applyCount), foot: '接单方提交的申请' },
    { key: 'deal', label: '成交订单', value: num(k.dealCount), foot: '剔除取消/退款/终止' },
    { key: 'settle', label: '结算金额', value: money(k.settleAmount), foot: '已结算 + 已打款', money: true },
    { key: 'fee', label: '平台服务费', value: money(k.serviceFee), foot: '来自结算单', money: true },
    { key: 'work', label: '作品数', value: num(k.workCount), foot: '新增作品' },
    { key: 'interaction', label: '互动数', value: num(k.interactionCount), foot: '点赞 + 收藏 + 评论' }
  ]
})

const trendEmpty = computed(() =>
  (overview.value.trend || []).every(
    (p) => !Number(p.userCount) && !Number(p.demandCount) && !Number(p.applyCount) && !Number(p.dealCount) && !Number(p.settleAmount)
  )
)

const creditEmpty = computed(() => (overview.value.creditDistribution || []).every((b) => !Number(b.count)))

function renderTrend() {
  if (!trendChart) return
  const trend = overview.value.trend || []
  const dates = trend.map((p) => (p.date || '').slice(5))
  trendChart.setOption(
    {
      tooltip: { trigger: 'axis' },
      legend: { top: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
      grid: { left: 44, right: 58, top: 40, bottom: 28 },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: '#e5e8ef' } },
        axisLabel: { color: '#8d94a6', fontSize: 10 }
      },
      yAxis: [
        {
          type: 'value',
          name: '笔/人',
          nameTextStyle: { color: '#a0a6b8', fontSize: 10 },
          splitLine: { lineStyle: { color: '#f2f4f8' } },
          axisLabel: { color: '#8d94a6', fontSize: 10 }
        },
        {
          type: 'value',
          name: '元',
          nameTextStyle: { color: '#a0a6b8', fontSize: 10 },
          splitLine: { show: false },
          axisLabel: { color: '#8d94a6', fontSize: 10 }
        }
      ],
      series: [
        { name: '新增用户', type: 'line', smooth: true, showSymbol: false, data: trend.map((p) => Number(p.userCount || 0)) },
        { name: '新增需求', type: 'line', smooth: true, showSymbol: false, data: trend.map((p) => Number(p.demandCount || 0)) },
        { name: '投递数', type: 'line', smooth: true, showSymbol: false, data: trend.map((p) => Number(p.applyCount || 0)) },
        { name: '成交订单', type: 'line', smooth: true, showSymbol: false, data: trend.map((p) => Number(p.dealCount || 0)) },
        {
          name: '结算金额',
          type: 'bar',
          yAxisIndex: 1,
          barMaxWidth: 12,
          itemStyle: { color: 'rgba(79,140,255,0.28)', borderRadius: [3, 3, 0, 0] },
          data: trend.map((p) => Number(p.settleAmount || 0))
        }
      ]
    },
    true
  )
  trendChart.resize()
}

function renderPie() {
  if (!pieChart) return
  const list = overview.value.creditDistribution || []
  pieChart.setOption(
    {
      tooltip: { trigger: 'item', formatter: '{b}：{c} 人（{d}%）' },
      legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
      series: [
        {
          type: 'pie',
          radius: ['42%', '68%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: '#fff', borderWidth: 2 },
          label: { formatter: '{b}\n{c} 人', fontSize: 11, color: '#5b6172' },
          data: list.map((b) => ({ name: b.bucket, value: Number(b.count || 0) }))
        }
      ]
    },
    true
  )
  pieChart.resize()
}

async function load() {
  loading.value = true
  try {
    const data = await fetchDashboardOverview(statRange.value)
    missed.value = false
    overview.value = { ...overview.value, ...data, kpi: data.kpi || emptyKpi() }
    await nextTick()
    renderTrend()
    renderPie()
  } catch (e) {
    // 接口 404 / 服务未启动：显示友好空态，不弹全局错误
    missed.value = true
  } finally {
    loading.value = false
  }
}

function onResize() {
  trendChart?.resize()
  pieChart?.resize()
}

onMounted(async () => {
  trendChart = echarts.init(trendRef.value)
  pieChart = echarts.init(pieRef.value)
  window.addEventListener('resize', onResize)
  await load()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  trendChart?.dispose()
  pieChart?.dispose()
  trendChart = null
  pieChart = null
})
</script>

<style scoped lang="scss">
.actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.stat-card .value.money {
  font-size: 21px;
}

.chart-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 14px;
  margin-bottom: 14px;
}

@media (max-width: 1180px) {
  .chart-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.chart-card {
  position: relative;
  padding-bottom: 12px;
  /* 网格子项默认 min-width:auto 会被 echarts 画布撑宽，这里归零 */
  min-width: 0;
}

.sec-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 8px;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
}

.sec-sub {
  font-size: 11.5px;
  color: #a0a6b8;
  font-weight: 400;
}

.chart {
  width: 100%;
  height: 320px;
}

.chart-empty {
  position: absolute;
  left: 0;
  right: 0;
  top: 52%;
  text-align: center;
  font-size: 12.5px;
  color: #a0a6b8;
  pointer-events: none;
}

.caliber-card {
  .caliber {
    font-size: 12.5px;
    line-height: 1.9;
    color: #5b6172;
    margin: 4px 0 8px;
  }

  .muted {
    font-size: 12px;
    color: #8d94a6;
    margin: 0;
  }
}
</style>

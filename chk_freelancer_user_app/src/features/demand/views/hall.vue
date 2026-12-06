<template>
  <div>
    <!-- 需求详情子页 -->
    <DemandDetail v-if="view === 'detail'" :demand-id="activeId" @back="backToList" @go-apply="goApply" />

    <!-- 报价子页 -->
    <ApplyForm v-else-if="view === 'apply'" :demand="activeDemand" @back="backToDetail" @submitted="onSubmitted" />

    <!-- 大厅列表 -->
    <div v-else>
      <header class="hall-hero">
        <i class="orb orb-a" aria-hidden="true"></i>
        <i class="orb orb-b" aria-hidden="true"></i>

        <div class="hero-top">
          <div class="hero-kicker">
            <span class="kicker-dot"></span>
            接单大厅
          </div>
          <h1 class="hero-title">今天，接点好活</h1>
          <p class="hero-sub">按画风与镜头配比筛选，3 秒判断能不能接</p>
        </div>

        <div class="hero-stats">
          <div class="stat">
            <b>{{ total }}</b>
            <span>可接单量</span>
          </div>
          <div class="stat">
            <b>{{ sumApply }}</b>
            <span>累计投递</span>
          </div>
          <div class="stat">
            <b>{{ pages }}</b>
            <span>可翻页数</span>
          </div>
        </div>
      </header>

      <div class="filters">
        <van-dropdown-menu>
          <van-dropdown-item v-model="filter.deliverType" :options="typeOptions" @change="reload" />
          <van-dropdown-item v-model="filter.theme" :options="themeOptions" @change="reload" />
          <van-dropdown-item v-model="filter.sort" :options="sortOptions" @change="reload" />
        </van-dropdown-menu>
      </div>

      <!-- 四态：loading -->
      <div v-if="loading" class="sk-list">
        <div v-for="n in 3" :key="n" class="sk-card">
          <i class="sk-line w40"></i>
          <i class="sk-line w90"></i>
          <i class="sk-line w60"></i>
          <i class="sk-block"></i>
        </div>
      </div>

      <!-- 四态：error -->
      <div v-else-if="error" class="empty-wrap">
        <van-empty image="error" description="加载失败，请重试">
          <van-button type="primary" size="small" round @click="reload">重新加载</van-button>
        </van-empty>
      </div>

      <!-- 四态：empty -->
      <div v-else-if="list.length === 0" class="empty-wrap">
        <van-empty image="search" description="暂无可接的需求">
          <div class="hint">换个筛选条件试试，或稍后再来 —— 新需求会持续上架。</div>
        </van-empty>
      </div>

      <!-- 四态：normal -->
      <div v-else class="list">
        <article
          v-for="(d, i) in list"
          :key="d.id"
          class="card demand-card fl-press fl-rise"
          :style="{ animationDelay: Math.min(i, 6) * 40 + 'ms' }"
          @click="openDetail(d)"
        >
          <div class="dc-head">
            <div class="dc-title-wrap">
              <h3 class="dc-title">{{ d.title }}</h3>
              <span v-if="d.demandNo" class="dc-no">{{ d.demandNo }}</span>
            </div>
            <span class="dc-status">{{ d.status ? demandStatusText(d.status) : '招募中' }}</span>
          </div>

          <div class="dc-meta">
            <span class="pill brand">{{ deliverTypeText(d) }}</span>
            <span v-if="d.theme" class="pill">{{ d.theme }}</span>
            <span v-if="d.style" class="pill">{{ d.style }}</span>
          </div>

          <div class="dc-shots">
            <div class="shot total">
              <b>{{ d.shotTotal }}</b>
              <span>总镜头</span>
            </div>
            <div class="shot">
              <b>{{ d.shotA }}</b>
              <span>A 级</span>
            </div>
            <div class="shot">
              <b>{{ d.shotB }}</b>
              <span>B 级</span>
            </div>
            <div class="shot">
              <b>{{ d.shotC }}</b>
              <span>C 级</span>
            </div>
          </div>

          <div v-if="d.deliverSummary" class="dc-deliver">
            <span class="dc-deliver-k">交付</span>
            <span class="dc-deliver-v">{{ d.deliverSummary }}</span>
          </div>

          <div class="dc-budget">
            <div class="budget-main">
              <span class="budget-label">预算</span>
              <span class="budget-num">{{ priceShort(d.budgetMin) }}</span>
              <span class="budget-dash">–</span>
              <span class="budget-num">{{ priceShort(d.budgetMax) }}</span>
            </div>
            <div class="budget-side">
              <span>交期 {{ d.deliveryDays }} 天</span>
              <span class="dot-sep">·</span>
              <span>{{ d.competitorCount || 0 }} 人竞争</span>
            </div>
          </div>

          <div class="dc-foot">
            <span v-if="d.enterpriseVerified" class="pill ok">
              <van-icon name="passed" /> {{ enterpriseText(d) }}
            </span>
            <span v-else class="pill warn">需求方未认证</span>
            <span v-if="d.ipAuthorized" class="pill ok">IP 已授权</span>

            <span class="dc-deadline" :class="{ urgent: isUrgent(d) }">
              <van-icon name="clock-o" />
              <span class="dl-text">{{ countdownText(d) }}</span>
            </span>
          </div>
        </article>

        <div class="more">
          <van-button v-if="pageNum < pages" block plain type="primary" round :loading="loadingMore" @click="loadMore">
            加载更多
          </van-button>
          <div v-else class="no-more">— 已显示全部 —</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { showToast } from 'vant'
import DemandDetail from '@/features/demand/views/detail.vue'
import ApplyForm from '@/features/apply/views/index.vue'
import { getDemandPage, getDemandDetail, getDictList, getDemandOptions } from '@/features/demand/api'
import { money, datetime, demandStatusText, deliverTypeText } from '@/shared/format'

const loading = ref(false)
const loadingMore = ref(false)
const error = ref(false)
const list = ref([])
const pageNum = ref(1)
const pageSize = 10
const total = ref(0)

const filter = reactive({ deliverType: '', theme: '', sort: 'latest' })

const pages = computed(() => Math.ceil(total.value / pageSize))
const sumApply = computed(() => list.value.reduce((s, d) => s + (d.applyCount || 0), 0))

const typeOptions = ref([{ text: '全部交付类型', value: '' }])

/** 金额展示去掉“.00”，卡片里大号数字更干净（口径仍与 money() 一致） */
function priceShort(v) {
  return money(v).replace(/\.00$/, '')
}

// 交付类型下拉来自后端选项接口（O6）：与 B 端发布需求同一份枚举，页面不写死中文数组，
// 运营改枚举后两端同时生效；接口异常时只保留「全部交付类型」，不影响大厅主流程
async function loadTypeOptions() {
  try {
    const data = await getDemandOptions()
    const rows = data?.deliverTypes || []
    typeOptions.value = [
      { text: '全部交付类型', value: '' },
      ...rows.map((r) => ({ text: r.name, value: r.code }))
    ]
  } catch (err) {
    // 选项接口异常：保留「全部交付类型」，列表仍可正常浏览
  }
}

// 排序（O8）：后端白名单校验，非法值回落「最新」
const sortOptions = [
  { text: '最新发布', value: 'latest' },
  { text: '预算从高到低', value: 'budgetDesc' },
  { text: '预算从低到高', value: 'budgetAsc' },
  { text: '交期最短', value: 'daysAsc' },
  { text: '竞争最少', value: 'competitionAsc' }
]

// 倒计时：后端给的是「取数那一刻」的剩余秒数，页面按本地流逝时间递减，不用重新请求
const nowTs = ref(Date.now())
const fetchedAt = ref(Date.now())
let tickTimer = null

// 题材下拉来自字典表（SOP 3.12.3），运营改完即生效；兜底只保留「全部题材」
const themeOptions = ref([{ text: '全部题材', value: '' }])

async function loadThemeOptions() {
  try {
    const rows = await getDictList('THEME')
    themeOptions.value = [
      { text: '全部题材', value: '' },
      ...(rows || []).map((r) => ({ text: r.name, value: r.code }))
    ]
  } catch (err) {
    // 字典接口异常时保留「全部题材」，不影响大厅主流程
  }
}

// 子页导航状态（不引入新路由，避免改动公共层 router）
const view = ref('list')
const activeId = ref(null)
const activeDemand = ref(null)

function openDetail(d) {
  activeId.value = d.id
  activeDemand.value = d
  view.value = 'detail'
}

function backToList() {
  view.value = 'list'
}

async function goApply(demandId) {
  // 拉一次完整详情，报价页需要镜头配比与交期
  try {
    const detail = await getDemandDetail(demandId)
    activeDemand.value = detail
    view.value = 'apply'
  } catch (err) {
    // 拦截器已提示
  }
}

function backToDetail() {
  view.value = 'detail'
}

function onSubmitted() {
  view.value = 'list'
  showToast('报价已提交')
  reload()
}

function buildParams() {
  const p = { pageNum: pageNum.value, pageSize, sort: filter.sort || 'latest' }
  if (filter.deliverType) p.deliverType = filter.deliverType
  if (filter.theme) p.theme = filter.theme
  return p
}

/** 需求方认证文案：企业 / 个人主体 */
function enterpriseText(d) {
  return d.enterpriseType === 'PERSONAL' ? '个人认证' : '企业认证'
}

/** 剩余秒数：后端返回的是取数时刻的快照，按本地流逝时间递减 */
function remainOf(d) {
  if (d.remainSeconds === null || d.remainSeconds === undefined) return null
  return d.remainSeconds - Math.floor((nowTs.value - fetchedAt.value) / 1000)
}

/** 倒计时文案 */
function countdownText(d) {
  const sec = remainOf(d)
  if (sec === null) return '不限时'
  if (sec <= 0) return '报价已截止'
  const day = Math.floor(sec / 86400)
  const hour = Math.floor((sec % 86400) / 3600)
  const min = Math.floor((sec % 3600) / 60)
  if (day > 0) return `剩 ${day} 天 ${hour} 小时`
  if (hour > 0) return `剩 ${hour} 小时 ${min} 分`
  return `剩 ${min} 分 ${sec % 60} 秒`
}

/** 24 小时内标红提醒 */
function isUrgent(d) {
  const sec = remainOf(d)
  return sec !== null && sec > 0 && sec <= 86400
}

async function load() {
  loading.value = true
  error.value = false
  try {
    const data = await getDemandPage(buildParams())
    list.value = data?.list || []
    total.value = data?.total || 0
    // 倒计时基准时间对齐本次取数时刻
    fetchedAt.value = Date.now()
    nowTs.value = fetchedAt.value
  } catch (err) {
    error.value = true
  } finally {
    loading.value = false
  }
}

function reload() {
  pageNum.value = 1
  load()
}

async function loadMore() {
  if (loadingMore.value || pageNum.value >= pages.value) return
  loadingMore.value = true
  try {
    const next = pageNum.value + 1
    const data = await getDemandPage({ ...buildParams(), pageNum: next })
    list.value = list.value.concat(data?.list || [])
    pageNum.value = next
    total.value = data?.total || total.value
  } catch (err) {
    // 拦截器已提示
  } finally {
    loadingMore.value = false
  }
}

onMounted(() => {
  loadTypeOptions()
  loadThemeOptions()
  load()
  // 每秒推进一次本地时钟，倒计时自动走秒；离开页面立即清掉
  tickTimer = setInterval(() => {
    nowTs.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  if (tickTimer) {
    clearInterval(tickTimer)
    tickTimer = null
  }
})
</script>

<style scoped lang="scss">
/* ---------------------------------------------------------------- 头部 */
.hall-hero {
  position: relative;
  overflow: hidden;
  padding: 22px var(--fl-gutter) 18px;
  color: #fff;
  background: var(--fl-grad);
  border-radius: 0 0 26px 26px;
  box-shadow: 0 12px 30px rgba(106, 92, 255, 0.22);

  .orb {
    position: absolute;
    border-radius: 50%;
    pointer-events: none;
    filter: blur(2px);

    &.orb-a {
      width: 180px;
      height: 180px;
      right: -60px;
      top: -80px;
      background: radial-gradient(circle, rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0));
    }

    &.orb-b {
      width: 140px;
      height: 140px;
      left: -50px;
      bottom: -70px;
      background: radial-gradient(circle, rgba(255, 210, 255, 0.28), rgba(255, 255, 255, 0));
    }
  }

  .hero-top {
    position: relative;
  }

  .hero-kicker {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    letter-spacing: 0.4px;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    border: 0.5px solid rgba(255, 255, 255, 0.24);

    .kicker-dot {
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #b8ffe4;
      box-shadow: 0 0 0 3px rgba(184, 255, 228, 0.18);
    }
  }

  .hero-title {
    margin: 12px 0 0;
    font-size: clamp(24px, 6.6vw, 28px);
    line-height: 1.2;
    font-weight: 700;
    letter-spacing: -0.6px;
  }

  .hero-sub {
    margin: 7px 0 0;
    font-size: 12px;
    line-height: 1.6;
    color: rgba(255, 255, 255, 0.8);
  }

  .hero-stats {
    position: relative;
    display: flex;
    margin-top: 18px;
    padding: 12px 4px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.13);
    border: 0.5px solid rgba(255, 255, 255, 0.2);
    backdrop-filter: blur(6px);

    .stat {
      flex: 1;
      text-align: center;
      position: relative;

      & + .stat::before {
        content: '';
        position: absolute;
        left: 0;
        top: 50%;
        transform: translateY(-50%);
        width: 0.5px;
        height: 22px;
        background: rgba(255, 255, 255, 0.24);
      }

      b {
        display: block;
        font-size: 20px;
        font-weight: 700;
        letter-spacing: -0.3px;
        font-variant-numeric: tabular-nums;
      }

      span {
        display: block;
        margin-top: 2px;
        font-size: 10.5px;
        color: rgba(255, 255, 255, 0.76);
      }
    }
  }
}

/* ---------------------------------------------------------------- 筛选 */
.filters {
  margin: 14px var(--fl-gutter) 2px;
  border-radius: var(--fl-r);
  overflow: hidden;
  background: #fff;
  box-shadow: var(--fl-shadow-sm);
}

/* ---------------------------------------------------------------- 列表 */
.list {
  padding: 12px 0 20px;
}

.demand-card {
  cursor: pointer;
  padding: 16px 16px 13px;

  .dc-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
  }

  .dc-title-wrap {
    flex: 1;
    min-width: 0;
  }

  .dc-title {
    margin: 0;
    font-size: 15.5px;
    font-weight: 600;
    line-height: 1.42;
    letter-spacing: -0.2px;
  }

  .dc-no {
    display: inline-block;
    margin-top: 3px;
    font-size: 10.5px;
    color: var(--fl-ink-3);
    font-family: Consolas, monospace;
  }

  .dc-status {
    flex-shrink: 0;
    font-size: 11px;
    font-weight: 500;
    color: #0e9f5b;
    background: #e9f8f0;
    border-radius: 999px;
    padding: 3px 9px;
  }

  .dc-meta {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-top: 9px;
  }

  .dc-shots {
    display: grid;
    grid-template-columns: 1.35fr 1fr 1fr 1fr;
    gap: 6px;
    margin-top: 12px;
    padding: 9px;
    border-radius: 12px;
    background: var(--fl-soft-2);

    .shot {
      text-align: center;
      padding: 2px 0;
      border-radius: 8px;

      b {
        display: block;
        font-size: 15px;
        font-weight: 600;
        color: var(--fl-ink-2);
        font-variant-numeric: tabular-nums;
      }

      span {
        display: block;
        font-size: 9.5px;
        color: var(--fl-ink-3);
        margin-top: 1px;
      }

      &.total {
        background: #fff;
        box-shadow: 0 2px 8px rgba(106, 92, 255, 0.08);

        b {
          color: var(--fl-brand);
          font-size: 17px;
        }
      }
    }
  }

  .dc-deliver {
    display: flex;
    gap: 6px;
    align-items: baseline;
    margin-top: 10px;
    font-size: 11.5px;
    line-height: 1.5;

    .dc-deliver-k {
      flex-shrink: 0;
      color: var(--fl-ink-3);
    }

    .dc-deliver-v {
      color: var(--fl-ink-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .dc-budget {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    margin-top: 12px;

    .budget-main {
      display: flex;
      align-items: baseline;
      gap: 3px;
      min-width: 0;
      color: var(--fl-danger);

      .budget-label {
        font-size: 10.5px;
        color: var(--fl-ink-3);
        margin-right: 2px;
      }

      .budget-num {
        font-size: 18px;
        font-weight: 700;
        letter-spacing: -0.5px;
        font-variant-numeric: tabular-nums;
      }

      .budget-dash {
        font-size: 13px;
        color: #ffb3bb;
      }
    }

    .budget-side {
      flex-shrink: 0;
      font-size: 10.5px;
      color: var(--fl-ink-3);
      padding-bottom: 0;

      .dot-sep {
        margin: 0 3px;
        color: #d9d9e3;
      }
    }
  }

  .dc-foot {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    margin-top: 11px;
    padding-top: 10px;
    border-top: 1px solid var(--fl-line);

    .dc-deadline {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      gap: 3px;
      font-size: 10.5px;
      color: var(--fl-ink-3);

      .dl-text {
        color: var(--fl-brand);
        font-weight: 500;
      }

      &.urgent {
        color: var(--fl-danger);
        background: #fff0f1;
        border-radius: 999px;
        padding: 2px 8px;

        .van-icon,
        .dl-text {
          color: var(--fl-danger);
        }
      }
    }
  }
}

.more {
  padding: 6px var(--fl-gutter) 0;
}

.no-more {
  text-align: center;
  color: #b9b9c7;
  font-size: 11px;
  padding: 16px 0;
}

.hint {
  text-align: center;
  font-size: 12px;
  color: var(--fl-ink-3);
  line-height: 1.8;
  margin-top: 8px;
}

/* ---------------------------------------------------------------- 骨架屏 */
.sk-list {
  padding-top: 12px;
}

.sk-card {
  margin: 0 var(--fl-gutter) 12px;
  padding: 16px;
  border-radius: var(--fl-r);
  background: #fff;
  box-shadow: var(--fl-shadow-sm);

  .sk-line {
    display: block;
    height: 12px;
    border-radius: 6px;
    background: linear-gradient(90deg, #f1f1f6 25%, #fbfbfe 37%, #f1f1f6 63%);
    background-size: 400% 100%;
    animation: sk-shine 1.3s ease infinite;

    & + .sk-line {
      margin-top: 10px;
    }

    &.w40 {
      width: 40%;
    }

    &.w90 {
      width: 90%;
    }

    &.w60 {
      width: 60%;
    }
  }

  .sk-block {
    display: block;
    height: 46px;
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

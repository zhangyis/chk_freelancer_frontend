<template>
  <div>
    <!-- 需求详情子页 -->
    <DemandDetail
      v-if="view === 'detail'"
      :demand-id="activeId"
      :enterprise-verified="activeDemand?.enterpriseVerified"
      :enterprise-type="activeDemand?.enterpriseType"
      @back="backToList"
      @go-apply="goApply"
    />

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
          <p class="hero-sub">按画风与数量配比筛选，3 秒判断能不能接</p>
        </div>

        <div class="hero-stats">
          <div class="stat">
            <b>{{ total }}</b>
            <span>可接单量</span>
          </div>
          <div class="stat" :class="{ dim: !suitableEnabled }">
            <b>{{ suitableEnabled ? suitableCount : '—' }}</b>
            <span>适合我</span>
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
        <!-- OPT8：关键词搜索（标题 / 背景描述 / 参考作品 / 题材 / 画风 / 平台），回车即搜，清空即回到全量 -->
        <div class="search-bar">
          <van-search
            v-model="keywordInput"
            shape="round"
            placeholder="搜标题、描述、题材、画风"
            @search="applyKeyword"
            @clear="applyKeyword"
          />
          <span class="search-tip">共 {{ total }} 条{{ keyword ? ` · 「${keyword}」` : '' }}，筛选条件已记住</span>
        </div>

        <van-dropdown-menu>
          <van-dropdown-item v-model="filter.deliverType" :options="typeOptions" @change="reload" />
          <!-- DEMA13：按内容类型筛选（图片 / 视频 / 镜头 / 文案） -->
          <van-dropdown-item v-model="filter.contentType" :options="ctOptions" @change="reload" />
          <van-dropdown-item v-model="filter.theme" :options="themeOptions" @change="reload" />
          <van-dropdown-item v-model="filter.sort" :options="sortOptions" @change="reload" />
        </van-dropdown-menu>

        <!-- OPT1：只看适合我（匹配度 >= 门槛），开关状态直接驱动后端筛选与排序 -->
        <div class="suit-bar">
          <span class="suit-left">
            <van-icon name="like-o" />
            只看适合我
            <em v-if="suitableEnabled" class="suit-num">{{ suitableCount }}</em>
          </span>
          <span v-if="!suitableEnabled && suitableHint" class="suit-hint">{{ suitableHint }}</span>
          <van-switch v-else v-model="filter.onlySuitable" size="20px" @change="reload" />
        </div>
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
        <!-- OPT8：有关键词时空态给「怎么改」的引导，而不是干巴巴一句暂无数据 -->
        <van-empty v-if="keyword" image="search" :description="`没搜到「${keyword}」相关的需求`">
          <div class="hint">
            试试更短的词（如「都市」「悬疑」），或去掉交付类型/题材筛选；
            也可以把它设成订阅条件，新需求一发布就提醒你。
          </div>
          <van-button size="small" round type="primary" @click="resetSearch">清空关键词</van-button>
          <van-button size="small" round plain type="primary" class="ml8" @click="goSubscribe">
            去订阅
          </van-button>
        </van-empty>
        <van-empty v-else image="search" description="暂无可接的需求">
          <div class="hint">换个筛选条件试试，或稍后再来 —— 新需求会持续上架。</div>
          <van-button size="small" round plain type="primary" @click="goSubscribe">
            设为订阅，有新需求先收到
          </van-button>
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
            <span v-if="d.matchScore != null" class="pill match">匹配 {{ d.matchScore }}</span>
            <span class="pill ct">{{ ctOf(d).label }}</span>
            <span class="pill brand">{{ deliverTypeText(d) }}</span>
            <span v-if="d.theme" class="pill">{{ d.theme }}</span>
            <span v-if="d.style" class="pill">{{ d.style }}</span>
          </div>

          <!-- OPT1：为什么推荐给「我」——只展示真正命中的维度，最多 3 条 -->
          <div v-if="d.matchReasons && d.matchReasons.length" class="dc-reasons">
            <span v-for="(r, ri) in d.matchReasons.slice(0, 3)" :key="ri" class="reason">{{ r }}</span>
          </div>

          <div class="dc-shots">
            <div class="shot total">
              <b>{{ d.materialTotal || d.shotTotal }}</b>
              <span>总{{ ctOf(d).label }}</span>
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
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import DemandDetail from '@/features/demand/views/detail.vue'
import ApplyForm from '@/features/apply/views/index.vue'
import { getDemandPage, getDemandDetail, getDictList, getDemandOptions } from '@/features/demand/api'
import { getSuitableSummary } from '@/features/match/api'
import { money, datetime, demandStatusText, deliverTypeText } from '@/shared/format'
import { CONTENT_TYPES, contentTypeInfo } from '@/features/demand/contentType'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const loadingMore = ref(false)
const error = ref(false)
const list = ref([])
const pageNum = ref(1)
const pageSize = 10
const total = ref(0)

/* ==================== OPT1：只看适合我 / 适合我的数量 ==================== */
const suitableCount = ref(0)
const suitableEnabled = ref(false)
const suitableHint = ref('')
const filter = reactive({ deliverType: '', contentType: '', theme: '', sort: 'latest', onlySuitable: false })

/** DEMA13：内容类型筛选下拉（图片 / 视频 / 镜头 / 文案），顺序与后端枚举一致 */
const ctOptions = [
  { text: '全部内容类型', value: '' },
  ...Object.values(CONTENT_TYPES).map((t) => ({ text: t.label, value: t.code }))
]

/** 卡片上的内容类型标签：后端下发优先，缺字段按同一规则兜底 */
function ctOf(d) {
  return contentTypeInfo(d || {})
}

const pages = computed(() => Math.ceil(total.value / pageSize))
const sumApply = computed(() => list.value.reduce((s, d) => s + (d.applyCount || 0), 0))

/* ==================== OPT8：关键词搜索 + 筛选记忆 ==================== */

/** 筛选记忆的本地存储键（带版本号，将来条件结构变了直接换版本，不会读到脏结构） */
const MEMORY_KEY = 'hall.filter.v2'

/** 输入框里的词（未生效）与已生效的词分开：避免边打字边请求，回车/清空才生效 */
const keywordInput = ref('')
const keyword = ref('')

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

// 排序（O8）：后端白名单校验，非法值回落「最新」；OPT1 追加按匹配度排序
const sortOptions = [
  { text: '最新发布', value: 'latest' },
  { text: '匹配度最高', value: 'matchDesc' },
  { text: '预算从高到低', value: 'budgetDesc' },
  { text: '预算从低到高', value: 'budgetAsc' },
  { text: '交期最短', value: 'daysAsc' },
  { text: '竞争最少', value: 'competitionAsc' },
  { text: '投递最热', value: 'hotDesc' }
]

/**
 * 适合我的需求概览（OPT1）
 * 接口异常或匹配度未启用时，只隐藏「只看适合我」开关，大厅照常可用
 */
async function loadSuitable() {
  try {
    const data = await getSuitableSummary()
    suitableEnabled.value = !!data?.matchEnabled
    suitableCount.value = Number(data?.suitableCount || 0)
    suitableHint.value = data?.disabledReason || ''
    // 从「我的」页点「适合我的需求」进来时带 onlySuitable=1，这里恢复开关状态
    if (suitableEnabled.value && String(route.query.onlySuitable || '') === '1') {
      filter.onlySuitable = true
      reload()
    }
  } catch (err) {
    suitableEnabled.value = false
  }
}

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
    // DEMA14：已有有效报价时不进报价页（详情页按钮已锁定，这里再兜一层，省一次跳转）
    if (detail && detail.myApply) {
      showToast('您已提交过该需求的报价，请勿重复提交')
      return
    }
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
  if (filter.contentType) p.contentType = filter.contentType
  if (filter.theme) p.theme = filter.theme
  // OPT8：关键词交给后端清洗并决定走全文索引还是 LIKE，前端只负责原样传
  if (keyword.value) p.keyword = keyword.value
  // OPT1：只看适合我时后端改为「算完匹配度再过滤排序」，页码口径不变
  if (filter.onlySuitable) p.onlySuitable = true
  return p
}

/**
 * 应用关键词：回车、点搜索、点清空都会走到这里。
 * 生效后立刻把「关键词 + 三个下拉 + 只看适合我」一起写回本地，
 * 下次进大厅直接恢复上次的筛选现场（OPT8 要求的筛选条件记忆）。
 */
function applyKeyword() {
  keyword.value = (keywordInput.value || '').trim()
  pageNum.value = 1
  rememberFilter()
  load()
}

/** 空态里的「清空关键词」：只清词，不动其它筛选 */
function resetSearch() {
  keywordInput.value = ''
  keyword.value = ''
  pageNum.value = 1
  rememberFilter()
  load()
}

/** 大厅空态引流到订阅管理（沿用「我的」子页，不改公共层 router） */
function goSubscribe() {
  router.push({ path: '/profile', query: { view: 'subscribe' } })
}

/**
 * 记住筛选现场：localStorage 只存用户自己的展示偏好，不含任何业务数据；
 * 写失败（无痕模式/配额满）忽略，不能因为存储不可用把筛选卡死。
 */
function rememberFilter() {
  try {
    localStorage.setItem(
      MEMORY_KEY,
      JSON.stringify({
        keyword: keyword.value,
        deliverType: filter.deliverType,
        contentType: filter.contentType,
        theme: filter.theme,
        sort: filter.sort,
        onlySuitable: filter.onlySuitable
      })
    )
  } catch (err) {
    // 存储不可用时静默跳过
  }
}

/**
 * 恢复上次筛选；URL 上带 keyword（从订阅通知点进来）时以 URL 为准，
 * 保证「点通知 → 大厅」看到的一定是那条通知里的关键词。
 */
function restoreFilter() {
  let saved = null
  try {
    saved = JSON.parse(localStorage.getItem(MEMORY_KEY) || 'null')
  } catch (err) {
    saved = null
  }
  if (saved && typeof saved === 'object') {
    filter.deliverType = saved.deliverType || ''
    filter.contentType = saved.contentType || ''
    filter.theme = saved.theme || ''
    filter.sort = saved.sort || 'latest'
    filter.onlySuitable = !!saved.onlySuitable
    keyword.value = saved.keyword || ''
    keywordInput.value = keyword.value
  }
  const fromUrl = String(route.query.keyword || '').trim()
  if (fromUrl) {
    keyword.value = fromUrl
    keywordInput.value = fromUrl
  }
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
  // OPT8：每次改筛选都记住，下次进大厅直接恢复现场
  rememberFilter()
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
  // OPT8：先恢复上次的筛选与关键词，再拉数据，避免「先按默认条件闪一下再变」
  restoreFilter()
  loadSuitable()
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

/* 适合我不可用（未配置 / 资料未完善）：数字置灰，不误导 */
.hero-stats .stat.dim b {
  color: rgba(255, 255, 255, 0.55);
}

/* ---------------------------------------------------------------- 筛选 */
.filters {
  margin: 14px var(--fl-gutter) 2px;
  border-radius: var(--fl-r);
  overflow: hidden;
  background: #fff;
  box-shadow: var(--fl-shadow-sm);
}

/* OPT8：关键词搜索条（搜索框 + 结果提示），放在三个下拉之上，先说搜什么再筛 */
.search-bar {
  padding: 4px 4px 0;

  :deep(.van-search) {
    padding: 4px 6px 2px;
    background: transparent;
  }

  :deep(.van-search__content) {
    background: #f5f5fa;
  }
}

.search-tip {
  display: block;
  padding: 0 14px 8px;
  font-size: 11px;
  color: var(--fl-ink-3);
}

/* 空态里两个按钮并排时的间距 */
.ml8 {
  margin-left: 8px;
}

/* OPT1：只看适合我 */
.suit-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px 9px;
  border-top: 1px solid var(--fl-line);

  .suit-left {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    color: var(--fl-ink-2);

    .van-icon {
      color: var(--fl-brand);
    }
  }

  .suit-num {
    font-style: normal;
    font-size: 10.5px;
    font-weight: 600;
    color: #fff;
    background: var(--fl-grad);
    border-radius: 999px;
    padding: 1px 7px;
  }

  .suit-hint {
    flex: 1;
    text-align: right;
    font-size: 10.5px;
    color: var(--fl-ink-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .van-switch {
    margin-left: auto;
  }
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

    .pill.match {
      color: #fff;
      background: var(--fl-grad);
      font-weight: 600;
    }
  }

  /* OPT1：匹配理由 */
  .dc-reasons {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
    margin-top: 7px;

    .reason {
      font-size: 10px;
      line-height: 1.6;
      color: #5b4be8;
      background: #f0edff;
      border-radius: 999px;
      padding: 1px 7px;
    }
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

<template>
  <div>
    <!-- 需求详情子页 -->
    <DemandDetail v-if="view === 'detail'" :demand-id="activeId" @back="backToList" @go-apply="goApply" />

    <!-- 报价子页 -->
    <ApplyForm v-else-if="view === 'apply'" :demand="activeDemand" @back="backToDetail" @submitted="onSubmitted" />

    <!-- 大厅列表 -->
    <div v-else>
      <div class="hero">
        <div class="row">
          <div>
            <div class="hi">派单大厅</div>
            <div class="sub">按画风和镜头配比筛选，3 秒判断能不能接</div>
          </div>
          <van-icon name="bell" size="20" color="#fff" />
        </div>

        <div class="stats">
          <div class="stat">
            <div class="v">{{ total }}</div>
            <div class="k">可接单量</div>
          </div>
          <div class="stat">
            <div class="v">{{ sumApply }}</div>
            <div class="k">累计投递</div>
          </div>
          <div class="stat">
            <div class="v">{{ pages }}</div>
            <div class="k">可翻页数</div>
          </div>
        </div>
      </div>

      <div class="filters">
        <van-dropdown-menu>
          <van-dropdown-item v-model="filter.deliverType" :options="typeOptions" @change="reload" />
          <van-dropdown-item v-model="filter.theme" :options="themeOptions" @change="reload" />
        </van-dropdown-menu>
      </div>

      <!-- 四态：loading -->
      <div v-if="loading" class="empty-wrap">
        <van-skeleton title :row="3" v-for="n in 3" :key="n" class="sk" />
      </div>

      <!-- 四态：error -->
      <div v-else-if="error" class="empty-wrap">
        <van-empty image="error" description="加载失败，请重试">
          <van-button type="primary" size="small" round @click="reload">重新加载</van-button>
        </van-empty>
      </div>

      <!-- 四态：empty -->
      <div v-else-if="list.length === 0" class="empty-wrap">
        <van-empty image="search" description="暂无可接单需求">
          <div class="hint">
            <p>换个筛选条件试试，或稍后再来 —— 新需求会持续上架。</p>
          </div>
        </van-empty>
      </div>

      <!-- 四态：normal -->
      <div v-else class="list">
        <div v-for="d in list" :key="d.id" class="card demand-card" @click="openDetail(d)">
          <div class="dc-head">
            <div class="dc-title">{{ d.title }}</div>
            <span class="dc-status">{{ demandStatusText(d.status) }}</span>
          </div>
          <div class="dc-meta">
            <span class="tag">{{ deliverTypeText(d) }}</span>
            <span v-if="d.theme" class="tag">{{ d.theme }}</span>
            <span v-if="d.style" class="tag">{{ d.style }}</span>
          </div>
          <div class="dc-shots">
            <span class="shot-total">{{ d.shotTotal }} 镜</span>
            <span class="shot-seg">A {{ d.shotA }}</span>
            <span class="shot-seg">B {{ d.shotB }}</span>
            <span class="shot-seg">C {{ d.shotC }}</span>
          </div>
          <div class="dc-foot">
            <div class="budget">{{ money(d.budgetMin) }} – {{ money(d.budgetMax) }}</div>
            <div class="dc-sub">交期 {{ d.deliveryDays }} 天 · {{ d.applyCount || 0 }} 人已投</div>
          </div>
        </div>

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
import { ref, reactive, computed, onMounted } from 'vue'
import { showToast } from 'vant'
import DemandDetail from '@/features/demand/views/detail.vue'
import ApplyForm from '@/features/apply/views/index.vue'
import { getDemandPage, getDemandDetail, getDictList } from '@/features/demand/api'
import { money, demandStatusText, deliverTypeText } from '@/shared/format'

const loading = ref(false)
const loadingMore = ref(false)
const error = ref(false)
const list = ref([])
const pageNum = ref(1)
const pageSize = 10
const total = ref(0)

const filter = reactive({ deliverType: '', theme: '' })

const pages = computed(() => Math.ceil(total.value / pageSize))
const sumApply = computed(() => list.value.reduce((s, d) => s + (d.applyCount || 0), 0))

const typeOptions = [
  { text: '全部环节', value: '' },
  { text: '剧本', value: 'SCRIPT' },
  { text: '人设', value: 'SETTING' },
  { text: '分镜', value: 'STORYBOARD' },
  { text: '画面', value: 'IMAGE' },
  { text: '配音', value: 'VOICE' },
  { text: '合成', value: 'VIDEO' }
]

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
  const p = { pageNum: pageNum.value, pageSize }
  if (filter.deliverType) p.deliverType = filter.deliverType
  if (filter.theme) p.theme = filter.theme
  return p
}

async function load() {
  loading.value = true
  error.value = false
  try {
    const data = await getDemandPage(buildParams())
    list.value = data?.list || []
    total.value = data?.total || 0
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
  loadThemeOptions()
  load()
})
</script>

<style scoped lang="scss">
.hero {
  background: linear-gradient(150deg, #5b4be8, #7a6bff);
  padding: 18px 18px 16px;
  color: #fff;
  border-radius: 0 0 16px 16px;

  .row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }

  .hi {
    font-size: 19px;
    font-weight: 600;
  }

  .sub {
    font-size: 11.5px;
    opacity: 0.78;
    margin-top: 4px;
  }

  .stats {
    display: flex;
    gap: 10px;
    margin-top: 16px;

    .stat {
      flex: 1;
      background: rgba(255, 255, 255, 0.14);
      border-radius: 8px;
      padding: 8px 10px;

      .v {
        font-size: 17px;
        font-weight: 600;
      }

      .k {
        font-size: 10.5px;
        opacity: 0.78;
        margin-top: 2px;
      }
    }
  }
}

.filters {
  margin: 10px 12px 0;
  border-radius: 8px;
  overflow: hidden;
}

.list {
  padding: 12px 0 20px;
}

.demand-card {
  cursor: pointer;

  .dc-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
  }

  .dc-title {
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.4;
    flex: 1;
  }

  .dc-status {
    flex-shrink: 0;
    font-size: 11px;
    color: #5b4be8;
    background: #f0edff;
    border-radius: 3px;
    padding: 1px 6px;
  }

  .dc-meta {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-top: 8px;

    .tag {
      font-size: 11px;
      color: #646566;
      background: #f7f8fa;
      border-radius: 3px;
      padding: 2px 7px;
    }
  }

  .dc-shots {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
    padding: 8px 10px;
    background: #faf9ff;
    border-radius: 6px;
    font-size: 12px;

    .shot-total {
      font-weight: 600;
      color: #5b4be8;
    }

    .shot-seg {
      color: #646566;
    }
  }

  .dc-foot {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    margin-top: 10px;

    .budget {
      font-size: 15px;
      font-weight: 600;
      color: #ee0a24;
    }

    .dc-sub {
      font-size: 11px;
      color: #969799;
    }
  }
}

.more {
  padding: 8px 16px 0;
}

.no-more {
  text-align: center;
  color: #c8c9cc;
  font-size: 11px;
  padding: 14px 0;
}

.sk {
  margin-bottom: 12px;
}

.hint {
  text-align: left;
  font-size: 12px;
  color: #969799;
  line-height: 1.9;
}
</style>

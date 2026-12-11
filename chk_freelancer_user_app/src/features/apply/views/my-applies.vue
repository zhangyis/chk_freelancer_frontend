<template>
  <div class="my-applies">
    <van-tabs v-model:active="activeTab" sticky @change="reload">
      <van-tab title="全部" />
      <van-tab title="待审核" />
      <van-tab title="已通过" />
      <van-tab title="未通过" />
      <van-tab title="已中选" />
    </van-tabs>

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
      <van-empty image="search" :description="emptyText">
        <div class="hint">去派单大厅挑一个合适的需求，提交报价后就能在这里看到投递进度。</div>
      </van-empty>
    </div>

    <!-- 四态：normal -->
    <div v-else class="list">
      <div v-for="a in list" :key="a.id" class="card apply-card">
        <div class="ac-head">
          <div class="ac-title">{{ a.demandTitle }}</div>
          <span class="ac-status" :class="{ picked: a.selected }">{{ statusText(a) }}</span>
        </div>
        <div class="ac-no">{{ a.demandNo }}</div>

        <div class="ac-items">
          <span v-for="(it, i) in a.items || []" :key="i" class="item-tag">
            {{ itemText(it) }}
          </span>
        </div>

        <div class="ac-meta">
          <span>报价 <b class="amount">{{ money(a.totalAmount) }}</b></span>
          <span>交期 {{ a.deliveryDays }} 天</span>
        </div>

        <div v-if="a.batchPlan" class="ac-line">分批：{{ a.batchPlan }}</div>
        <div v-if="a.rejectReason" class="ac-line reject">未通过原因：{{ a.rejectReason }}</div>
        <div class="ac-foot">提交于 {{ datetime(a.submitTime) }}</div>
      </div>

      <div class="more">
        <van-button v-if="pageNum < pages" block plain type="primary" round :loading="loadingMore" @click="loadMore">
          加载更多
        </van-button>
        <div v-else class="no-more">— 已显示全部 —</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { getApplyPage } from '@/features/apply/api'
import { money, datetime, applyStatusText } from '@/shared/format'

const TAB_STATUS = ['', 'PENDING', 'PASSED', 'REJECTED', 'ASSIGNED']

const activeTab = ref(0)
const loading = ref(false)
const loadingMore = ref(false)
const error = ref(false)
const list = ref([])
const pageNum = ref(1)
const pageSize = 10
const total = ref(0)

const pages = computed(() => Math.ceil(total.value / pageSize))
const emptyText = computed(() =>
  activeTab.value === 0 ? '还没有投递记录' : '该状态下暂无投递'
)

function statusText(row) {
  return applyStatusText(row)
}

/** DEMA3-D2：按集成片明细等级是 EP（每集单价 × 集数），不能显示成「EP x 镜 /元每镜」 */
function itemText(it) {
  if (it.shotLevel === 'EP') {
    return `整集 ${it.quantity} 集 × ${money(it.unitPrice)}/集`
  }
  return `${it.shotLevel} ${it.quantity} 镜 × ${money(it.unitPrice)}`
}

function buildParams() {
  const p = { pageNum: pageNum.value, pageSize }
  const status = TAB_STATUS[activeTab.value]
  if (status) p.status = status
  return p
}

async function load() {
  loading.value = true
  error.value = false
  try {
    const data = await getApplyPage(buildParams())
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
    const data = await getApplyPage({ ...buildParams(), pageNum: next })
    list.value = list.value.concat(data?.list || [])
    pageNum.value = next
    total.value = data?.total || total.value
  } catch (err) {
    // 拦截器已提示
  } finally {
    loadingMore.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.list {
  padding: 12px 0 20px;
}

.apply-card {
  .ac-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
  }

  .ac-title {
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.4;
    flex: 1;
  }

  .ac-status {
    flex-shrink: 0;
    font-size: 11px;
    color: #646566;
    background: #f2f3f5;
    border-radius: 3px;
    padding: 1px 6px;

    &.picked {
      color: #fff;
      background: #6a5cff;
    }
  }

  .ac-no {
    font-size: 11px;
    color: #969799;
    font-family: Consolas, monospace;
    margin-top: 4px;
  }

  .ac-items {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-top: 10px;

    .item-tag {
      font-size: 11px;
      color: #6a5cff;
      background: #f0edff;
      border-radius: 3px;
      padding: 2px 7px;
    }
  }

  .ac-meta {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-top: 10px;
    font-size: 12px;
    color: #646566;

    .amount {
      font-size: 15px;
      color: #ff4d5e;
    }
  }

  .ac-line {
    font-size: 11.5px;
    color: #969799;
    margin-top: 6px;
    line-height: 1.6;

    &.reject {
      color: #ff4d5e;
    }
  }

  .ac-foot {
    font-size: 11px;
    color: #c8c9cc;
    margin-top: 8px;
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

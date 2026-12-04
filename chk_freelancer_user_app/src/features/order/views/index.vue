<template>
  <div>
    <!-- 订单详情子页 -->
    <OrderDetail v-if="view === 'detail'" :order-id="activeId" @back="backToList" @changed="reload" />

    <!-- 列表 -->
    <div v-else>
      <div class="page-head">
        <div class="title">我的订单</div>
        <div class="switch-row">
          <button class="seg" :class="{ on: mode === 'order' }" @click="mode = 'order'">我的订单</button>
          <button class="seg" :class="{ on: mode === 'apply' }" @click="mode = 'apply'">我的投递</button>
        </div>
      </div>

      <!-- 我的投递 -->
      <MyApplies v-if="mode === 'apply'" />

      <!-- 我的订单 -->
      <template v-else>
        <van-tabs v-model:active="activeTab" sticky @change="reload">
          <van-tab title="全部" />
          <van-tab title="待确认" />
          <van-tab title="创作中" />
          <van-tab title="待验收" />
          <van-tab title="返工" />
          <van-tab title="已结算" />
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
          <van-empty image="search" description="暂无订单">
            <div class="hint">
              <p>接单人视角的关键动作：</p>
              <ul>
                <li>48 小时内确认接单，超时订单自动取消</li>
                <li>按粒度交付（整批 / 按集 / 按区间）</li>
                <li>驳回后只重做被标记的镜头</li>
                <li>单元全过即解冻该段资金</li>
              </ul>
            </div>
          </van-empty>
        </div>

        <!-- 四态：normal -->
        <div v-else class="list">
          <div v-for="o in list" :key="o.id" class="card order-card" @click="openDetail(o)">
            <div class="oc-head">
              <div class="oc-title">{{ o.title }}</div>
              <span class="oc-status">{{ o.statusDesc || o.status }}</span>
            </div>
            <div class="oc-no">{{ o.orderNo }}</div>

            <div class="oc-shots">
              <span class="shot-total">{{ o.shotPassed ?? 0 }}/{{ o.shotTotal ?? 0 }} 镜通过</span>
              <span v-if="o.shotWaitDeliver" class="shot-warn">{{ o.shotWaitDeliver }} 镜待交付</span>
            </div>

            <div v-if="o.pendingTodo" class="oc-todo">{{ o.pendingTodo }}</div>

            <div class="oc-foot">
              <div class="amount">{{ money(o.totalAmount) }}</div>
              <div class="oc-sub">
                {{ o.deliverTypeDesc || '-' }} · {{ o.acceptGranularityDesc || '-' }}
              </div>
            </div>
          </div>

          <div class="more">
            <van-button v-if="pageNum < pages" block plain type="primary" round :loading="loadingMore" @click="loadMore">
              加载更多
            </van-button>
            <div v-else class="no-more">— 已显示全部 —</div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import OrderDetail from '@/features/order/views/detail.vue'
import MyApplies from '@/features/apply/views/my-applies.vue'
import { getOrderPage } from '@/features/order/api'
import { money } from '@/shared/format'

const TAB_STATUS = [
  '',
  'WAIT_CREATOR_CONFIRM',
  'CREATING',
  'WAIT_ACCEPT',
  'REWORKING',
  'SETTLED'
]

const mode = ref('order')
const view = ref('list')
const activeId = ref(null)

const route = useRoute()
const router = useRouter()

const activeTab = ref(0)
const loading = ref(false)
const loadingMore = ref(false)
const error = ref(false)
const list = ref([])
const pageNum = ref(1)
const pageSize = 10
const total = ref(0)

const pages = computed(() => Math.ceil(total.value / pageSize))

/**
 * 把当前打开的订单写进地址栏（?orderId=xx）。
 * 登录态过期跳登录时，拦截器会把当前完整地址作为 redirect 带回，
 * 重新登录后能直接恢复到这张订单的交付页，而不是丢回列表（B25）。
 */
function syncOrderQuery(id) {
  const query = { ...route.query }
  if (id) query.orderId = String(id)
  else delete query.orderId
  router.replace({ path: route.path, query })
}

function openDetail(o) {
  activeId.value = o.id
  view.value = 'detail'
  syncOrderQuery(o.id)
}

function backToList() {
  view.value = 'list'
  syncOrderQuery(null)
}

function buildParams() {
  const p = { pageNum: pageNum.value, pageSize }
  const status = TAB_STATUS[activeTab.value]
  if (status) p.status = status
  return p
}

async function load() {
  if (mode.value !== 'order') return
  loading.value = true
  error.value = false
  try {
    const data = await getOrderPage(buildParams())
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
    const data = await getOrderPage({ ...buildParams(), pageNum: next })
    list.value = list.value.concat(data?.list || [])
    pageNum.value = next
    total.value = data?.total || total.value
  } catch (err) {
    // 拦截器已提示
  } finally {
    loadingMore.value = false
  }
}

// 从详情返回时刷新列表（确认接单等动作后数据可能变化）
watch(view, (v, old) => {
  if (old === 'detail' && v === 'list') reload()
})

watch(mode, () => {
  if (mode.value === 'order') reload()
})

onMounted(() => {
  // 登录过期后带 redirect 回跳：?orderId=xx 直接进这张订单的详情/交付页
  const qid = route.query.orderId
  if (qid) {
    activeId.value = qid
    view.value = 'detail'
    return
  }
  load()
})
</script>

<style scoped lang="scss">
.page-head {
  padding: 18px 16px 10px;

  .title {
    font-size: 19px;
    font-weight: 600;
  }
}

.switch-row {
  display: flex;
  gap: 8px;
  margin-top: 12px;

  .seg {
    flex: 1;
    border: 1px solid #e5e0ff;
    background: #fff;
    color: #646566;
    border-radius: 999px;
    padding: 7px 0;
    font-size: 13px;

    &.on {
      background: #5b4be8;
      border-color: #5b4be8;
      color: #fff;
      font-weight: 600;
    }
  }
}

.list {
  padding: 12px 0 20px;
}

.order-card {
  cursor: pointer;

  .oc-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
  }

  .oc-title {
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.4;
    flex: 1;
  }

  .oc-status {
    flex-shrink: 0;
    font-size: 11px;
    color: #5b4be8;
    background: #f0edff;
    border-radius: 3px;
    padding: 1px 6px;
  }

  .oc-no {
    font-size: 11px;
    color: #969799;
    font-family: Consolas, monospace;
    margin-top: 4px;
  }

  .oc-shots {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 10px;
    padding: 8px 10px;
    background: #faf9ff;
    border-radius: 6px;
    font-size: 12px;

    .shot-total {
      font-weight: 600;
      color: #5b4be8;
    }

    .shot-warn {
      color: #ee0a24;
    }
  }

  .oc-todo {
    margin-top: 8px;
    font-size: 11.5px;
    color: #ad6800;
    background: #fffbe8;
    border-radius: 6px;
    padding: 6px 10px;
  }

  .oc-foot {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    margin-top: 10px;

    .amount {
      font-size: 15px;
      font-weight: 600;
      color: #ee0a24;
    }

    .oc-sub {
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

  ul {
    padding-left: 18px;
    margin: 6px 0;
  }
}
</style>

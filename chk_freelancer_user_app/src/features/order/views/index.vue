<template>
  <div>
    <!-- 订单详情子页 -->
    <OrderDetail v-if="view === 'detail'" :order-id="activeId" @back="backToList" @changed="reload" />

    <!-- 列表 -->
    <div v-else>
      <header class="ord-head">
        <h1 class="ord-title">我的订单</h1>
        <p class="ord-sub">接单、交付、验收与结算，都在这里</p>

        <div class="switch-row">
          <button class="seg" :class="{ on: mode === 'order' }" @click="mode = 'order'">我的订单</button>
          <button class="seg" :class="{ on: mode === 'apply' }" @click="mode = 'apply'">我的投递</button>
        </div>
      </header>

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
        <div v-if="loading" class="sk-list">
          <div v-for="n in 3" :key="n" class="sk-card">
            <i class="sk-line w30"></i>
            <i class="sk-line w70"></i>
            <i class="sk-block"></i>
            <i class="sk-line w50"></i>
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
          <van-empty image="search" description="暂无订单">
            <div class="hint">
              <p>接单人视角的关键动作</p>
              <ul>
                <li>48 小时内确认接单，超时订单自动取消</li>
                <li>按粒度交付（整批 / 按集 / 按区间）</li>
                <li>驳回后只重做被标记的素材</li>
                <li>单元全过即解冻该段资金</li>
              </ul>
            </div>
          </van-empty>
        </div>

        <!-- 四态：normal -->
        <div v-else class="list">
          <article
            v-for="(o, i) in list"
            :key="o.id"
            class="card order-card fl-press fl-rise"
            :style="{ animationDelay: Math.min(i, 6) * 35 + 'ms' }"
            @click="openDetail(o)"
          >
            <div class="oc-top">
              <span class="oc-status" :class="statusClass(o.status)">{{ o.statusDesc || o.status }}</span>
              <span class="oc-no">{{ o.orderNo }}</span>
            </div>

            <h3 class="oc-title">{{ o.title }}</h3>

            <div class="oc-progress">
              <div class="op-head">
                <span>{{ o.acceptGranularity === 'EPISODE' ? '集进度' : (o.progressTitle || ctProgressTitle(o)) }}</span>
                <b>{{ o.shotPassed ?? 0 }}<em>/{{ o.shotTotal ?? 0 }}</em></b>
              </div>
              <div class="op-bar">
                <i :style="{ width: progressOf(o) + '%' }"></i>
              </div>
              <div v-if="o.shotWaitDeliver" class="op-wait">{{ o.shotWaitDeliver }} {{ o.contentUnit || ctUnit(o) }}待交付</div>
            </div>

            <div v-if="o.pendingTodo" class="oc-todo" :class="{ done: isDone(o) }">
              <van-icon :name="isDone(o) ? 'passed' : 'clock-o'" />
              {{ o.pendingTodo }}
            </div>

            <div class="oc-foot">
              <div class="amount">
                <span class="amount-label">总价</span>
                <span class="amount-num">{{ priceShort(o.totalAmount) }}</span>
              </div>
              <div class="oc-sub">
                <span class="pill">{{ o.deliverTypeDesc || '-' }}</span>
                <span class="pill">{{ o.acceptGranularityDesc || '-' }}</span>
              </div>
            </div>

            <!-- CR5：订单完成后可直接评价雇主（点按钮不进入详情） -->
            <div v-if="canReview(o)" class="oc-review">
              <van-button size="small" round type="primary" plain @click.stop="openReview(o)">评价雇主</van-button>
            </div>
          </article>

          <div class="more">
            <van-button v-if="pageNum < pages" block plain type="primary" round :loading="loadingMore" @click="loadMore">
              加载更多
            </van-button>
            <div v-else class="no-more">— 已显示全部 —</div>
          </div>
        </div>
      </template>
    </div>

    <!-- CR5：评价雇主弹窗（列表直接打开，不必先进详情） -->
    <ReviewDialog v-model="reviewOpen" :order-id="reviewOrderId" @submitted="onReviewed" />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import OrderDetail from '@/features/order/views/detail.vue'
import MyApplies from '@/features/apply/views/my-applies.vue'
import ReviewDialog from '@/features/review/components/review-dialog.vue'
import { getOrderPage } from '@/features/order/api'
import { money } from '@/shared/format'
import { progressTitle as ctProgressTitle, contentUnit as ctUnit } from '@/features/demand/contentType'

/* ============ CR5：订单完成后评价雇主 ============ */

const reviewOpen = ref(false)
const reviewOrderId = ref(null)

const canReview = (o) => ['FINISHED', 'SETTLED'].includes(o.status)

function openReview(o) {
  reviewOrderId.value = o.id
  reviewOpen.value = true
}

function onReviewed() {
  // 评价不改变订单状态，列表无需重拉；保留回调便于后续加「已评价」角标
  reload()
}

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

/** 状态色：完成绿 / 进行中紫 / 待办橙 / 返工红 / 其他灰 */
function statusClass(status) {
  if (['FINISHED', 'SETTLED'].includes(status)) return 'st-done'
  if (['WAIT_CREATOR_CONFIRM', 'WAIT_ACCEPT'].includes(status)) return 'st-wait'
  if (status === 'REWORKING') return 'st-rework'
  if (status === 'CREATING') return 'st-doing'
  return 'st-off'
}

function isDone(o) {
  return ['FINISHED', 'SETTLED', 'CANCELED', 'CANCELLED'].includes(o.status)
}

/** 镜头通过比例（只做视觉进度条，数值以后端为准） */
function progressOf(o) {
  const totalShots = Number(o.shotTotal) || 0
  const passed = Number(o.shotPassed) || 0
  if (totalShots <= 0) return 0
  return Math.min(100, Math.round((passed / totalShots) * 100))
}

/** 金额展示去掉“.00”，卡片大号数字更干净 */
function priceShort(v) {
  return money(v).replace(/\.00$/, '')
}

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
.ord-head {
  padding: 18px var(--fl-gutter) 4px;

  .ord-title {
    margin: 0;
    font-size: 24px;
    font-weight: 700;
    letter-spacing: -0.5px;
    line-height: 1.25;
  }

  .ord-sub {
    margin: 5px 0 0;
    font-size: 11.5px;
    color: var(--fl-ink-3);
  }
}

.switch-row {
  display: flex;
  gap: 4px;
  margin-top: 14px;
  padding: 4px;
  border-radius: 999px;
  background: #eaeaf2;

  .seg {
    flex: 1;
    border: 0;
    background: transparent;
    color: var(--fl-ink-2);
    border-radius: 999px;
    padding: 8px 0;
    font-size: 13px;
    font-family: inherit;
    transition: background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;

    &.on {
      background: #fff;
      color: var(--fl-brand);
      font-weight: 600;
      box-shadow: 0 2px 8px rgba(24, 24, 39, 0.08);
    }
  }
}

.list {
  padding: 12px 0 20px;
}

.order-card {
  cursor: pointer;
  padding: 15px 16px 13px;

  .oc-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .oc-status {
    font-size: 10.5px;
    line-height: 1.6;
    padding: 2px 9px;
    border-radius: 999px;
    background: #f3f3f8;
    color: var(--fl-ink-3);

    &.st-done {
      background: #e9f8f0;
      color: #0e9f5b;
    }

    &.st-wait {
      background: #fff5e6;
      color: #c47a12;
    }

    &.st-rework {
      background: #fff0f1;
      color: var(--fl-danger);
    }

    &.st-doing {
      background: var(--fl-soft);
      color: var(--fl-brand);
    }
  }

  .oc-no {
    font-size: 10px;
    color: #b9b9c7;
    font-family: Consolas, monospace;
  }

  .oc-title {
    margin: 10px 0 0;
    font-size: 15.5px;
    font-weight: 600;
    line-height: 1.42;
    letter-spacing: -0.2px;
  }

  .oc-progress {
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 12px;
    background: var(--fl-soft-2);

    .op-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      font-size: 10.5px;
      color: var(--fl-ink-3);

      b {
        font-size: 15px;
        color: var(--fl-brand);
        font-weight: 700;
        font-variant-numeric: tabular-nums;

        em {
          font-style: normal;
          font-size: 11px;
          color: var(--fl-ink-3);
          font-weight: 500;
        }
      }
    }

    .op-bar {
      height: 6px;
      margin-top: 8px;
      border-radius: 999px;
      background: #e8e6f6;
      overflow: hidden;

      i {
        display: block;
        height: 100%;
        border-radius: 999px;
        background: var(--fl-grad-cta);
        transition: width 0.3s ease;
      }
    }

    .op-wait {
      margin-top: 6px;
      font-size: 10px;
      color: var(--fl-danger);
    }
  }

  .oc-todo {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 10px;
    font-size: 11px;
    line-height: 1.5;
    color: #c47a12;
    background: #fff8eb;
    border-radius: 9px;
    padding: 7px 10px;

    &.done {
      color: var(--fl-ink-3);
      background: #f6f6fa;
    }
  }

  .oc-foot {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 8px;
    margin-top: 12px;

    .amount {
      display: flex;
      align-items: baseline;
      gap: 4px;

      .amount-label {
        font-size: 10px;
        color: var(--fl-ink-3);
      }

      .amount-num {
        font-size: 18px;
        font-weight: 700;
        color: var(--fl-danger);
        letter-spacing: -0.4px;
        font-variant-numeric: tabular-nums;
      }
    }

    .oc-sub {
      display: flex;
      gap: 5px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
  }

  /* CR5：订单卡片上的评价入口 */
  .oc-review {
    display: flex;
    justify-content: flex-end;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px dashed #f0eefb;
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
  text-align: left;
  font-size: 12px;
  color: var(--fl-ink-3);
  line-height: 1.9;

  ul {
    padding-left: 18px;
    margin: 6px 0;
  }
}

/* 骨架屏 */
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
    height: 11px;
    border-radius: 6px;
    background: #f1f1f6;

    & + .sk-line {
      margin-top: 10px;
    }

    &.w30 {
      width: 30%;
    }

    &.w70 {
      width: 70%;
    }

    &.w50 {
      width: 50%;
    }
  }

  .sk-block {
    display: block;
    height: 48px;
    margin-top: 12px;
    border-radius: 12px;
    background: #f6f6fa;
  }
}
</style>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">接单申请</div>
        <div class="sub">审资格看四件事：作品是否对得上、历史信誉、产能能不能覆盖、报价是否合理</div>
      </div>
      <el-select
        v-model="demandId"
        placeholder="选择需求"
        style="width: 260px"
        filterable
        @change="reload"
      >
        <el-option v-for="d in demands" :key="d.id" :label="`${d.title}（${d.statusDesc}）`" :value="d.id" />
      </el-select>
    </div>

    <div class="stat-row" v-if="stat">
      <div class="stat-card">
        <div class="label">待审核</div>
        <div class="value warn">{{ stat.pending }}</div>
      </div>
      <div class="stat-card">
        <div class="label">已通过</div>
        <div class="value">{{ stat.passed }}</div>
      </div>
      <div class="stat-card">
        <div class="label">已中选</div>
        <div class="value ok">{{ stat.assigned }}</div>
      </div>
      <div class="stat-card">
        <div class="label">申请总数</div>
        <div class="value">{{ stat.total }}</div>
      </div>
    </div>

    <div v-loading="loading">
      <el-empty v-if="!list.length" description="该需求还没有接单申请" />

      <div v-for="a in list" :key="a.id" class="apply-card">
        <!-- 左：身份与作品 -->
        <div class="col identity">
          <div class="who">
            <el-avatar :size="38" class="avatar">{{ (a.nickname || '?').slice(0, 1) }}</el-avatar>
            <div>
              <div class="name">
                {{ a.nickname }}
                <el-tag size="small" effect="plain" :type="a.level === 'GOLD' ? 'warning' : 'info'">
                  {{ a.levelDesc }}
                </el-tag>
              </div>
              <div class="tags">{{ a.styleTags || '未填写画风' }}</div>
            </div>
          </div>

          <div class="works">
            <div v-for="w in (a.works || []).slice(0, 3)" :key="w.id" class="work" :title="w.title">
              <img v-if="w.coverUrl" :src="w.coverUrl" @error="hideImg" />
              <span v-else class="ph">{{ w.shotLevel || '图' }}</span>
            </div>
            <div v-if="!a.works?.length" class="no-work">未引用作品</div>
          </div>

          <div class="intro" v-if="a.applyIntro">{{ a.applyIntro }}</div>
        </div>

        <!-- 中：信誉与产能 -->
        <div class="col evidence">
          <div class="metric">
            <span>完成单</span><b>{{ a.finishedOrders || 0 }}</b>
          </div>
          <div class="metric">
            <span>一次通过率</span><b class="ok">{{ a.firstPassRate || 0 }}%</b>
          </div>
          <div class="metric">
            <span>返工率</span><b :class="a.reworkRate > 10 ? 'warn' : ''">{{ a.reworkRate || 0 }}%</b>
          </div>
          <div class="metric">
            <span>好评率</span><b>{{ a.goodReviewRate || 0 }}%</b>
          </div>

          <el-alert
            :type="a.capacityCovered ? 'success' : 'error'"
            :closable="false"
            show-icon
            class="mt10"
          >
            <template #title>
              <span class="cap">{{ a.capacityCovered ? '产能可覆盖' : '产能不足' }}</span>
              <div class="cap-tip">{{ a.capacityTip }}</div>
            </template>
          </el-alert>
        </div>

        <!-- 右：报价与操作 -->
        <div class="col price">
          <div class="amount">{{ money(a.totalAmount) }}</div>
          <div class="days">{{ a.deliveryDays }} 天 · {{ a.batchPlan || '未填分批计划' }}</div>

          <!-- B24：预算区间 vs 报价 醒目对比 -->
          <div v-if="comparePrice(a.totalAmount)" class="budget" :class="comparePrice(a.totalAmount).level">
            <div class="budget-head">
              <span>预算区间</span>
              <b class="mono">{{ money(budget.min) }}<i>–</i>{{ money(budget.max) }}</b>
            </div>
            <div class="budget-bar" title="黄=低于下限 · 绿=区间内 · 红=超上限">
              <span class="zone under"></span>
              <span class="zone in"></span>
              <span class="zone over"></span>
              <span class="pin" :style="{ left: comparePrice(a.totalAmount).pin + '%' }"></span>
            </div>
            <div class="budget-diff">
              <b class="pct">{{ comparePrice(a.totalAmount).pctText }}</b>
              <span class="txt">{{ comparePrice(a.totalAmount).label }}</span>
            </div>
            <div class="budget-note">差价 % 以预算中值 {{ money(budget.mid) }} 为基准</div>
          </div>

          <div class="items">
            <div v-for="it in a.items || []" :key="it.shotLevel" class="item">
              <!-- DEMA3-D2：按集成片明细等级为 EP，一集一价（每集单价 × 集数） -->
              <span v-if="it.shotLevel === 'EP'">整集 {{ it.quantity }} 集</span>
              <span v-else>{{ it.shotLevel }} {{ it.quantity }} 镜</span>
              <span class="mono">{{ money(it.unitPrice) }}/{{ it.shotLevel === 'EP' ? '集' : '镜' }}</span>
            </div>
          </div>

          <div class="flags">
            <el-tag v-if="a.withinBudget" size="small" type="success" effect="plain">在预算内</el-tag>
            <el-tag v-if="a.belowReference" size="small" type="warning" effect="plain">低于参考价</el-tag>
            <el-tag v-if="a.highRisk" size="small" type="danger" effect="plain">交期高风险</el-tag>
          </div>

          <div class="status-line">
            <el-tag size="small" :type="statusType(a.status)">{{ a.statusDesc }}</el-tag>
            <span class="time">{{ datetime(a.submitTime) }}</span>
          </div>

          <div class="actions">
            <template v-if="a.status === 'PENDING'">
              <el-button size="small" v-perm="'quote.approve'" @click="openReject(a)">不通过</el-button>
              <el-button
                size="small"
                type="primary"
                v-perm="'quote.approve'"
                @click="openAssign(a)"
              >
                通过并给单
              </el-button>
            </template>
            <template v-else-if="a.status === 'PASSED'">
              <el-button size="small" type="primary" v-perm="'quote.approve'" @click="openAssign(a)">
                给单给 TA
              </el-button>
            </template>
            <template v-else>
              <el-button size="small" text @click="openChat(a)">查看沟通</el-button>
            </template>
          </div>
        </div>
      </div>
    </div>

    <!-- 给单确认 -->
    <el-dialog v-model="assignVisible" title="确认给单并托管" width="560px">
      <div v-if="current" class="assign-dialog">
        <div class="line">
          <span>创作者</span>
          <b>{{ current.nickname }}（{{ current.levelDesc }}）</b>
        </div>
        <div class="line">
          <span>订单金额</span>
          <b class="amount">{{ money(current.totalAmount) }}</b>
        </div>
        <div class="line">
          <span>承诺交期</span>
          <b>{{ current.deliveryDays }} 天</b>
        </div>
        <div class="line">
          <span>验收粒度</span>
          <b>{{ current.demandShotSpec }}</b>
        </div>
        <div v-if="budget" class="line">
          <span>需求预算</span>
          <b class="mono">{{ money(budget.min) }} – {{ money(budget.max) }}</b>
        </div>
        <div v-if="assignCompare" class="line">
          <span>报价差异</span>
          <b :class="['cmp-text', assignCompare.level]">
            {{ assignCompare.pctText }} · {{ assignCompare.label }}
          </b>
        </div>

        <el-alert type="warning" :closable="false" show-icon class="mt12">
          <template #title>
            确认后 {{ money(current.totalAmount) }} 进入平台托管，订单进入「待创作者确认」；
            对方 48 小时内确认才正式成立，超时自动取消并全额退回。同需求其他申请将自动置为未中选。
          </template>
        </el-alert>
      </div>
      <template #footer>
        <el-button @click="assignVisible = false">再看看</el-button>
        <el-button type="primary" :loading="submitting" @click="doAssign">确认给单</el-button>
      </template>
    </el-dialog>

    <!-- 不通过 -->
    <el-dialog v-model="rejectVisible" title="不通过该申请" width="460px">
      <el-form label-width="90px">
        <el-form-item label="原因" required>
          <el-select v-model="rejectForm.rejectType" style="width: 100%">
            <el-option label="画风不符" value="画风不符" />
            <el-option label="信誉不足" value="信誉不足" />
            <el-option label="产能不足" value="产能不足" />
            <el-option label="报价过高" value="报价过高" />
            <el-option label="其他" value="其他" />
          </el-select>
        </el-form-item>
        <el-form-item label="补充说明">
          <el-input v-model="rejectForm.rejectReason" type="textarea" :rows="3" placeholder="会同步给对方" />
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" :title="'不通过不会影响对方信誉，也不会展示给其他企业'" />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="doReject">确认</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getApplyPage, getApplyStat, auditApply, assignApply } from '@/features/apply/api'
import { getDemandPage } from '@/features/demand/api'
import { money, datetime } from '@/utils/format'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const submitting = ref(false)
const list = ref([])
const stat = ref(null)
const demands = ref([])
// tinyid 19 位 id 超过 JS 安全整数，必须保持字符串（Number() 会丢精度导致查不到申请）
const demandId = ref(route.query.demandId || null)

const assignVisible = ref(false)
const rejectVisible = ref(false)
const current = ref(null)
const rejectForm = reactive({ rejectType: '画风不符', rejectReason: '' })

/** B24：当前选中需求的预算区间（取需求列表里已带的 budgetMin/budgetMax，不新增接口） */
const budget = computed(() => {
  const d = demands.value.find((x) => String(x.id) === String(demandId.value))
  if (!d) return null
  const min = Number(d.budgetMin)
  const max = Number(d.budgetMax)
  if (Number.isNaN(min) || Number.isNaN(max) || max <= 0) return null
  return { min, max, mid: (min + max) / 2 }
})

/**
 * B24：报价 vs 预算区间
 * - level：over（超上限，红）/ under（低于下限，黄）/ in（区间内，绿）
 * - pctText：差价百分比，基准为预算中值（±N%）
 * - pin：对比条上的位置百分比（0~100），区间内按比例落在中段，超/低则贴边并保持可见
 */
function comparePrice(amount) {
  const b = budget.value
  const z = Number(amount)
  if (!b || Number.isNaN(z)) return null

  const pct = b.mid > 0 ? ((z - b.mid) / b.mid) * 100 : 0
  const sign = pct > 0.05 ? '+' : pct < -0.05 ? '−' : '±'
  const pctText = `${sign}${Math.abs(pct).toFixed(1)}%`

  let level = 'in'
  let label = '在预算区间内'
  let pin = 50
  if (z > b.max) {
    level = 'over'
    label = `超预算上限 ${money(z - b.max)}`
    pin = 82 + Math.min(14, ((z - b.max) / b.max) * 30)
  } else if (z < b.min) {
    level = 'under'
    label = `低于预算下限 ${money(b.min - z)}`
    pin = 18 - Math.min(14, ((b.min - z) / b.max) * 30)
  } else {
    const span = b.max - b.min
    pin = span > 0 ? 18 + ((z - b.min) / span) * 64 : 50
  }
  return { pct, pctText, level, label, pin }
}

/** 给单确认弹窗里的同一套对比 */
const assignCompare = computed(() => (current.value ? comparePrice(current.value.totalAmount) : null))

function statusType(s) {
  return { PENDING: 'warning', PASSED: 'primary', REJECTED: 'info', ASSIGNED: 'success' }[s] || 'info'
}

function hideImg(e) {
  e.target.style.visibility = 'hidden'
}

function openAssign(a) {
  current.value = a
  assignVisible.value = true
}

async function doAssign() {
  submitting.value = true
  try {
    const res = await assignApply({ applyId: current.value.id, escrow: true })
    ElMessage.success(`已给单，订单号 ${res.orderNo}，等待对方 48 小时内确认`)
    assignVisible.value = false
    router.push(`/order/detail/${res.orderId}`)
  } finally {
    submitting.value = false
  }
}

function openReject(a) {
  current.value = a
  rejectForm.rejectType = '画风不符'
  rejectForm.rejectReason = ''
  rejectVisible.value = true
}

async function doReject() {
  submitting.value = true
  try {
    await auditApply({
      applyId: current.value.id,
      pass: false,
      rejectType: rejectForm.rejectType,
      rejectReason: rejectForm.rejectReason
    })
    ElMessage.success('已通知对方未通过')
    rejectVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

function openChat(a) {
  router.push({ path: '/im', query: { creatorId: a.creatorId, demandId: a.demandId } })
}

async function load() {
  loading.value = true
  try {
    const data = await getApplyPage({ demandId: demandId.value, pageSize: 50 })
    list.value = data.list || []
    stat.value = await getApplyStat(demandId.value)
  } finally {
    loading.value = false
  }
}

function reload() {
  load()
}

onMounted(async () => {
  const d = await getDemandPage({ pageSize: 100 })
  demands.value = d.list || []
  if (!demandId.value && demands.value.length) {
    demandId.value = demands.value[0].id
  }
  load()
})
</script>

<style scoped lang="scss">
.apply-card {
  background: #fff;
  border: 1px solid #eef0f5;
  border-radius: 10px;
  padding: 16px 18px;
  margin-bottom: 12px;
  display: grid;
  grid-template-columns: 1.1fr 1fr 1fr;
  gap: 22px;

  &:hover {
    border-color: #d8d2fb;
    box-shadow: 0 2px 14px rgba(91, 75, 232, 0.06);
  }
}

.col {
  min-width: 0;
}

.identity {
  .who {
    display: flex;
    gap: 10px;
    align-items: center;

    .avatar {
      background: linear-gradient(135deg, #7a6bff, #5b4be8);
    }

    .name {
      font-size: 14px;
      font-weight: 600;
      display: flex;
      gap: 6px;
      align-items: center;
    }

    .tags {
      font-size: 11.5px;
      color: #a0a6b8;
      margin-top: 3px;
    }
  }

  .works {
    display: flex;
    gap: 7px;
    margin-top: 11px;

    .work {
      width: 74px;
      height: 58px;
      border-radius: 6px;
      overflow: hidden;
      background: #f2f3f8;
      display: grid;
      place-items: center;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .ph {
        font-size: 11px;
        color: #b6bccb;
      }
    }

    .no-work {
      font-size: 11.5px;
      color: #b6bccb;
    }
  }

  .intro {
    margin-top: 10px;
    font-size: 11.5px;
    color: #6b7280;
    line-height: 1.7;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}

.evidence {
  .metric {
    display: flex;
    justify-content: space-between;
    font-size: 12.5px;
    padding: 3.5px 0;

    span {
      color: #8d94a6;
    }

    b {
      font-family: Consolas, monospace;
    }

    .ok {
      color: #22a06b;
    }

    .warn {
      color: #e6a23c;
    }
  }

  .cap {
    font-size: 12.5px;
    font-weight: 600;
  }

  .cap-tip {
    font-size: 11px;
    color: #6b7280;
    margin-top: 2px;
  }
}

.price {
  .amount {
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.5px;
  }

  .days {
    font-size: 11.5px;
    color: #a0a6b8;
    margin: 2px 0 8px;
  }

  /* B24：预算区间 vs 报价 对比块 */
  .budget {
    margin: 0 0 8px;
    padding: 8px 10px;
    border-radius: 8px;
    background: #f7f8fc;
    border: 1px solid #eef0f5;

    &.over {
      background: #fef0f0;
      border-color: #fbdcdc;
    }

    &.under {
      background: #fdf6ec;
      border-color: #f8e6c8;
    }

    .budget-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      font-size: 11.5px;
      color: #8d94a6;

      b {
        font-size: 12.5px;
        color: #303133;

        i {
          font-style: normal;
          margin: 0 3px;
          color: #b6bccb;
        }
      }
    }

    .budget-bar {
      position: relative;
      display: flex;
      height: 6px;
      margin: 7px 0 6px;
      border-radius: 3px;
      overflow: hidden;

      .zone {
        height: 100%;

        &.under {
          width: 18%;
          background: #f7d9a8;
        }

        &.in {
          width: 64%;
          background: #b7e4cd;
        }

        &.over {
          width: 18%;
          background: #f6bcbc;
        }
      }

      .pin {
        position: absolute;
        top: -2px;
        width: 3px;
        height: 10px;
        border-radius: 2px;
        background: #22a06b;
        transform: translateX(-50%);
        box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.9);
      }
    }

    &.over .budget-bar .pin {
      background: #d93026;
    }

    &.under .budget-bar .pin {
      background: #e6a23c;
    }

    .budget-diff {
      display: flex;
      align-items: baseline;
      gap: 6px;
      flex-wrap: wrap;

      .pct {
        font-family: Consolas, monospace;
        font-size: 13px;
        font-weight: 600;
        color: #22a06b;
      }

      .txt {
        font-size: 11.5px;
        color: #6b7280;
      }
    }

    &.over .budget-diff {
      .pct,
      .txt {
        color: #d93026;
      }
    }

    &.under .budget-diff {
      .pct,
      .txt {
        color: #e6a23c;
      }
    }

    .budget-note {
      margin-top: 3px;
      font-size: 10.5px;
      color: #b6bccb;
    }
  }

  .items {
    font-size: 11.5px;
    color: #6b7280;

    .item {
      display: flex;
      justify-content: space-between;
      padding: 1.5px 0;
    }
  }

  .flags {
    margin-top: 8px;
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
  }

  .status-line {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;

    .time {
      font-size: 11px;
      color: #b6bccb;
    }
  }

  .actions {
    margin-top: 10px;
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
}

.mt10 {
  margin-top: 10px;
}

.mt12 {
  margin-top: 12px;
}

.assign-dialog {
  .line {
    display: flex;
    justify-content: space-between;
    padding: 7px 0;
    font-size: 13px;
    border-bottom: 1px dashed #f4f5f9;

    span {
      color: #8d94a6;
    }

    .amount {
      color: #5b4be8;
      font-size: 16px;
    }
  }
}

.stat-card .value.warn {
  color: #e6a23c;
}

.stat-card .value.ok {
  color: #22a06b;
}

/* B24：给单弹窗里的报价差异着色 */
.cmp-text {
  &.over {
    color: #d93026;
  }

  &.under {
    color: #e6a23c;
  }

  &.in {
    color: #22a06b;
  }
}

/* B24：窄屏（移动端）单列堆叠，避免对比块横向溢出 */
@media (max-width: 960px) {
  .apply-card {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .price .budget .budget-head {
    flex-wrap: wrap;
  }
}
</style>

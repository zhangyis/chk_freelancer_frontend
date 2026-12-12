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

    <div v-loading="loading" class="apply-list">
      <el-empty v-if="!list.length" description="该需求还没有接单申请" />

      <!-- DEMA10：一张申请卡 = ①申请人信息 ②信誉与交付数据 ③近期交付记录 + 右侧报价与操作 -->
      <div v-for="a in list" :key="a.id" class="apply-card" :class="{ risk: a.blacklisted }">
        <div class="main">
          <!-- ① 申请人信息 -->
          <div class="block who-block">
            <el-avatar :size="46" class="avatar">{{ (a.nickname || '?').slice(0, 1) }}</el-avatar>
            <div class="who-main">
              <div class="name-row">
                <span class="name">{{ a.nickname || '未命名创作者' }}</span>
                <el-tag size="small" effect="plain" :type="a.level === 'GOLD' ? 'warning' : 'info'">
                  {{ a.levelDesc }}
                </el-tag>
                <el-tag
                  size="small"
                  effect="light"
                  :type="realNameType(a.realNameStatus)"
                  class="rn-tag"
                >
                  {{ a.realNameStatusDesc || '未实名' }}
                </el-tag>
              </div>
              <div class="tags">
                擅长题材：{{ a.styleTags || '未填写' }}
                <i v-if="(a.works || []).length">· 引用作品 {{ (a.works || []).length }} 件</i>
              </div>
              <div class="intro" v-if="a.intro || a.applyIntro">
                {{ a.intro || a.applyIntro }}
              </div>
            </div>
            <div class="credit">
              <div class="credit-num">{{ a.creditScore ?? '-' }}</div>
              <div class="credit-label">信用分</div>
            </div>
          </div>

          <!-- ② 信誉与交付数据 -->
          <div class="block data-block">
            <div class="block-title">
              信誉与交付数据
              <span class="block-sub">数据来自真实订单与评价</span>
            </div>

            <div class="metric-grid">
              <div class="m">
                <span class="k">完成单</span>
                <b class="v">{{ a.finishedOrders || 0 }}</b>
              </div>
              <div class="m">
                <span class="k">一次通过率</span>
                <b class="v ok">{{ pct(a.firstPassRate) }}</b>
              </div>
              <div class="m">
                <span class="k">返工率</span>
                <b class="v" :class="{ warn: Number(a.reworkRate) > 10 }">{{ pct(a.reworkRate) }}</b>
              </div>
              <div class="m">
                <span class="k">好评率</span>
                <b class="v">{{ pct(a.goodReviewRate) }}</b>
              </div>
              <div class="m">
                <span class="k">评价均分</span>
                <b class="v" :class="{ dim: !a.reviewCount }">{{ ratingText(a) }}</b>
                <span class="x">{{ a.reviewCount || 0 }} 条</span>
              </div>
              <div class="m">
                <span class="k">准时交付率</span>
                <b
                  class="v"
                  :class="{
                    danger: Number(a.onTimeDeliverRate) < 60 && (a.finishedOrders || 0) >= 3,
                    ok: Number(a.onTimeDeliverRate) >= 80
                  }"
                >
                  {{ pct(a.onTimeDeliverRate) }}
                </b>
              </div>
              <div class="m">
                <span class="k">近 30 天完成</span>
                <b class="v">{{ a.recent30DayOrders || 0 }} 单</b>
              </div>
              <div class="m">
                <span class="k">争议次数</span>
                <b class="v" :class="{ danger: (a.disputeCount || 0) > 0 }">
                  {{ a.disputeCount || 0 }} 次
                </b>
              </div>
            </div>

            <!-- 黑名单 / 高风险：红色警示条 -->
            <div v-if="a.blacklisted" class="risk-bar">
              <span class="chip">黑名单</span>
              <span class="risk-txt">该账号已被平台拉黑：{{ a.blacklistReason || '原因未记录' }}，建议不给单</span>
            </div>
            <div v-else-if="a.riskTip" class="risk-bar soft">
              <span class="chip">高风险</span>
              <span class="risk-txt">{{ a.riskTip }}</span>
            </div>

            <!-- 产能可覆盖（保留） -->
            <div class="cap-line" :class="a.capacityCovered ? 'ok' : 'bad'">
              <span class="cap-title">{{ a.capacityCovered ? '产能可覆盖' : '产能不足' }}</span>
              <span class="cap-tip">{{ a.capacityTip }}</span>
            </div>
          </div>

          <!-- ③ 近期交付记录 -->
          <div class="block recent-block">
            <div class="block-title">
              近期交付记录
              <span class="block-sub">最近 5 条已交付订单</span>
            </div>
            <div v-if="(a.recentOrders || []).length" class="recent-scroll">
              <table class="recent-table">
                <thead>
                  <tr>
                    <th>需求标题</th>
                    <th class="num">金额</th>
                    <th>完成时间</th>
                    <th>验收结果</th>
                    <th>准时</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="o in a.recentOrders" :key="o.orderId">
                    <td class="t-title" data-label="需求">
                      <div class="ellipsis" :title="o.title">{{ o.title }}</div>
                      <div class="sub mono">{{ o.orderNo }}</div>
                    </td>
                    <td class="num mono" data-label="金额">{{ money(o.amount) }}</td>
                    <td class="mono time" data-label="完成时间">{{ datetime(o.finishTime) }}</td>
                    <td data-label="验收结果">
                      <span class="acc" :class="o.reworkCount > 0 ? 'rw' : 'pass'">{{ o.acceptResult }}</span>
                    </td>
                    <td data-label="是否准时">
                      <span class="ontime" :class="o.onTime ? 'yes' : 'no'">{{ o.onTime ? '准时' : '超期' }}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-else class="recent-empty">暂无交付记录（新创作者，建议结合作品判断）</div>
          </div>
        </div>

        <!-- 右侧：报价与操作（保留原全部要素，操作按钮固定不被挤压） -->
        <div class="side">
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

          <!-- 报价明细 -->
          <div class="items">
            <div v-for="it in a.items || []" :key="it.shotLevel" class="item">
              <!-- DEMA3-D2：按集成片明细等级为 EP，一集一价（每集单价 × 集数） -->
              <span v-if="it.shotLevel === 'EP'">整集 {{ it.quantity }} 集</span>
              <span v-else>{{ it.shotLevel }} {{ it.quantity }} 镜</span>
              <span class="mono">{{ money(it.unitPrice) }}/{{ it.shotLevel === 'EP' ? '集' : '镜' }}</span>
            </div>
          </div>

          <!-- 引用作品缩略图（保留） -->
          <div class="works">
            <div v-for="w in (a.works || []).slice(0, 3)" :key="w.id" class="work" :title="w.title">
              <img v-if="w.coverUrl" :src="w.coverUrl" @error="hideImg" />
              <span v-else class="ph">{{ w.shotLevel || '图' }}</span>
            </div>
            <div v-if="!a.works?.length" class="no-work">未引用作品</div>
          </div>

          <div class="flags">
            <el-tag v-if="a.withinBudget" size="small" type="success" effect="plain">在预算内</el-tag>
            <el-tag v-if="a.belowReference" size="small" type="warning" effect="plain">低于参考价</el-tag>
            <el-tag v-if="a.highRisk" size="small" type="danger" effect="plain">交期高风险</el-tag>
            <el-tag v-if="a.blacklisted" size="small" type="danger" effect="dark">黑名单</el-tag>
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

        <!-- DEMA10：给单前把信誉关键指标再确认一次 -->
        <div class="line">
          <span>信誉速览</span>
          <b class="credit-brief">
            信用分 {{ current.creditScore ?? '-' }} · 完成 {{ current.finishedOrders || 0 }} 单 ·
            准时 {{ pct(current.onTimeDeliverRate) }} · 评价 {{ ratingText(current) }}（{{ current.reviewCount || 0 }} 条）
          </b>
        </div>

        <el-alert v-if="current.blacklisted" type="error" :closable="false" show-icon class="mt12">
          <template #title>
            该账号在平台黑名单中：{{ current.blacklistReason || '原因未记录' }}。给单后不可撤销，请确认已了解风险。
          </template>
        </el-alert>

        <!-- 给单即需求方电子签署《服务协议》（合同先于履约） -->
        <el-divider content-position="left">电子签署《服务协议》（给单即签署）</el-divider>
        <el-form label-width="90px" class="assign-sign-form">
          <el-form-item label="签署人" required>
            <el-input v-model="assignForm.signName" maxlength="32" placeholder="需求方签署人姓名" />
          </el-form-item>
          <el-form-item label="手机号">
            <el-input v-model="assignForm.signPhone" maxlength="11" placeholder="仅用于签署存证" />
          </el-form-item>
          <el-form-item>
            <el-checkbox v-model="assignForm.agreed">
              我已阅读并同意《服务协议》全部条款，确认电子签署（含时间戳与 IP 存证）
            </el-checkbox>
          </el-form-item>
        </el-form>

        <el-alert type="warning" :closable="false" show-icon class="mt12">
          <template #title>
            确认后 {{ money(current.totalAmount) }} 进入平台托管，订单进入「待创作者确认」；
            对方须先签署《服务协议》才能确认接单，48 小时内确认才正式成立，超时自动取消并全额退回。同需求其他申请将自动置为未中选。
          </template>
        </el-alert>
      </div>
      <template #footer>
        <el-button @click="assignVisible = false">再看看</el-button>
        <el-button
          type="primary"
          :loading="submitting"
          :disabled="!assignForm.agreed || !assignForm.signName.trim()"
          @click="doAssign"
        >确认给单并签署</el-button>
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

/** DEMA10：百分比展示（后端 *Rate 已是 0-100 的数值，不能再乘 100） */
function pct(v) {
  if (v === null || v === undefined || v === '') return '—'
  const n = Number(v)
  if (Number.isNaN(n)) return '—'
  return `${n.toFixed(1)}%`
}

/** DEMA10：评价均分（无评价给「—」，不伪造 0 分） */
function ratingText(a) {
  if (!a || !a.reviewCount) return '—'
  const n = Number(a.avgRating || 0)
  return n.toFixed(1)
}

/** DEMA10：实名认证标类型 */
function realNameType(status) {
  if (status === 'PASSED') return 'success'
  if (status === 'PENDING') return 'warning'
  return 'danger'
}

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

  const pctVal = b.mid > 0 ? ((z - b.mid) / b.mid) * 100 : 0
  const sign = pctVal > 0.05 ? '+' : pctVal < -0.05 ? '−' : '±'
  const pctText = `${sign}${Math.abs(pctVal).toFixed(1)}%`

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
  return { pct: pctVal, pctText, level, label, pin }
}

/** 给单确认弹窗里的同一套对比 */
const assignCompare = computed(() => (current.value ? comparePrice(current.value.totalAmount) : null))

function statusType(s) {
  return { PENDING: 'warning', PASSED: 'primary', REJECTED: 'info', ASSIGNED: 'success' }[s] || 'info'
}

function hideImg(e) {
  e.target.style.visibility = 'hidden'
}

const assignForm = reactive({ agreed: false, signName: '', signPhone: '' })

function openAssign(a) {
  current.value = a
  assignForm.agreed = false
  assignForm.signName = ''
  assignForm.signPhone = ''
  assignVisible.value = true
}

async function doAssign() {
  submitting.value = true
  try {
    if (!assignForm.agreed || !assignForm.signName.trim()) {
      ElMessage.warning('请勾选并签署《服务协议》后再给单')
      return
    }
    const res = await assignApply({
      applyId: current.value.id,
      escrow: true,
      agreed: true,
      signName: assignForm.signName.trim(),
      signPhone: assignForm.signPhone.trim()
    })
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
/* DEMA10：一张卡 = 左侧三层（申请人 / 信誉数据 / 近期交付）+ 右侧报价与操作 */
/* 用容器查询而不是视口断点：B 端左侧固定 216px 侧栏，窄屏时「视口宽 ≠ 卡片可用宽」 */
.apply-list {
  container-type: inline-size;
}

.apply-card {
  background: #fff;
  border: 1px solid #eef0f5;
  border-radius: 10px;
  padding: 14px 16px;
  margin-bottom: 12px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 288px;
  gap: 18px;
  align-items: start;

  &:hover {
    border-color: #d8d2fb;
    box-shadow: 0 2px 14px rgba(91, 75, 232, 0.06);
  }

  &.risk {
    border-color: #f6bcbc;
    box-shadow: inset 3px 0 0 #e04b4b;
  }
}

.main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.block {
  border: 1px solid #f2f3f8;
  border-radius: 8px;
  padding: 10px 12px;
  background: #fdfdff;
}

.block-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #1f2430;
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;

  .block-sub {
    font-size: 11px;
    font-weight: 400;
    color: #a0a6b8;
  }
}

/* ① 申请人信息 */
.who-block {
  display: flex;
  gap: 12px;
  align-items: flex-start;

  .avatar {
    flex: 0 0 auto;
    background: linear-gradient(135deg, #7a6bff, #5b4be8);
    font-size: 17px;
  }

  .who-main {
    min-width: 0;
    flex: 1 1 auto;
  }

  .name-row {
    display: flex;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;

    .name {
      font-size: 15px;
      font-weight: 600;
      color: #1f2430;
    }
  }

  .tags {
    font-size: 11.5px;
    color: #8d94a6;
    margin-top: 4px;

    i {
      font-style: normal;
      color: #b6bccb;
    }
  }

  .intro {
    margin-top: 6px;
    font-size: 11.5px;
    color: #6b7280;
    line-height: 1.65;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .credit {
    flex: 0 0 auto;
    text-align: center;
    padding: 2px 12px;
    border-left: 1px dashed #eef0f5;

    .credit-num {
      font-size: 30px;
      font-weight: 700;
      line-height: 1.1;
      letter-spacing: -1px;
      color: #5b4be8;
      font-family: Consolas, monospace;
    }

    .credit-label {
      font-size: 10.5px;
      color: #a0a6b8;
      margin-top: 2px;
    }
  }
}

/* ② 信誉与交付数据 */
.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px 10px;
}

.m {
  background: #fff;
  border: 1px solid #f2f3f8;
  border-radius: 6px;
  padding: 6px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  .k {
    font-size: 11px;
    color: #8d94a6;
  }

  .v {
    font-size: 15px;
    font-weight: 600;
    font-family: Consolas, monospace;
    color: #1f2430;
    line-height: 1.2;

    &.ok {
      color: #22a06b;
    }

    &.warn {
      color: #e6a23c;
    }

    &.danger {
      color: #e04b4b;
    }

    &.dim {
      color: #b6bccb;
    }
  }

  .x {
    font-size: 10.5px;
    color: #b6bccb;
  }
}

/* 黑名单 / 高风险红色警示条 */
.risk-bar {
  margin-top: 9px;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 6px;
  background: #fdecec;
  border: 1px solid #f6bcbc;

  .chip {
    flex: 0 0 auto;
    font-size: 10.5px;
    font-weight: 600;
    color: #fff;
    background: #e04b4b;
    border-radius: 4px;
    padding: 1px 6px;
    margin-top: 1px;
  }

  .risk-txt {
    font-size: 11.5px;
    color: #a52a2a;
    line-height: 1.6;
  }

  &.soft {
    background: #fdf6ec;
    border-color: #f8e6c8;

    .chip {
      background: #e6a23c;
    }

    .risk-txt {
      color: #a06a1b;
    }
  }
}

.cap-line {
  margin-top: 9px;
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 11.5px;

  .cap-title {
    font-weight: 600;
  }

  .cap-tip {
    color: #8d94a6;
  }

  &.ok .cap-title {
    color: #22a06b;
  }

  &.bad .cap-title {
    color: #e04b4b;
  }
}

/* ③ 近期交付记录 */
.recent-scroll {
  overflow-x: auto;
}

.recent-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11.5px;

  th {
    text-align: left;
    font-weight: 500;
    color: #8d94a6;
    background: #f7f8fc;
    padding: 6px 8px;
    white-space: nowrap;
  }

  td {
    padding: 6px 8px;
    border-top: 1px solid #f4f5f9;
    color: #303133;
    vertical-align: middle;
  }

  .num {
    text-align: right;
    white-space: nowrap;
  }

  .t-title {
    max-width: 220px;

    .ellipsis {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .sub {
      font-size: 10.5px;
      color: #b6bccb;
      margin-top: 1px;
    }
  }

  .time {
    white-space: nowrap;
    color: #6b7280;
  }

  .acc {
    font-weight: 600;

    &.pass {
      color: #22a06b;
    }

    &.rw {
      color: #e6a23c;
    }
  }

  .ontime {
    font-weight: 600;

    &.yes {
      color: #22a06b;
    }

    &.no {
      color: #e04b4b;
    }
  }
}

.recent-empty {
  font-size: 11.5px;
  color: #b6bccb;
  padding: 10px 2px;
}

/* 右侧：报价与操作 */
.side {
  border-left: 1px solid #f4f5f9;
  padding-left: 16px;
  min-width: 0;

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
          margin: 0 4px;
          color: #8d94a6;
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

  .works {
    display: flex;
    gap: 7px;
    margin-top: 9px;

    .work {
      width: 62px;
      height: 48px;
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
      font-size: 11px;
      color: #b6bccb;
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

  /* 操作按钮不换行挤压：宽度不足时整体下移而不是被压扁 */
  .actions {
    margin-top: 10px;
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    flex-wrap: wrap;
  }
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
    gap: 12px;

    span {
      color: #8d94a6;
      flex: 0 0 auto;
    }

    .amount {
      color: #5b4be8;
      font-size: 16px;
    }

    .credit-brief {
      text-align: right;
      font-weight: 500;
      color: #303133;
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

/* DEMA10：容器窄于 900px（含 216px 侧栏后的真实可用宽）→ 右侧报价整行下移 */
@container (max-width: 900px) {
  .apply-card {
    grid-template-columns: 1fr;
    gap: 12px;
  }

  .side {
    border-left: none;
    border-top: 1px dashed #eef0f5;
    padding-left: 0;
    padding-top: 12px;
  }

  .recent-table {
    min-width: 500px;
  }
}

/* DEMA10：容器窄于 560px（内容区 ≈430px 级）→ 指标两列、头像行换行、按钮整行等分 */
@container (max-width: 560px) {
  .apply-card {
    padding: 12px;
  }

  .who-block {
    flex-wrap: wrap;

    .credit {
      border-left: none;
      border-top: 1px dashed #eef0f5;
      padding: 6px 0 0;
      width: 100%;
      display: flex;
      align-items: baseline;
      gap: 8px;
      text-align: left;

      .credit-num {
        font-size: 26px;
      }

      .credit-label {
        margin-top: 0;
      }
    }
  }

  .metric-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  /* 极窄容器：表格改「每条一卡」的键值行，避免横向裁切看不清 */
  .recent-table {
    min-width: 0;

    thead {
      display: none;
    }

    tr {
      display: block;
      padding: 7px 0;
      border-top: 1px solid #f4f5f9;
    }

    td {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      padding: 2px 0;
      border: none;

      &::before {
        content: attr(data-label);
        color: #8d94a6;
        font-size: 11px;
        flex: 0 0 auto;
      }
    }

    td.t-title {
      display: block;
      max-width: none;
      padding-bottom: 4px;

      &::before {
        content: none;
      }
    }

    .num {
      text-align: right;
    }
  }

  .side {
    .works .work {
      width: 72px;
      height: 56px;
    }

    .actions {
      justify-content: stretch;

      :deep(.el-button) {
        flex: 1 1 0;
        min-width: 0;
      }
    }
  }
}

</style>

<template>
  <div class="page" v-loading="loading">
    <div class="page-header">
      <div>
        <div class="title">
          我的信用
          <el-tag :color="lv.color" effect="dark" class="lv-tag" style="border: none">{{ lv.level }} {{ lv.text }}</el-tag>
        </div>
        <div class="sub">
          动态信用 = 资质认证 + 真实交易 + 口碑评价｜初始 100 分，分数 0-100 兜底，等级由分数派生，成长值只增不减
        </div>
        <div class="sub tip">
          创作者会在接单前查看你的信用：等级、合作订单数、评价均分与认证标识；结算逾期、争议判责、违规处罚都会扣分
        </div>
      </div>
      <div>
        <el-button :loading="loading" @click="load">刷新</el-button>
      </div>
    </div>

    <!-- 概览 -->
    <div class="page-card hero-card">
      <div class="hero-left">
        <div class="score-ring" :style="{ '--pct': scorePct + '%', '--clr': lv.color }">
          <div class="ring-inner">
            <b>{{ score }}</b>
            <span>信用分</span>
          </div>
        </div>
      </div>

      <div class="hero-mid">
        <div class="hm-title">
          {{ ent.entName || '我的企业' }}
          <el-tag v-if="ent.status === 'PASSED'" size="small" type="success" effect="plain">企业已认证</el-tag>
          <el-tag v-else size="small" type="warning" effect="plain">{{ ent.statusDesc || '未认证' }}</el-tag>
        </div>
        <div class="hm-sub">{{ lv.tip }}</div>

        <div class="hm-metrics">
          <div class="hm">
            <b>{{ growthText }}</b>
            <span>成长值</span>
          </div>
          <div class="hm">
            <b>{{ finishedOrders }}</b>
            <span>已完成订单</span>
          </div>
          <div class="hm">
            <b>{{ reviewAvgText }}</b>
            <span>评价均分</span>
          </div>
          <div class="hm">
            <b>{{ unrepliedCount }}</b>
            <span>待回复评价</span>
          </div>
        </div>
      </div>

      <div class="hero-right">
        <div class="cert-list">
          <div v-for="c in certs" :key="c.key" class="cert-item" :class="{ on: c.done }">
            <el-icon><component :is="c.done ? 'CircleCheck' : 'Warning'" /></el-icon>
            <span>{{ c.label }}</span>
          </div>
        </div>
        <div class="cert-tip">三项齐全即「资质认证齐全」，首次齐全 +5 分</div>
      </div>
    </div>

    <!-- 等级刻度 -->
    <div class="page-card">
      <div class="scale-head">
        <span class="sec-title">信用等级刻度</span>
        <span class="scale-tip">当前 {{ score }} 分 → {{ lv.level }} {{ lv.text }}（距离下一档还需 {{ nextGap }} 分）</span>
      </div>
      <div class="scale">
        <div
          v-for="t in thresholds"
          :key="t.level"
          class="sc-item"
          :class="{ active: t.level === lv.level }"
          :style="{ '--c': t.color }"
        >
          <div class="sc-badge">{{ t.level }}</div>
          <div class="sc-text">{{ t.text }}</div>
          <div class="sc-min">≥ {{ t.min }}</div>
        </div>
      </div>
    </div>

    <div class="page-card">
      <el-tabs v-model="tab">
        <!-- 涨跌明细（CR6：接自助接口，仅本企业） -->
        <el-tab-pane label="涨跌明细" name="log">
          <el-alert type="info" :closable="false" show-icon class="mb12">
            <template #title>
              信用变动由系统自动记账：订单完成 +1、创作者好评 +1、差评 -2、结算逾期 -5/-10、争议判责与违规处罚 -5/-10、认证齐全 +5、人工调整 ±
            </template>
          </el-alert>

          <el-form inline class="filter">
            <el-form-item label="来源">
              <el-select
                v-model="logQuery.source"
                clearable
                placeholder="全部来源"
                style="width: 160px"
                @change="searchLog(1)"
              >
                <el-option v-for="s in creditSources" :key="s.code" :label="s.text" :value="s.code" />
              </el-select>
            </el-form-item>
            <el-form-item label="关键字">
              <el-input
                v-model="logQuery.keyword"
                placeholder="变动原因 / 操作人"
                clearable
                style="width: 200px"
                @keyup.enter="searchLog(1)"
                @clear="searchLog(1)"
              />
            </el-form-item>
            <el-form-item label="时间">
              <el-date-picker
                v-model="logRange"
                type="daterange"
                value-format="YYYY-MM-DD"
                start-placeholder="开始日期"
                end-placeholder="结束日期"
                style="width: 250px"
                @change="searchLog(1)"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="searchLog(1)">查询</el-button>
              <el-button @click="resetLog">重置</el-button>
            </el-form-item>
          </el-form>

          <div class="log-summary">
            近 30 天：净变动
            <b :class="deltaClass(myCredit.change30d)">{{ deltaText(myCredit.change30d) }}</b>
            分（加分 <b class="delta-plus">{{ deltaText(myCredit.plus30d) }}</b> / 扣分
            <b class="delta-minus">{{ deltaText(myCredit.minus30d) }}</b>），共
            <b>{{ myCredit.count30d ?? 0 }}</b> 笔
          </div>

          <el-table v-loading="logLoading" :data="logs" border stripe>
            <el-table-column label="发生时间" width="165">
              <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
            </el-table-column>
            <el-table-column label="来源" width="130">
              <template #default="{ row }">{{ row.sourceText || row.source }}</template>
            </el-table-column>
            <el-table-column label="信用分" width="170" align="center">
              <template #default="{ row }">
                <b :class="deltaClass(row.delta)">{{ deltaText(row.delta) }}</b>
                <span class="sub-text">
                  {{ row.scoreBefore ?? '-' }} → {{ row.scoreAfter ?? '-' }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="成长值" width="120" align="center">
              <template #default="{ row }">
                <span v-if="Number(row.growthDelta) > 0" class="delta-plus">+{{ row.growthDelta }}</span>
                <span v-else class="sub-text">-</span>
                <div class="sub-text" v-if="row.growthAfter != null">累计 {{ row.growthAfter }}</div>
              </template>
            </el-table-column>
            <el-table-column label="变动原因" min-width="240" show-overflow-tooltip>
              <template #default="{ row }">{{ row.reason || '-' }}</template>
            </el-table-column>
            <el-table-column label="操作人" width="120">
              <template #default="{ row }">{{ row.operatorName || 'SYSTEM' }}</template>
            </el-table-column>
          </el-table>

          <el-empty v-if="!logLoading && !logs.length" description="暂无信用变动记录" />

          <div v-if="logs.length" class="pager">
            <el-pagination
              v-model:current-page="logQuery.pageNum"
              v-model:page-size="logQuery.pageSize"
              :total="logTotal"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next, jumper"
              @current-change="loadLog"
              @size-change="searchLog(1)"
            />
          </div>
        </el-tab-pane>

        <!-- 收到的评价 -->
        <el-tab-pane label="收到的评价" name="review">
          <el-form inline class="filter">
            <el-form-item label="关键字">
              <el-input
                v-model="reviewQuery.keyword"
                placeholder="订单号 / 订单标题"
                clearable
                style="width: 220px"
                @keyup.enter="searchReview(1)"
                @clear="searchReview(1)"
              />
            </el-form-item>
            <el-form-item>
              <el-switch v-model="reviewQuery.unreplied" active-text="只看未回复" @change="searchReview(1)" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="searchReview(1)">查询</el-button>
              <el-button @click="resetReview">重置</el-button>
            </el-form-item>
          </el-form>

          <el-table v-loading="reviewLoading" :data="reviews" border stripe>
            <el-table-column label="评价时间" width="165">
              <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
            </el-table-column>
            <el-table-column label="订单" min-width="200" show-overflow-tooltip>
              <template #default="{ row }">
                <div>{{ row.orderTitle || '-' }}</div>
                <div class="sub-text">{{ row.orderNo || '-' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="创作者" width="110">
              <template #default="{ row }">{{ row.creatorName || '-' }}</template>
            </el-table-column>
            <el-table-column label="五维" min-width="230">
              <template #default="{ row }">
                <div class="dim-line">需求清晰 {{ row.scoreClarity }} · 验收公正 {{ row.scoreJustice }} · 沟通 {{ row.scoreComm }}</div>
                <div class="dim-line">付款及时 {{ row.scorePayment }} · 配合度 {{ row.scoreCooperation }}</div>
              </template>
            </el-table-column>
            <el-table-column label="总分" width="90" align="center">
              <template #default="{ row }">
                <b class="total-score">{{ row.totalScore ?? '-' }}</b>
              </template>
            </el-table-column>
            <el-table-column label="标签 / 内容" min-width="230" show-overflow-tooltip>
              <template #default="{ row }">
                <div v-if="row.tags" class="tag-line">{{ row.tags }}</div>
                <div class="sub-text">{{ row.content || '（未填写文字）' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="我的回复" min-width="180" show-overflow-tooltip>
              <template #default="{ row }">
                <span v-if="row.reply">{{ row.reply }}</span>
                <el-tag v-else size="small" type="warning" effect="plain">未回复</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="100" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openReply(row)">{{ row.reply ? '修改回复' : '回复' }}</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination
              v-model:current-page="reviewQuery.pageNum"
              v-model:page-size="reviewQuery.pageSize"
              :total="reviewTotal"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next, jumper"
              @current-change="loadReview"
              @size-change="searchReview(1)"
            />
          </div>
        </el-tab-pane>

        <!-- 提升建议 -->
        <el-tab-pane label="提升建议" name="advice">
          <div class="advice-list">
            <div v-for="(a, i) in advices" :key="i" class="advice-item" :class="a.level">
              <div class="ai-icon">
                <el-icon><component :is="a.icon" /></el-icon>
              </div>
              <div class="ai-body">
                <div class="ai-title">{{ a.title }}</div>
                <div class="ai-desc">{{ a.desc }}</div>
              </div>
              <el-tag v-if="a.tag" size="small" :type="a.tagType || 'info'" effect="plain">{{ a.tag }}</el-tag>
            </div>
          </div>
          <div class="advice-note">
            规则口径：订单完成验收 +1 分 / +10 成长值（每月加分封顶 10）；创作者好评（≥4.5）+1 分 / +5 成长值；差评（&lt;3.0）−2 分；
            结算逾期 1-7 天 −5 分、超 7 天 −10 分；争议判责 −5~−10；违规处罚 −5/−10；黑名单直接置 D。
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- 回复对话框 -->
    <el-dialog v-model="replyVisible" title="回复创作者评价" width="520px" :close-on-click-modal="false">
      <div v-if="replyTarget" class="reply-target">
        <div class="rt-order">{{ replyTarget.orderTitle || '-' }} · {{ replyTarget.creatorName || '创作者' }}</div>
        <div class="rt-content">{{ replyTarget.content || '（创作者未填写文字）' }}</div>
      </div>
      <el-input
        v-model="replyText"
        type="textarea"
        :rows="4"
        maxlength="500"
        show-word-limit
        placeholder="回复会展示在创作者的评价下方，请说明改进措施或补充情况"
      />
      <template #footer>
        <el-button @click="replyVisible = false">取消</el-button>
        <el-button type="primary" :loading="replying" @click="submitReply">提交回复</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getEnterprise,
  getDashboard,
  getMyCredit,
  getCreditLogs,
  getReceivedReviews,
  replyReview,
  LEVEL_THRESHOLDS,
  CREDIT_SOURCES,
  levelOf,
  certItems,
  deltaClass,
  deltaText
} from '../api'
import { datetime } from '@/utils/format'

const loading = ref(false)
const ent = ref({})
const myCredit = ref({})
const finishedOrders = ref(0)
const tab = ref('log')

const thresholds = LEVEL_THRESHOLDS
const creditSources = CREDIT_SOURCES

/** 分数与等级：优先自取信用接口（CR6，与后台同源），取不到再退回企业资料 */
const score = computed(() => Number(myCredit.value.creditScore ?? ent.value.creditScore ?? 100))
const lv = computed(() => {
  const byServer = myCredit.value.level && thresholds.find((t) => t.level === myCredit.value.level)
  return byServer || levelOf(score.value)
})
const scorePct = computed(() => Math.min(100, Math.max(0, score.value)))

/** 认证清单：信用接口下发的三项为准（含对公账户判断），取不到退回企业资料 */
const certs = computed(() => {
  const list = myCredit.value.certs
  if (Array.isArray(list) && list.length) {
    return list.map((c) => ({ key: c.key, label: c.label, done: !!c.done }))
  }
  return certItems(ent.value)
})

/** 成长值：CR6 起由自助接口下发，不再占位 */
const growthText = computed(() => {
  const v = myCredit.value.growthValue ?? ent.value.growthValue
  return v != null ? v : '—'
})

/** 距离下一档还差多少分 */
const nextGap = computed(() => {
  const idx = thresholds.findIndex((t) => t.level === lv.value.level)
  if (idx <= 0) return '已到顶'
  return thresholds[idx - 1].min - score.value
})

/* ---------------------------------------------------------------- 涨跌明细（CR6） */

const logQuery = reactive({ pageNum: 1, pageSize: 10, source: '', keyword: '', startTime: '', endTime: '' })
const logRange = ref([])
const logs = ref([])
const logTotal = ref(0)
const logLoading = ref(false)

async function loadLog() {
  logLoading.value = true
  try {
    const [start, end] = logRange.value || []
    const data = await getCreditLogs({ ...logQuery, startTime: start || '', endTime: end || '' })
    logs.value = data?.list || data?.records || []
    logTotal.value = data?.total || 0
  } catch (e) {
    logs.value = []
    logTotal.value = 0
  } finally {
    logLoading.value = false
  }
}

function searchLog(page = 1) {
  logQuery.pageNum = page
  loadLog()
}

function resetLog() {
  Object.assign(logQuery, { pageNum: 1, source: '', keyword: '', startTime: '', endTime: '' })
  logRange.value = []
  loadLog()
}

/* ---------------------------------------------------------------- 评价 */

const reviewQuery = reactive({ pageNum: 1, pageSize: 10, keyword: '', unreplied: false })
const reviews = ref([])
const reviewTotal = ref(0)
const reviewLoading = ref(false)

const unrepliedCount = computed(() => reviews.value.filter((r) => !r.reply).length)

const reviewAvgText = computed(() => {
  const list = reviews.value.filter((r) => r.totalScore != null)
  if (!list.length) return '—'
  const sum = list.reduce((s, r) => s + Number(r.totalScore), 0)
  return (sum / list.length).toFixed(1)
})

async function loadReview() {
  reviewLoading.value = true
  try {
    const data = await getReceivedReviews({ ...reviewQuery })
    reviews.value = data?.list || data?.records || []
    reviewTotal.value = data?.total || 0
  } finally {
    reviewLoading.value = false
  }
}

function searchReview(page = 1) {
  reviewQuery.pageNum = page
  loadReview()
}

function resetReview() {
  Object.assign(reviewQuery, { pageNum: 1, keyword: '', unreplied: false })
  loadReview()
}

/* ---------------------------------------------------------------- 回复 */

const replyVisible = ref(false)
const replying = ref(false)
const replyTarget = ref(null)
const replyText = ref('')

function openReply(row) {
  replyTarget.value = row
  replyText.value = row.reply || ''
  replyVisible.value = true
}

async function submitReply() {
  if (!replyText.value.trim()) {
    ElMessage.warning('请填写回复内容')
    return
  }
  replying.value = true
  try {
    await replyReview({ reviewId: replyTarget.value.id, reply: replyText.value.trim() })
    ElMessage.success('回复已提交')
    replyVisible.value = false
    loadReview()
  } catch (e) {
    // 400 / 40901 由拦截器提示
  } finally {
    replying.value = false
  }
}

/* ---------------------------------------------------------------- 提升建议 */

const advices = computed(() => {
  const list = []
  const s = score.value

  if (s < 95) {
    list.push({
      level: 'main',
      icon: 'TrendCharts',
      title: `再涨 ${95 - s} 分可升到 A+ 优秀`,
      desc: '完成订单验收、拿到创作者好评都能加分；每月加分有封顶，稳定履约比短期冲刺更有效。',
      tag: `当前 ${s} 分`,
      tagType: 'warning'
    })
  } else {
    list.push({
      level: 'main',
      icon: 'Trophy',
      title: '已处于最高等级 A+（优秀），保持稳定履约即可',
      desc: 'A+ 是平台对雇主的最高评价，创作者在接单前会优先看到；注意按约结算，避免逾期扣分掉档。',
      tag: 'A+',
      tagType: 'success'
    })
  }

  if (certs.value.some((c) => !c.done)) {
    list.push({
      level: 'warn',
      icon: 'Postcard',
      title: '补全主体资质（信用代码 / 法人 / 对公账户）',
      desc: '三项齐全首次可 +5 分与 +20 成长值，同时对外展示「企业已认证」标识，提升创作者接单意愿。',
      tag: '待补全',
      tagType: 'warning'
    })
  }

  if (unrepliedCount.value > 0) {
    list.push({
      level: 'warn',
      icon: 'ChatDotSquare',
      title: `有 ${unrepliedCount.value} 条创作者评价待回复`,
      desc: '及时回复能体现合作态度，也是创作者判断雇主是否好沟通的重要依据。',
      tag: '待回复',
      tagType: 'warning'
    })
  }

  list.push({
    level: 'info',
    icon: 'Clock',
    title: '按约定时间结算，避免逾期扣分',
    desc: '结算逾期 1-7 天每次 −5 分，超 7 天 −10 分；这是雇主信用掉分最快的原因。',
    tag: '结算'
  })

  list.push({
    level: 'info',
    icon: 'DocumentChecked',
    title: '验收标准提前写清，减少争议',
    desc: '争议判责成立会 −5~−10 分；发布需求时写清交付清单、参考素材与驳回口径，能显著降低返工与争议。',
    tag: '验收'
  })

  return list
})

/* ---------------------------------------------------------------- 加载 */

async function load() {
  loading.value = true
  try {
    const [detail, dash, credit] = await Promise.all([
      getEnterprise().catch(() => null),
      getDashboard().catch(() => null),
      getMyCredit().catch(() => null)
    ])
    ent.value = detail || {}
    finishedOrders.value = dash?.finishedOrders ?? 0
    myCredit.value = credit || {}
    await Promise.all([loadLog(), loadReview()])
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.lv-tag {
  margin-left: 8px;
  color: #fff;
  font-weight: 600;
}

.sub-text {
  font-size: 12px;
  color: #909399;
  line-height: 1.4;
}

.mb12 {
  margin-bottom: 12px;
}

/* ---------------- 概览 ---------------- */
.hero-card {
  display: flex;
  gap: 24px;
  align-items: center;
}

.hero-left {
  flex-shrink: 0;
}

.score-ring {
  width: 118px;
  height: 118px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: conic-gradient(var(--clr) var(--pct), #f0f2f5 0);

  .ring-inner {
    width: 94px;
    height: 94px;
    border-radius: 50%;
    background: #fff;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;

    b {
      font-size: 28px;
      font-weight: 800;
      color: #303133;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }

    span {
      margin-top: 4px;
      font-size: 11px;
      color: #909399;
    }
  }
}

.hero-mid {
  flex: 1;
  min-width: 0;

  .hm-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 17px;
    font-weight: 600;
    color: #303133;
  }

  .hm-sub {
    margin-top: 6px;
    font-size: 12.5px;
    color: #606266;
  }
}

.hm-metrics {
  display: flex;
  margin-top: 14px;

  .hm {
    flex: 1;
    position: relative;

    & + .hm::before {
      content: '';
      position: absolute;
      left: 0;
      top: 4px;
      bottom: 4px;
      width: 1px;
      background: #f0f2f5;
    }

    b {
      display: block;
      font-size: 19px;
      font-weight: 700;
      color: #303133;
      font-variant-numeric: tabular-nums;
    }

    span {
      display: block;
      margin-top: 3px;
      font-size: 11.5px;
      color: #909399;
    }
  }
}

.hero-right {
  flex-shrink: 0;
  width: 210px;
  padding-left: 20px;
  border-left: 1px dashed #ebeef5;

  .cert-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .cert-item {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: #909399;

    &.on {
      color: #67c23a;
    }
  }

  .cert-tip {
    margin-top: 10px;
    font-size: 11px;
    color: #b1b3b8;
    line-height: 1.6;
  }
}

/* ---------------- 等级刻度 ---------------- */
.scale-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 14px;

  .sec-title {
    font-size: 14px;
    font-weight: 600;
    padding-left: 8px;
    border-left: 3px solid #6a5cff;
  }

  .scale-tip {
    font-size: 12px;
    color: #909399;
  }
}

.scale {
  display: flex;
  gap: 10px;

  .sc-item {
    flex: 1;
    text-align: center;
    padding: 12px 8px;
    border-radius: 10px;
    background: #fafafa;
    border: 1px solid #f0f2f5;
    transition: all 0.2s;

    .sc-badge {
      font-size: 18px;
      font-weight: 800;
      color: var(--c);
      line-height: 1;
    }

    .sc-text {
      margin-top: 6px;
      font-size: 12px;
      color: #606266;
    }

    .sc-min {
      margin-top: 3px;
      font-size: 11px;
      color: #b1b3b8;
    }

    &.active {
      background: #fff;
      border-color: var(--c);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
    }
  }
}

/* ---------------- 评价表 ---------------- */
.filter {
  margin-bottom: 4px;
}

/* 涨跌色：国内口径「涨红跌绿」 */
.delta-plus {
  color: #f56c6c;
  font-weight: 600;
}

.delta-minus {
  color: #0e9f5b;
  font-weight: 600;
}

.log-summary {
  margin: 0 0 10px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #f7f8fa;
  font-size: 12.5px;
  color: #606266;

  b {
    margin: 0 2px;
  }
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}

.dim-line {
  font-size: 12px;
  color: #606266;
  line-height: 1.5;
}

.tag-line {
  font-size: 12px;
  color: #6a5cff;
  margin-bottom: 2px;
}

.total-score {
  font-size: 15px;
  color: #e6a23c;
}

.empty-desc {
  font-size: 13px;
  color: #909399;
  line-height: 1.8;

  p {
    margin: 2px 0;
  }
}

/* ---------------- 建议 ---------------- */
.advice-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.advice-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 10px;
  background: #fafafa;
  border-left: 3px solid #dcdfe6;

  &.main {
    background: #f7f5ff;
    border-left-color: #6a5cff;
  }

  &.warn {
    background: #fff9f0;
    border-left-color: #e6a23c;
  }

  &.info {
    border-left-color: #909399;
  }

  .ai-icon {
    flex-shrink: 0;
    width: 30px;
    height: 30px;
    display: grid;
    place-items: center;
    border-radius: 8px;
    background: #fff;
    color: #6a5cff;
    font-size: 16px;
  }

  .ai-body {
    flex: 1;
    min-width: 0;

    .ai-title {
      font-size: 13.5px;
      font-weight: 600;
      color: #303133;
    }

    .ai-desc {
      margin-top: 4px;
      font-size: 12.5px;
      color: #606266;
      line-height: 1.7;
    }
  }
}

.advice-note {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 8px;
  background: #f7f8fa;
  font-size: 12px;
  color: #909399;
  line-height: 1.8;
}

/* ---------------- 回复 ---------------- */
.reply-target {
  margin-bottom: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #f7f8fa;

  .rt-order {
    font-size: 12.5px;
    font-weight: 600;
    color: #303133;
  }

  .rt-content {
    margin-top: 4px;
    font-size: 12.5px;
    color: #606266;
    line-height: 1.7;
  }
}
</style>

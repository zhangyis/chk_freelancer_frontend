<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">信誉分管理</div>
        <div class="sub">
          接单门槛 {{ options.applyMin ?? '-' }} 分 · 金牌 ≥ {{ options.goldMin ?? '-' }} · 白银 ≥
          {{ options.silverMin ?? '-' }} · 优质作品 +{{ options.goodWorkBonus ?? 0 }}/作品（审核通过满
          {{ options.goodWorkDays ?? '-' }} 天、互动 ≥ {{ options.goodWorkMinInteractions ?? '-' }} 分，每月上限
          {{ options.goodWorkCap ?? 0 }}）
        </div>
        <div class="sub tip">
          互动口径：{{ options.rewardFormula || '点赞×1 + 收藏×2 + 评论×3 + 浏览折算' }}；日批跑每天 04:20 自动执行（与下方按钮同一套逻辑，幂等）
        </div>
        <div class="sub tip">
          信誉恢复：{{ options.recoverFormula || '连续 30 天无有效违规 +1 分，每月最多 +2 分' }}；日批跑每天 04:30 自动执行，也可手动触发（幂等）
        </div>
      </div>
      <div class="head-actions">
        <el-button type="primary" @click="openAdjust()">手动调整</el-button>
        <el-button @click="runGoodWorkAction(true)">优质作品演练</el-button>
        <el-button @click="runGoodWorkAction(false)">优质作品加分</el-button>
        <el-button @click="recoverAction(true)">信誉恢复演练</el-button>
        <el-button @click="recoverAction(false)">信誉恢复</el-button>
        <el-button @click="syncLevelAction">等级同步</el-button>
      </div>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="创作者 ID">
          <el-input v-model="query.creatorId" placeholder="prv_creator.id" clearable style="width: 170px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item label="来源">
          <el-select v-model="query.source" placeholder="全部" clearable style="width: 150px" @change="search(1)">
            <el-option v-for="o in options.sources || []" :key="o.code" :label="o.name" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="时间">
          <el-date-picker
            v-model="range"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始"
            end-placeholder="结束"
            style="width: 240px"
            @change="search(1)"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="query.keyword" placeholder="备注关键字" clearable style="width: 170px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-result v-if="missed" icon="info" title="接口待实现">
        <template #sub-title>backend 9902 未响应 /api/backend/credit/page，请确认服务已启动。</template>
      </el-result>

      <template v-else>
        <el-table v-loading="loading" :data="rows" border stripe>
          <el-table-column label="发生时间" width="165">
            <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
          </el-table-column>
          <el-table-column label="创作者" min-width="150">
            <template #default="{ row }">
              <el-link type="primary" @click="openCreator(row.userId)">
                {{ row.creatorName || '创作者 ' + row.userId }}
              </el-link>
            </template>
          </el-table-column>
          <el-table-column label="变动" width="100" align="right">
            <template #default="{ row }">
              <span :class="DELTA_CLASS(row.changeScore)">{{ signed(row.changeScore) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="变动前 → 后" width="130" align="center">
            <template #default="{ row }">{{ row.beforeScore ?? '-' }} → {{ row.afterScore ?? '-' }}</template>
          </el-table-column>
          <el-table-column label="来源" width="120">
            <template #default="{ row }">
              <el-tag size="small" effect="plain">{{ row.sourceText || row.source }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" min-width="260" show-overflow-tooltip />
          <el-table-column label="操作" width="210" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openCreator(row.userId)">概览</el-button>
              <el-button link type="primary" @click="openAdjust(row.userId)">调整</el-button>
              <!-- 订单评价（REVIEW）流水：ref_id 存 ord_order.id，可直接跳订单详情；无 ref_id 则禁用并说明 -->
              <el-tooltip
                v-if="isReview(row)"
                :content="orderTooltip(row)"
                :disabled="canOpenOrder(row)"
                placement="top"
              >
                <span class="order-link">
                  <el-button link type="primary" :disabled="!canOpenOrder(row)" @click="openOrder(row)">
                    查看订单
                  </el-button>
                </span>
              </el-tooltip>
            </template>
          </el-table-column>
        </el-table>

        <div class="pager">
          <el-pagination
            v-model:current-page="query.pageNum"
            v-model:page-size="query.pageSize"
            :total="total"
            :page-sizes="[10, 20, 50]"
            layout="total, sizes, prev, pager, next, jumper"
            @current-change="load"
            @size-change="search(1)"
          />
        </div>
      </template>
    </div>

    <!-- 作者信誉概览 -->
    <el-drawer v-model="creatorDrawer" title="作者信誉概览" size="560px">
      <div v-loading="creatorLoading" class="drawer-body">
        <template v-if="creator.id">
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="创作者">{{ creator.nickname }}（{{ creator.id }}）</el-descriptions-item>
            <el-descriptions-item label="账号">{{ creator.accountId }}</el-descriptions-item>
            <el-descriptions-item label="信誉分">
              <span class="big-score">{{ creator.creditScore }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="等级">
              <el-tag effect="plain">{{ creator.levelText }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="接单资格">
              <el-tag :type="creator.canApply ? 'success' : 'danger'" effect="plain">
                {{ creator.canApply ? '可接单' : '受限' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="账号状态">{{ creator.statusText }}</el-descriptions-item>
            <el-descriptions-item label="本月加分">{{ signed(creator.monthPlus) }}</el-descriptions-item>
            <el-descriptions-item label="本月扣分">{{ signed(creator.monthMinus) }}</el-descriptions-item>
            <el-descriptions-item label="优质作品加分" :span="2">
              {{ creator.goodWorkPlusThisMonth ?? 0 }} / {{ creator.goodWorkCap ?? 0 }}（本月上限）
            </el-descriptions-item>
            <el-descriptions-item label="恶意举报扣分" :span="2">
              {{ creator.rejectMinusThisMonth ?? 0 }} / {{ creator.rejectCap ?? 0 }}（本月上限）
            </el-descriptions-item>
          </el-descriptions>

          <el-alert
            v-if="creator.applyBlockReason"
            :title="creator.applyBlockReason"
            type="warning"
            :closable="false"
            class="mt"
          />

          <div class="block">
            <div class="block-title">最近流水</div>
            <el-table :data="creator.recentLogs || []" border size="small">
              <el-table-column label="时间" width="150">
                <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
              </el-table-column>
              <el-table-column label="变动" width="80" align="right">
                <template #default="{ row }">
                  <span :class="DELTA_CLASS(row.changeScore)">{{ signed(row.changeScore) }}</span>
                </template>
              </el-table-column>
              <el-table-column prop="sourceText" label="来源" width="100" />
              <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip />
            </el-table>
          </div>

          <div class="block">
            <div class="block-title">申诉回滚 / 恶意举报</div>
            <el-form label-width="90px" size="small">
              <el-form-item label="原单据 ID">
                <el-input v-model="revokeForm.refId" placeholder="举报单 / 订单 ID（回滚扣分用）" />
              </el-form-item>
              <el-form-item label="回滚原因">
                <el-input v-model="revokeForm.remark" placeholder="如：申诉成立，撤销处罚" maxlength="100" show-word-limit />
              </el-form-item>
              <el-form-item>
                <el-button type="warning" :loading="acting" @click="submitRevoke">申诉回滚</el-button>
                <el-button type="danger" plain :loading="acting" @click="submitPenalty">按举报单扣举报人</el-button>
              </el-form-item>
            </el-form>
            <div class="hint">
              回滚按「原扣分流水」逐笔退分，同一笔只能回滚一次；恶意举报扣分只对<b>已驳回</b>的举报单生效，且按月封顶。
            </div>
          </div>
        </template>
      </div>
    </el-drawer>

    <!-- 手动调整 -->
    <el-dialog v-model="adjustDialog" title="手动调整信誉分" width="460px">
      <el-form label-width="90px">
        <el-form-item label="创作者 ID">
          <el-input v-model="adjustForm.creatorId" placeholder="prv_creator.id" />
        </el-form-item>
        <el-form-item label="变动分值">
          <el-input v-model="adjustForm.delta" placeholder="正数加分、负数扣分，如 5 或 -5" />
        </el-form-item>
        <el-form-item label="调整原因">
          <el-input v-model="adjustForm.remark" type="textarea" :rows="3" maxlength="100" show-word-limit placeholder="会写进流水并通知作者" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustDialog = false">取消</el-button>
        <el-button type="primary" :loading="acting" @click="submitAdjust">确认调整</el-button>
      </template>
    </el-dialog>

    <!-- 批跑结果 -->
    <el-dialog v-model="runDialog" :title="runTitle" width="620px">
      <el-descriptions :column="2" border size="small" v-if="runResult">
        <el-descriptions-item label="模式">{{ runResult.dryRun ? '演练（未写库）' : '已执行' }}</el-descriptions-item>
        <el-descriptions-item label="扫描">{{ runResult.scanned }}</el-descriptions-item>
        <el-descriptions-item label="处理">{{ runResult.changed }}</el-descriptions-item>
        <el-descriptions-item label="跳过">{{ runResult.skipped }}</el-descriptions-item>
        <el-descriptions-item label="封顶/无变化" :span="2">{{ runResult.capped }}</el-descriptions-item>
        <el-descriptions-item v-if="runResult.message" label="结论" :span="2">{{ runResult.message }}</el-descriptions-item>
        <el-descriptions-item label="规则口径" :span="2">
          <span v-if="runResult.minInteractions != null">
            满 {{ runResult.rewardDays }} 天 · 互动 ≥ {{ runResult.minInteractions }} 分 · 每作品 +{{ runResult.bonus }} ·
            每月上限 {{ runResult.monthlyCap }}
          </span>
          <span v-else>{{ runResult.formula || '—' }}</span>
        </el-descriptions-item>
        <el-descriptions-item v-if="runResult.formula && runResult.minInteractions != null" label="互动口径" :span="2">
          {{ runResult.formula }}
        </el-descriptions-item>
      </el-descriptions>
      <div v-if="(runResult?.details || []).length" class="details">
        <div v-for="(d, i) in runResult.details" :key="i" class="detail-line">{{ d }}</div>
      </div>
      <template #footer>
        <el-button type="primary" @click="runDialog = false">知道了</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  DELTA_CLASS,
  adjustCredit,
  creditCreator,
  creditOptions,
  pageCredit,
  penalizeReport,
  revokeCredit,
  runCreditRecover,
  runGoodWork,
  runLevelSync
} from '@/features/credit/api'
import { datetime } from '@/utils/format'

const query = ref({ pageNum: 1, pageSize: 10, creatorId: '', source: '', keyword: '', startTime: '', endTime: '' })
const range = ref([])
const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)
const options = ref({})

const creatorDrawer = ref(false)
const creatorLoading = ref(false)
const creator = ref({})
const revokeForm = ref({ refId: '', remark: '' })

const adjustDialog = ref(false)
const adjustForm = ref({ creatorId: '', delta: '', remark: '' })

const runDialog = ref(false)
const runTitle = ref('')
const runResult = ref({})
const acting = ref(false)

const router = useRouter()

/** 来源 REVIEW = 订单评价；后端落流水时 ref_id 存的是 ord_order.id（订单主键，非订单号） */
function isReview(row) {
  return row?.source === 'REVIEW'
}

/** 只有 REVIEW 且 ref_id 有值才可跳订单详情；为空或非订单来源一律禁用 */
function canOpenOrder(row) {
  return isReview(row) && row.refId != null && row.refId !== ''
}

function orderTooltip(row) {
  if (!canOpenOrder(row)) return '该记录未关联订单（ref_id 为空），无法跳转订单详情'
  return ''
}

function openOrder(row) {
  if (!canOpenOrder(row)) return
  router.push(`/order/detail/${row.refId}`)
}

function signed(v) {
  const n = Number(v || 0)
  return n > 0 ? `+${n}` : `${n}`
}

async function load() {
  loading.value = true
  query.value.startTime = range.value?.[0] || ''
  query.value.endTime = range.value?.[1] || ''
  const payload = { ...query.value }
  payload.creatorId = payload.creatorId || null
  try {
    const res = await pageCredit(payload)
    rows.value = res.list || []
    total.value = res.total || 0
    missed.value = false
  } catch (e) {
    missed.value = true
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search(pageNum = 1) {
  query.value.pageNum = pageNum
  load()
}

function reset() {
  query.value = { pageNum: 1, pageSize: 10, creatorId: '', source: '', keyword: '', startTime: '', endTime: '' }
  range.value = []
  search(1)
}

async function loadOptions() {
  try {
    options.value = (await creditOptions()) || options.value
  } catch (e) {
    // 选项拉不到时页面仍可查询
  }
}

async function openCreator(creatorId) {
  if (!creatorId) return
  creatorDrawer.value = true
  creatorLoading.value = true
  creator.value = {}
  revokeForm.value = { refId: '', remark: '' }
  try {
    creator.value = (await creditCreator(creatorId)) || {}
  } catch (e) {
    ElMessage.error('作者概览加载失败')
  } finally {
    creatorLoading.value = false
  }
}

function openAdjust(creatorId) {
  adjustForm.value = { creatorId: creatorId ? String(creatorId) : '', delta: '', remark: '' }
  adjustDialog.value = true
}

async function submitAdjust() {
  const delta = Number(adjustForm.value.delta)
  if (!adjustForm.value.creatorId || !delta) {
    ElMessage.warning('请填写创作者 ID 与非 0 的变动分值')
    return
  }
  if (!adjustForm.value.remark.trim()) {
    ElMessage.warning('请填写调整原因')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确认对创作者 ${adjustForm.value.creatorId} ${delta > 0 ? '加' : '扣'} ${Math.abs(delta)} 分？将写流水并通知作者。`,
      '确认调整',
      { type: 'warning' }
    )
  } catch (e) {
    return
  }
  acting.value = true
  try {
    const res = await adjustCredit({ creatorId: adjustForm.value.creatorId, delta, remark: adjustForm.value.remark.trim() })
    ElMessage.success(res.message || '调整完成')
    adjustDialog.value = false
    load()
    if (creator.value.id) openCreator(creator.value.id)
  } catch (e) {
    // 拦截器已提示
  } finally {
    acting.value = false
  }
}

async function submitRevoke() {
  if (!revokeForm.value.refId || !revokeForm.value.remark.trim()) {
    ElMessage.warning('请填写原单据 ID 与回滚原因')
    return
  }
  acting.value = true
  try {
    const res = await revokeCredit({
      creatorId: creator.value.id,
      refId: revokeForm.value.refId,
      remark: revokeForm.value.remark.trim()
    })
    ElMessage.success(res.message || '回滚完成')
    openCreator(creator.value.id)
    load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    acting.value = false
  }
}

async function submitPenalty() {
  if (!revokeForm.value.refId) {
    ElMessage.warning('请填写举报单 ID')
    return
  }
  acting.value = true
  try {
    const res = await penalizeReport({ reportId: revokeForm.value.refId, remark: revokeForm.value.remark || '' })
    ElMessage.success(res.message || '处理完成')
    openCreator(creator.value.id)
    load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    acting.value = false
  }
}

async function runGoodWorkAction(dryRun) {
  if (!dryRun) {
    try {
      await ElMessageBox.confirm('将对满足条件的作品真实加分（幂等，不会重复加），是否继续？', '优质作品加分', {
        type: 'warning'
      })
    } catch (e) {
      return
    }
  }
  acting.value = true
  try {
    const res = await runGoodWork({ dryRun })
    runResult.value = res || {}
    runTitle.value = dryRun ? '优质作品加分 · 演练结果' : '优质作品加分 · 执行结果'
    runDialog.value = true
    if (!dryRun) load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    acting.value = false
  }
}

/**
 * 信誉恢复（O11）：连续 N 天无有效违规的创作者加回分数，每月封顶
 * dryRun=true 只演练不写库；真实执行前二次确认（幂等，同日重跑不会重复加）
 */
async function recoverAction(dryRun) {
  if (!dryRun) {
    try {
      await ElMessageBox.confirm(
        `将按「${options.value.recoverFormula || '连续 30 天无有效违规 +1 分，每月最多 +2 分'}」真实加分，是否继续？`,
        '信誉恢复',
        { type: 'warning' }
      )
    } catch (e) {
      return
    }
  }
  acting.value = true
  try {
    const res = await runCreditRecover({ dryRun })
    runResult.value = res || {}
    runTitle.value = dryRun ? '信誉恢复 · 演练结果' : '信誉恢复 · 执行结果'
    runDialog.value = true
    if (!dryRun) load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    acting.value = false
  }
}

async function syncLevelAction() {  try {
    await ElMessageBox.confirm('按当前信誉分重算全部创作者等级（档位线调整后使用），是否继续？', '等级同步', {
      type: 'warning'
    })
  } catch (e) {
    return
  }
  acting.value = true
  try {
    const res = await runLevelSync({ dryRun: false })
    runResult.value = res || {}
    runTitle.value = '等级同步 · 执行结果'
    runDialog.value = true
    load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    acting.value = false
  }
}

onMounted(() => {
  loadOptions()
  load()
})
</script>

<style scoped lang="scss">
.head-actions {
  display: flex;
  gap: 8px;
}

.sub.tip {
  margin-top: 4px;
  color: #909399;
  font-size: 12px;
}

.delta-plus {
  color: #f56c6c;
  font-weight: 600;
}

.delta-minus {
  color: #67c23a;
  font-weight: 600;
}

.big-score {
  font-size: 18px;
  font-weight: 700;
}

/* 包在 tooltip 里的按钮会失去 el-button + el-button 的间距，手动补回 */
.order-link {
  display: inline-flex;
  margin-left: 12px;
}

.drawer-body {
  padding: 4px 4px 20px;
}

.block {
  margin-top: 18px;

  .block-title {
    font-size: 13px;
    font-weight: 600;
    color: #303133;
    margin-bottom: 8px;
  }
}

.mt {
  margin-top: 12px;
}

.hint {
  font-size: 12px;
  color: #909399;
  line-height: 1.6;
}

.details {
  margin-top: 12px;
  max-height: 260px;
  overflow: auto;

  .detail-line {
    font-size: 12px;
    color: #606266;
    padding: 3px 0;
    border-bottom: 1px dashed #f0f0f0;
  }
}
</style>

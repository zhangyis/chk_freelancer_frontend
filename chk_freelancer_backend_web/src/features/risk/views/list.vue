<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">刷分检测</div>
        <div class="sub">
          待审 {{ options.pendingCount || 0 }} 条 · 已处置 {{ options.confirmedCount || 0 }} 条 · 已忽略
          {{ options.ignoredCount || 0 }} 条｜限流 赞 {{ th.likeHourlyMax }} / 评 {{ th.commentHourlyMax }} / 藏
          {{ th.collectHourlyMax }} 次每小时｜突增阈值 {{ th.burstHourlyMax }} 次/小时（降权
          {{ Math.round((th.downweightRatio || 0) * 100) }}%）
        </div>
      </div>
      <div class="header-actions">
        <el-switch v-model="scanForm.dryRun" active-text="演练" inactive-text="真实执行" inline-prompt />
        <el-button type="primary" :loading="scanning" @click="runScan">运行检测</el-button>
      </div>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="类型">
          <el-select v-model="query.riskType" placeholder="全部" clearable style="width: 140px" @change="search(1)">
            <el-option v-for="o in options.riskTypes || []" :key="o.code" :label="o.name" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 130px" @change="search(1)">
            <el-option v-for="o in options.statuses || []" :key="o.code" :label="o.name" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="账号">
          <el-input v-model="query.userId" placeholder="账号 ID" clearable style="width: 140px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item label="作品">
          <el-input v-model="query.workId" placeholder="作品 ID" clearable style="width: 150px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-result v-if="missed" icon="info" title="接口待实现">
        <template #sub-title>backend 9902 未响应 /api/backend/risk/page，请确认服务已启动并执行 sql/10-antifraud.sql。</template>
      </el-result>

      <template v-else>
        <el-table v-loading="loading" :data="rows" border stripe>
          <el-table-column prop="id" label="事件 ID" width="185" class-name="mono" />
          <el-table-column label="嫌疑账号" min-width="150">
            <template #default="{ row }">
              <div>{{ row.userName || ('#' + row.userId) }}</div>
              <div class="sub-text mono">{{ row.userId }}</div>
            </template>
          </el-table-column>
          <el-table-column label="作品" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">{{ row.workTitle || (row.workId ? '#' + row.workId : '-') }}</template>
          </el-table-column>
          <el-table-column label="类型" width="140">
            <template #default="{ row }">
              <el-tag size="small" effect="plain">{{ row.riskTypeText }}</el-tag>
              <div class="sub-text">{{ row.riskSignalText }}</div>
            </template>
          </el-table-column>
          <el-table-column label="风险分" width="90" align="center">
            <template #default="{ row }">
              <el-tag :type="riskScoreTag(row.riskScore)" effect="dark" size="small">{{ row.riskScore }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <el-tag :type="RISK_STATUS_TAG[row.status] || 'info'" effect="plain">{{ row.statusText }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="发现时间" width="160">
            <template #default="{ row }">
              <div>{{ datetime(row.createdTime) }}</div>
              <div v-if="row.handledTime" class="sub-text">处理 {{ datetime(row.handledTime) }}</div>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button v-if="row.status === 'PENDING'" link type="danger" @click="openDetail(row, true)">
                处置
              </el-button>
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

    <!-- 详情 + 处置 -->
    <el-drawer v-model="drawer" title="刷分风险事件" size="640px" @closed="onClosed">
      <div v-loading="detailLoading" class="drawer-body">
        <template v-if="detail.id">
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="事件 ID">{{ detail.id }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="RISK_STATUS_TAG[detail.status] || 'info'" effect="plain">{{ detail.statusText }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="嫌疑账号">
              {{ detail.userNickname || ('#' + detail.userId) }}
            </el-descriptions-item>
            <el-descriptions-item label="信誉分">
              {{ detail.creditScore ?? '-' }}（{{ detail.creditLevelText || '-' }}）
            </el-descriptions-item>
            <el-descriptions-item label="作品">{{ detail.workTitle || '-' }}</el-descriptions-item>
            <el-descriptions-item label="作品状态">{{ detail.workStatusText || '-' }}</el-descriptions-item>
            <el-descriptions-item label="类型 / 信号">
              {{ detail.riskTypeText }} · {{ detail.riskSignalText }}
            </el-descriptions-item>
            <el-descriptions-item label="风险分">{{ detail.riskScore }}</el-descriptions-item>
            <el-descriptions-item label="互动快照">
              赞 {{ detail.likeCnt ?? '-' }} / 藏 {{ detail.collectCnt ?? '-' }} / 评 {{ detail.commentCnt ?? '-' }}
            </el-descriptions-item>
            <el-descriptions-item label="作品权重">{{ detail.weightScore ?? '-' }}</el-descriptions-item>
            <el-descriptions-item v-if="detail.handleNote" label="处置说明" :span="2">
              {{ detail.handleNote }}
            </el-descriptions-item>
          </el-descriptions>

          <div class="block">
            <div class="block-title">证据明细</div>
            <el-descriptions v-if="evidenceRows.length" :column="1" border size="small">
              <el-descriptions-item v-for="item in evidenceRows" :key="item.label" :label="item.label">
                <span class="mono">{{ item.value }}</span>
              </el-descriptions-item>
            </el-descriptions>
            <div v-else class="sub-text">无结构化证据</div>
          </div>

          <div v-if="detail.status === 'PENDING'" class="block">
            <div class="block-title">处置</div>
            <el-form label-width="110px">
              <el-form-item label="删除虚假互动">
                <el-switch v-model="form.clearInteractions" />
                <span class="hint">清理该账号在该作品上的赞/藏/评，并回落计数（逻辑删除，可申诉追溯）</span>
              </el-form-item>
              <el-form-item label="作品降权">
                <el-switch v-model="form.downweight" />
                <span class="hint">按 risk.burst.downweight.ratio 再降权一次</span>
              </el-form-item>
              <el-form-item label="下架作品">
                <el-switch v-model="form.offlineWork" />
                <span class="hint">严重刷量才下架，一般降权即可</span>
              </el-form-item>
              <el-form-item label="扣减信誉分">
                <el-input-number v-model="form.deductScore" :min="0" :max="th.penaltyMax || 15" :step="1" />
                <span class="hint">
                  单次钳制在 {{ th.penaltyMin }}~{{ th.penaltyMax }}，默认 {{ th.penaltyDeduct }}；0 表示不扣分
                </span>
              </el-form-item>
              <el-form-item label="处置说明">
                <el-input v-model="form.note" type="textarea" :rows="2" maxlength="300" show-word-limit />
              </el-form-item>
              <el-form-item>
                <el-button type="danger" :loading="submitting" @click="submitConfirm">确认处置</el-button>
                <el-button :loading="submitting" @click="submitIgnore">忽略事件</el-button>
                <span class="hint">处置会写审计日志；同一事件只能处理一次</span>
              </el-form-item>
            </el-form>
          </div>
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  confirmRisk,
  ignoreRisk,
  pageRisk,
  riskDetail,
  riskOptions,
  RISK_STATUS_TAG,
  riskScoreTag,
  scanRisk
} from '@/features/risk/api'
import { datetime } from '@/utils/format'

const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)
const scanning = ref(false)
const options = ref({ riskTypes: [], riskSignals: [], statuses: [], thresholds: {} })
const th = computed(() => options.value.thresholds || {})

const query = reactive({ pageNum: 1, pageSize: 10, riskType: '', status: 'PENDING', userId: '', workId: '' })
const scanForm = reactive({ dryRun: true })

const drawer = ref(false)
const detailLoading = ref(false)
const detail = ref({})
const submitting = ref(false)
const form = reactive({ clearInteractions: true, downweight: true, offlineWork: false, deductScore: 0, note: '' })

/** 证据 JSON 拍平成一维键值，值里的对象/数组转字符串，避免嵌套表格挤在一起 */
const evidenceRows = computed(() => {
  const evidence = detail.value.evidence || {}
  return Object.keys(evidence).map((key) => ({
    label: key,
    value: typeof evidence[key] === 'object' ? JSON.stringify(evidence[key]) : String(evidence[key])
  }))
})

async function load() {
  loading.value = true
  try {
    const res = await pageRisk({ ...query })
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
  query.pageNum = pageNum
  load()
}

function reset() {
  query.riskType = ''
  query.status = 'PENDING'
  query.userId = ''
  query.workId = ''
  search(1)
}

async function loadOptions() {
  try {
    options.value = (await riskOptions()) || options.value
  } catch (e) {
    // 选项拉不到时页面仍可查询
  }
}

async function runScan() {
  scanning.value = true
  try {
    const res = await scanRisk({ dryRun: scanForm.dryRun })
    ElMessage.success(
      `${scanForm.dryRun ? '演练' : '执行'}完成：扫描作品 ${res.scannedWorks} 个，突增命中 ${res.burstEvents}，` +
        `重复评论 ${res.commentEvents}，降权 ${res.downweighted}，耗时 ${res.costMs}ms`
    )
    loadOptions()
    search(1)
  } catch (e) {
    // 拦截器已提示
  } finally {
    scanning.value = false
  }
}

async function openDetail(row, edit = false) {
  drawer.value = true
  detailLoading.value = true
  detail.value = {}
  try {
    detail.value = (await riskDetail(row.id)) || {}
    // 处置表单默认值与后端口径一致：账号维度事件默认删互动，突增事件默认不删（可能只是爆款）
    form.clearInteractions = detail.value.riskType !== 'INTERACT_BURST'
    form.downweight = true
    form.offlineWork = false
    form.deductScore = edit ? th.value.penaltyDeduct || 0 : 0
    form.note = ''
  } catch (e) {
    ElMessage.error('事件详情加载失败')
  } finally {
    detailLoading.value = false
  }
}

function onClosed() {
  detail.value = {}
}

async function submitConfirm() {
  try {
    await ElMessageBox.confirm(
      '确认刷分？将删除该账号在本作品的虚假互动、按需降权/下架、扣减信誉分并通知作者。',
      '确认处置',
      { type: 'warning', confirmButtonText: '确认处置' }
    )
  } catch (e) {
    return
  }
  submitting.value = true
  try {
    const res = await confirmRisk({
      eventId: detail.value.id,
      clearInteractions: form.clearInteractions,
      downweight: form.downweight,
      offlineWork: form.offlineWork,
      deductScore: form.deductScore,
      note: form.note.trim()
    })
    ElMessage.success(res.message || '处置完成')
    drawer.value = false
    load()
    loadOptions()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

async function submitIgnore() {
  try {
    await ElMessageBox.confirm('确认忽略？只留痕，不删除互动、不扣分。', '忽略事件', {
      type: 'warning',
      confirmButtonText: '确认忽略'
    })
  } catch (e) {
    return
  }
  submitting.value = true
  try {
    await ignoreRisk({ eventId: detail.value.id, note: form.note.trim() })
    ElMessage.success('已忽略')
    drawer.value = false
    load()
    loadOptions()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadOptions()
  load()
})
</script>

<style scoped lang="scss">
.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sub-text {
  font-size: 12px;
  color: #909399;
  line-height: 1.4;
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

.hint {
  margin-left: 12px;
  font-size: 12px;
  color: #909399;
}
</style>

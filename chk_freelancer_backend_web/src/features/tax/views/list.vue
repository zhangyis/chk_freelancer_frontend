<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">个税申报</div>
        <div class="sub">
          口径：按结算时间归属税期，只统计已结算/已打款流水｜草稿 {{ options.draftCount || 0 }} 个、已申报
          {{ options.declaredCount || 0 }} 个{{ options.latestPeriod ? '｜最近税期 ' + options.latestPeriod : '' }}
          ｜已申报税期冻结，不可重算
        </div>
      </div>
      <div>
        <el-button type="success" @click="openGenerate">生成税期</el-button>
        <el-button :loading="loading" @click="reload">刷新</el-button>
      </div>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="税期">
          <el-input
            v-model="query.keyword"
            placeholder="如 2026-11"
            clearable
            style="width: 150px"
            @keyup.enter="search(1)"
            @clear="search(1)"
          />
        </el-form-item>
        <el-form-item label="年份">
          <el-input-number v-model="query.year" :min="2020" :max="2100" :controls="false" placeholder="全部" style="width: 110px" />
        </el-form-item>
        <el-form-item label="申报状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 150px" @change="search(1)">
            <el-option v-for="o in options.statuses || []" :key="o.code" :label="o.label" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-table v-loading="loading" :data="rows" border stripe>
        <el-table-column label="税期" width="110">
          <template #default="{ row }">
            <div class="strong">{{ row.period }}</div>
            <div class="sub-text">{{ row.statusText }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="creatorCount" label="创作者人数" width="110" align="right" />
        <el-table-column prop="settleCount" label="结算笔数" width="100" align="right" />
        <el-table-column label="税前金额" width="140" align="right">
          <template #default="{ row }">{{ money(row.grossAmount) }}</template>
        </el-table-column>
        <el-table-column label="代扣个税" width="130" align="right">
          <template #default="{ row }">
            <span class="tax">{{ money(row.taxAmount) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="到账金额" width="140" align="right">
          <template #default="{ row }">{{ money(row.netAmount) }}</template>
        </el-table-column>
        <el-table-column label="综合税率" width="100" align="right">
          <template #default="{ row }">{{ percent(row.taxRate) }}</template>
        </el-table-column>
        <el-table-column label="申报状态" width="130">
          <template #default="{ row }">
            <el-tag :type="row.status === 'DECLARED' ? 'success' : 'warning'" effect="plain">{{ row.statusText }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="申报信息" min-width="170">
          <template #default="{ row }">
            <div v-if="row.declaredTime" class="sub-text">{{ datetime(row.declaredTime) }}</div>
            <div v-if="row.declarerName" class="sub-text">操作人：{{ row.declarerName }}</div>
            <div v-if="row.remark" class="sub-text">备注：{{ row.remark }}</div>
            <span v-if="!row.declaredTime && !row.remark" class="sub-text">—</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="250" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">明细</el-button>
            <el-button link type="primary" @click="onExport(row)">导出 CSV</el-button>
            <el-button
              v-if="row.status !== 'DECLARED'"
              link
              type="warning"
              @click="onGenerate(row.period)"
            >
              重算
            </el-button>
            <el-button v-if="row.status !== 'DECLARED'" link type="success" @click="onDeclare(row)">标记已申报</el-button>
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
    </div>

    <!-- 生成税期 -->
    <el-dialog v-model="generateDialog" title="生成 / 重算税期" width="540px">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="按 settle_time 汇总该月已结算/已打款流水；草稿会被刷新，已申报的税期拒绝重算"
        class="mb"
      />
      <el-form label-width="90px">
        <el-form-item label="税期">
          <el-select
            v-model="generatePeriod"
            filterable
            allow-create
            default-first-option
            placeholder="选有结算流水的税期，或直接输入 yyyy-MM"
            style="width: 100%"
          >
            <el-option v-for="p in options.periods || []" :key="p" :label="p" :value="p" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="generateDialog = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="onGenerate(generatePeriod)">生成</el-button>
      </template>
    </el-dialog>

    <!-- 明细 -->
    <el-drawer v-model="drawer" title="税期明细" size="860px">
      <div v-loading="detailLoading" class="drawer-body">
        <div class="stat-line">
          <span class="strong">{{ detail.summary?.period || '-' }}</span>
          <el-tag :type="detail.summary?.status === 'DECLARED' ? 'success' : 'warning'" effect="plain">
            {{ detail.summary?.statusText || '-' }}
          </el-tag>
        </div>
        <div class="kv">
          <span>创作者人数</span><b>{{ detail.summary?.creatorCount || 0 }}</b>
          <span>结算笔数</span><b>{{ detail.summary?.settleCount || 0 }}</b>
          <span>税前金额</span><b>{{ money(detail.summary?.grossAmount) }}</b>
          <span>代扣个税</span><b class="tax">{{ money(detail.summary?.taxAmount) }}</b>
          <span>到账金额</span><b>{{ money(detail.summary?.netAmount) }}</b>
          <span>综合税率</span><b>{{ percent(detail.summary?.taxRate) }}</b>
        </div>

        <el-alert
          v-if="detail.truncated"
          type="warning"
          :closable="false"
          show-icon
          title="明细仅展示税前金额最高的 500 位创作者，完整名单请用「导出 CSV」"
          class="mb"
        />

        <div class="block-title">创作者明细</div>
        <el-table :data="detail.rows || []" border stripe size="small" max-height="440">
          <el-table-column label="创作者" min-width="160">
            <template #default="{ row }">
              <div class="strong">{{ row.creatorName }}</div>
              <div class="sub-text mono">{{ row.creatorId }}</div>
            </template>
          </el-table-column>
          <el-table-column prop="settleCount" label="笔数" width="70" align="right" />
          <el-table-column label="税前" width="120" align="right">
            <template #default="{ row }">{{ money(row.grossAmount) }}</template>
          </el-table-column>
          <el-table-column label="代扣个税" width="110" align="right">
            <template #default="{ row }">{{ money(row.taxAmount) }}</template>
          </el-table-column>
          <el-table-column label="到账" width="120" align="right">
            <template #default="{ row }">{{ money(row.netAmount) }}</template>
          </el-table-column>
          <el-table-column label="税率" width="80" align="right">
            <template #default="{ row }">{{ percent(row.taxRate) }}</template>
          </el-table-column>
          <el-table-column label="最近结算" width="140">
            <template #default="{ row }">{{ datetime(row.lastSettleTime) }}</template>
          </el-table-column>
        </el-table>
        <div class="drawer-footer">
          <el-button @click="onExport(detail.summary || {})">导出该税期 CSV</el-button>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  declareTaxPeriod,
  exportTaxCsv,
  generateTaxPeriod,
  pageTaxPeriods,
  taxOptions,
  taxPeriodDetail
} from '@/features/tax/api'
import { datetime, money } from '@/utils/format'

const rows = ref([])
const total = ref(0)
const loading = ref(false)
const submitting = ref(false)
const options = ref({ statuses: [], periods: [] })
const query = reactive({ keyword: '', status: '', year: null, pageNum: 1, pageSize: 10 })

const generateDialog = ref(false)
const generatePeriod = ref('')

const drawer = ref(false)
const detailLoading = ref(false)
const detail = ref({ summary: {}, rows: [] })

function percent(value) {
  if (value === null || value === undefined || value === '') return '-'
  const num = Number(value)
  if (Number.isNaN(num)) return '-'
  return `${(num * 100).toFixed(2)}%`
}

async function load() {
  loading.value = true
  try {
    const res = await pageTaxPeriods({ ...query })
    rows.value = res.list || []
    total.value = res.total || 0
  } catch (e) {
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
  query.keyword = ''
  query.status = ''
  query.year = null
  search(1)
}

async function loadOptions() {
  try {
    options.value = (await taxOptions()) || options.value
  } catch (e) {
    // 字典拉不到不阻塞列表
  }
}

function reload() {
  loadOptions()
  load()
}

function openGenerate() {
  generatePeriod.value = (options.value.periods && options.value.periods[0]) || ''
  generateDialog.value = true
}

async function onGenerate(period) {
  const value = (period || '').trim()
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    return ElMessage.warning('税期格式应为 yyyy-MM，如 2026-11')
  }
  submitting.value = true
  try {
    await generateTaxPeriod({ period: value })
    ElMessage.success(`税期 ${value} 已生成/刷新`)
    generateDialog.value = false
    reload()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

async function onDeclare(row) {
  try {
    const { value } = await ElMessageBox.prompt(
      `标记税期 ${row.period} 已申报后将被冻结（不可重算），请确认金额已核对：税前 ${money(
        row.grossAmount
      )}，代扣个税 ${money(row.taxAmount)}。可填申报凭证号：`,
      '标记已申报',
      {
        confirmButtonText: '确认已申报',
        cancelButtonText: '取消',
        inputPlaceholder: '申报凭证号 / 说明（选填）',
        inputValidator: (v) => !v || v.length <= 300 || '最多 300 字'
      }
    )
    await declareTaxPeriod({ id: row.id, remark: (value || '').trim() })
    ElMessage.success('已标记为已申报，该税期已冻结')
    reload()
  } catch (e) {
    // 取消或接口报错
  }
}

async function onExport(row) {
  const period = row?.period
  if (!period) return ElMessage.warning('请先选择税期')
  try {
    await exportTaxCsv(period)
    ElMessage.success('已开始下载 CSV')
  } catch (e) {
    ElMessage.error('导出失败，请重试')
  }
}

async function openDetail(row) {
  drawer.value = true
  detailLoading.value = true
  detail.value = { summary: { period: row.period, status: row.status, statusText: row.statusText }, rows: [] }
  try {
    detail.value = (await taxPeriodDetail({ period: row.period })) || { summary: {}, rows: [] }
  } catch (e) {
    ElMessage.error('明细加载失败')
  } finally {
    detailLoading.value = false
  }
}

onMounted(() => {
  loadOptions()
  load()
})
</script>

<style scoped>
.sub-text {
  font-size: 12px;
  color: #909399;
  line-height: 1.6;
}

.strong {
  font-weight: 600;
  color: #303133;
}

.tax {
  color: #e6a23c;
  font-weight: 600;
}

.filter {
  margin: 12px 0 4px;
}

.pager {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
}

.mb {
  margin-bottom: 12px;
}

.drawer-body {
  padding: 0 4px 20px;
}

.stat-line {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 15px;
}

.kv {
  margin-top: 14px;
  display: grid;
  grid-template-columns: 90px 1fr 90px 1fr;
  row-gap: 8px;
  font-size: 13px;

  span {
    color: #909399;
  }
}

.block-title {
  margin: 20px 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: #303133;
}

.drawer-footer {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
}
</style>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">财务对账</div>
        <div class="sub">跨企业月度账单 · 结算流水 · 发票状态 · 对账差异（金额两位小数，单位：元）</div>
      </div>
      <div class="actions">
        <el-date-picker
          v-model="month"
          type="month"
          value-format="YYYY-MM"
          format="YYYY-MM"
          placeholder="选择月份"
          :clearable="false"
          style="width: 130px"
          @change="reloadAll"
        />
        <el-input
          v-model="enterpriseId"
          placeholder="企业 ID（留空=全平台）"
          clearable
          style="width: 180px"
          @keyup.enter="reloadAll"
          @clear="reloadAll"
        />
        <el-button type="primary" plain :loading="generating" @click="doGenerate">生成账单</el-button>
        <el-button :loading="exporting" @click="doExport">导出 Excel</el-button>
        <el-button :loading="loading" @click="reloadAll">刷新</el-button>
      </div>
    </div>

    <div class="stat-row">
      <div class="stat-card">
        <div class="label">应收合计</div>
        <div class="value">{{ money(summary.receivableAmount) }}</div>
        <div class="foot">{{ summary.billCount || 0 }} 笔账单</div>
      </div>
      <div class="stat-card">
        <div class="label">已收</div>
        <div class="value">{{ money(summary.receivedAmount) }}</div>
        <div class="foot">收款率 {{ rateText }}</div>
      </div>
      <div class="stat-card">
        <div class="label">未收</div>
        <div class="value warn">{{ money(summary.unreceivedAmount) }}</div>
        <div class="foot">{{ summary.unreceivedCount || 0 }} 笔待收，超期 {{ summary.overdueCount || 0 }} 笔</div>
      </div>
      <div class="stat-card">
        <div class="label">退款（本月冲销）</div>
        <div class="value">{{ money(summary.refundAmount) }}</div>
        <div class="foot">与账单行逐笔核对</div>
      </div>
      <div class="stat-card">
        <div class="label">平台服务费</div>
        <div class="value">{{ money(summary.serviceFee) }}</div>
        <div class="foot">免佣期为 0</div>
      </div>
      <div class="stat-card">
        <div class="label">对账差异</div>
        <div class="value" :class="{ danger: summary.diffCount > 0 }">{{ summary.diffCount || 0 }} 条</div>
        <div class="foot">超期未收 / 金额不一致 / 退款未冲销</div>
      </div>
    </div>

    <div class="page-card">
      <el-tabs v-model="tab" @tab-change="onTabChange">
        <el-tab-pane label="账单明细" name="bill">
          <div class="filter">
            <el-select v-model="billQuery.status" placeholder="全部状态" clearable style="width: 140px" @change="loadBills(1)">
              <el-option v-for="o in BILL_STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
            <el-input v-model="billQuery.keyword" placeholder="订单号 / 账单号 / 企业 / 创作者" clearable style="width: 260px" @keyup.enter="loadBills(1)" />
            <el-button type="primary" @click="loadBills(1)">查询</el-button>
          </div>
          <el-table v-loading="loading" :data="billRows" border stripe size="small">
            <el-table-column prop="enterpriseName" label="企业" min-width="160" show-overflow-tooltip />
            <el-table-column label="账单 / 订单" min-width="220">
              <template #default="{ row }">
                <div>{{ row.orderTitle || '—' }}</div>
                <div class="tiny mono">{{ row.billNo }} · {{ row.orderNo }}</div>
              </template>
            </el-table-column>
            <el-table-column prop="creatorName" label="创作者" width="110" />
            <el-table-column label="应收" width="110" align="right">
              <template #default="{ row }">{{ money(row.receivableAmount) }}</template>
            </el-table-column>
            <el-table-column label="已收" width="110" align="right">
              <template #default="{ row }">{{ money(row.receivedAmount) }}</template>
            </el-table-column>
            <el-table-column label="未收" width="110" align="right">
              <template #default="{ row }">
                <b :class="{ warn: Number(row.unreceivedAmount) > 0 }">{{ money(row.unreceivedAmount) }}</b>
              </template>
            </el-table-column>
            <el-table-column label="退款" width="100" align="right">
              <template #default="{ row }">{{ money(row.refundAmount) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="170">
              <template #default="{ row }">
                <el-tag size="small" :type="billStatusType(row.status)">{{ row.statusDesc }}</el-tag>
                <el-tag v-if="row.overdue" size="small" type="danger" effect="plain" class="ml4">超期 {{ row.overdueDays }} 天</el-tag>
                <el-tag v-if="row.diff" size="small" type="warning" effect="plain" class="ml4">有差异</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="到期日" width="110">
              <template #default="{ row }">{{ row.dueDate || '-' }}</template>
            </el-table-column>
            <el-table-column label="操作" width="100" align="right" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" :disabled="row.status === 'RECEIVED'" @click="openReceive(row)">标记收款</el-button>
              </template>
            </el-table-column>
            <template #empty>该月还没有账单，点「生成账单」按结算单生成</template>
          </el-table>
          <div class="pager">
            <el-pagination
              v-model:current-page="billQuery.pageNum"
              v-model:page-size="billQuery.pageSize"
              :total="billTotal"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next"
              @current-change="loadBills()"
              @size-change="loadBills(1)"
            />
          </div>
        </el-tab-pane>

        <el-tab-pane label="结算流水" name="flow">
          <div class="filter">
            <el-select v-model="flowQuery.status" placeholder="全部状态" clearable style="width: 140px" @change="loadFlows(1)">
              <el-option v-for="o in TRANSACTION_STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
            <el-input v-model="flowQuery.keyword" placeholder="流水号 / 订单 ID" clearable style="width: 240px" @keyup.enter="loadFlows(1)" />
            <el-button type="primary" @click="loadFlows(1)">查询</el-button>
          </div>
          <el-table :data="flowRows" border stripe size="small">
            <el-table-column prop="transactionNo" label="流水号" width="180" class-name="mono" />
            <el-table-column prop="enterpriseName" label="企业" min-width="150" show-overflow-tooltip />
            <el-table-column prop="orderNo" label="订单号" width="180" class-name="mono" />
            <el-table-column prop="creatorName" label="创作者" width="110" />
            <el-table-column label="金额" width="120" align="right">
              <template #default="{ row }"><b>{{ money(row.amount) }}</b></template>
            </el-table-column>
            <el-table-column prop="bizTypeDesc" label="类型" width="110" />
            <el-table-column prop="status" label="状态" width="100" />
            <el-table-column label="时间" width="150">
              <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
            </el-table-column>
            <template #empty>该月没有资金流水</template>
          </el-table>
          <div class="pager">
            <el-pagination
              v-model:current-page="flowQuery.pageNum"
              v-model:page-size="flowQuery.pageSize"
              :total="flowTotal"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next"
              @current-change="loadFlows()"
              @size-change="loadFlows(1)"
            />
          </div>
        </el-tab-pane>

        <el-tab-pane label="发票" name="invoice">
          <div class="filter">
            <el-select v-model="invoiceQuery.status" placeholder="全部状态" clearable style="width: 140px" @change="loadInvoices(1)">
              <el-option v-for="o in INVOICE_STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
            <el-input v-model="invoiceQuery.keyword" placeholder="抬头 / 税号" clearable style="width: 220px" @keyup.enter="loadInvoices(1)" />
            <el-button type="primary" @click="loadInvoices(1)">查询</el-button>
            <span class="tip">未开 → 已开 → 已寄出（需凭证）</span>
          </div>
          <el-table :data="invoiceRows" border stripe size="small">
            <el-table-column prop="enterpriseName" label="企业" min-width="150" show-overflow-tooltip />
            <el-table-column prop="title" label="抬头" min-width="170" show-overflow-tooltip />
            <el-table-column label="金额" width="110" align="right">
              <template #default="{ row }">{{ money(row.amount) }}</template>
            </el-table-column>
            <el-table-column prop="invoiceTypeDesc" label="类型" width="150" />
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" :type="invoiceStatusType(row.status)">{{ row.statusDesc }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="凭证" width="110">
              <template #default="{ row }">
                <el-link v-if="row.voucherUrl" type="primary" :underline="false" @click="viewVoucher(row)">查看凭证</el-link>
                <span v-else class="tiny">—</span>
              </template>
            </el-table-column>
            <el-table-column prop="remark" label="备注" min-width="150" show-overflow-tooltip />
            <el-table-column label="申请时间" width="140">
              <template #default="{ row }">{{ datetime(row.applyTime) }}</template>
            </el-table-column>
            <el-table-column label="寄出时间" width="140">
              <template #default="{ row }">{{ datetime(row.sendTime) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="100" align="right" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openInvoice(row)">状态管理</el-button>
              </template>
            </el-table-column>
            <template #empty>该月没有发票记录</template>
          </el-table>
          <div class="pager">
            <el-pagination
              v-model:current-page="invoiceQuery.pageNum"
              v-model:page-size="invoiceQuery.pageSize"
              :total="invoiceTotal"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next"
              @current-change="loadInvoices()"
              @size-change="loadInvoices(1)"
            />
          </div>
        </el-tab-pane>

        <el-tab-pane label="对账差异" name="diff">
          <div class="filter">
            <el-select v-model="diffQuery.diffType" placeholder="全部类型" clearable style="width: 170px" @change="loadDiffs">
              <el-option v-for="o in DIFF_TYPE_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
            <el-select v-model="diffQuery.level" placeholder="全部级别" clearable style="width: 120px" @change="loadDiffs">
              <el-option label="严重" value="ERROR" />
              <el-option label="警告" value="WARN" />
            </el-select>
            <el-input v-model="diffQuery.month" placeholder="月份 YYYY-MM（留空=全部）" clearable style="width: 210px" @keyup.enter="loadDiffs" />
            <el-button type="primary" @click="loadDiffs">查询</el-button>
          </div>
          <el-table :data="diffRows" border stripe size="small">
            <el-table-column label="级别" width="80">
              <template #default="{ row }">
                <el-tag size="small" :type="row.level === 'ERROR' ? 'danger' : 'warning'">
                  {{ row.level === 'ERROR' ? '严重' : '警告' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="typeDesc" label="差异类型" width="140" />
            <el-table-column prop="enterpriseName" label="企业" min-width="140" show-overflow-tooltip />
            <el-table-column label="订单 / 账单" min-width="200">
              <template #default="{ row }">
                <div class="mono">{{ row.orderNo || '-' }}</div>
                <div class="tiny mono">{{ row.billNo || row.billMonth }}</div>
              </template>
            </el-table-column>
            <el-table-column label="差额" width="110" align="right">
              <template #default="{ row }">{{ money(row.diffAmount) }}</template>
            </el-table-column>
            <el-table-column prop="message" label="说明" min-width="280" show-overflow-tooltip />
            <template #empty>没有对账差异，账目是平的</template>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog v-model="receiveVisible" title="标记收款" width="480px">
      <el-form :model="receiveForm" label-width="110px">
        <el-form-item label="企业 / 账单">
          <div class="mono">{{ receiveForm.enterpriseName }} · {{ receiveForm.billNo }}</div>
        </el-form-item>
        <el-form-item label="应收">
          <b class="price">{{ money(receiveForm.receivable) }}</b>
        </el-form-item>
        <el-form-item label="确认收款额" required>
          <el-input-number v-model="receiveForm.receivedAmount" :min="0" :max="Number(receiveForm.receivable || 0)" :precision="2" :step="100" style="width: 100%" />
        </el-form-item>
        <el-form-item label="收款方式">
          <el-select v-model="receiveForm.receiveMethod" style="width: 100%">
            <el-option v-for="o in RECEIVE_METHOD_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="receiveForm.remark" type="textarea" :rows="3" maxlength="300" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="receiveVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="doReceive">确认收款</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="invoiceVisible" title="发票状态管理" width="520px">
      <el-form :model="invoiceForm" label-width="100px">
        <el-form-item label="抬头">
          <span>{{ invoiceForm.title }} · {{ money(invoiceForm.amount) }}</span>
        </el-form-item>
        <el-form-item label="当前状态">
          <el-tag size="small" :type="invoiceStatusType(invoiceForm.prevStatus)">{{ invoiceForm.prevStatusDesc || '-' }}</el-tag>
        </el-form-item>
        <el-form-item label="变更为" required>
          <el-radio-group v-model="invoiceForm.status">
            <el-radio value="ISSUED">已开</el-radio>
            <el-radio value="SENT">已寄出</el-radio>
            <el-radio value="REJECTED">驳回</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="凭证">
          <el-upload :show-file-list="false" :http-request="doUpload" accept=".jpg,.jpeg,.png,.webp,.pdf">
            <el-button size="small" :loading="uploading">选择文件上传</el-button>
          </el-upload>
          <div v-if="invoiceForm.voucherName" class="tiny">已上传：{{ invoiceForm.voucherName }}</div>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="invoiceForm.remark" type="textarea" :rows="3" maxlength="300" show-word-limit placeholder="驳回必填原因，寄出可写快递单号" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="invoiceVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="doInvoiceStatus">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getReconSummary, generateBills, getBillPage, receiveBill, getFlowPage,
  getReconInvoicePage, updateInvoiceStatus, uploadVoucher, getDiffList, exportRecon, openVoucher,
  BILL_STATUS_OPTIONS, DIFF_TYPE_OPTIONS, RECEIVE_METHOD_OPTIONS, INVOICE_STATUS_OPTIONS,
  TRANSACTION_STATUS_OPTIONS
} from '../api'
import { datetime, money } from '@/utils/format'

const loading = ref(false)
const generating = ref(false)
const exporting = ref(false)
const submitting = ref(false)
const uploading = ref(false)
const tab = ref('bill')

const month = ref(currentMonth())
const enterpriseId = ref('')
const summary = ref({})
const billRows = ref([])
const billTotal = ref(0)
const flowRows = ref([])
const flowTotal = ref(0)
const invoiceRows = ref([])
const invoiceTotal = ref(0)
const diffRows = ref([])

const billQuery = reactive({ pageNum: 1, pageSize: 10, status: '', keyword: '' })
const flowQuery = reactive({ pageNum: 1, pageSize: 10, status: '', keyword: '' })
const invoiceQuery = reactive({ pageNum: 1, pageSize: 10, status: '', keyword: '' })
const diffQuery = reactive({ diffType: '', level: '', month: '' })

const receiveVisible = ref(false)
const receiveForm = reactive({
  id: null, billNo: '', enterpriseName: '', receivable: 0, receivedAmount: 0,
  receiveMethod: 'TRANSFER', remark: ''
})

const invoiceVisible = ref(false)
const invoiceForm = reactive({
  id: null, title: '', amount: 0, prevStatus: '', prevStatusDesc: '',
  status: 'ISSUED', voucherUrl: '', voucherName: '', remark: ''
})

const rateText = computed(() => {
  const rate = summary.value.collectionRate
  return rate === null || rate === undefined ? '-' : `${Number(rate).toFixed(2)}%`
})

function currentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function entId() {
  const v = String(enterpriseId.value || '').trim()
  return v ? Number(v) : undefined
}

function billStatusType(status) {
  if (status === 'RECEIVED') return 'success'
  if (status === 'PARTIAL') return 'warning'
  return 'info'
}

function invoiceStatusType(status) {
  if (status === 'SENT') return 'success'
  if (status === 'ISSUED') return 'primary'
  if (status === 'REJECTED') return 'danger'
  return 'info'
}

async function loadSummary() {
  summary.value = (await getReconSummary({ month: month.value, enterpriseId: entId() })) || {}
}

async function loadBills(page) {
  if (page) billQuery.pageNum = page
  const data = await getBillPage({ ...billQuery, month: month.value, enterpriseId: entId() })
  billRows.value = data?.list || []
  billTotal.value = data?.total || 0
}

async function loadFlows(page) {
  if (page) flowQuery.pageNum = page
  const data = await getFlowPage({ ...flowQuery, month: month.value, enterpriseId: entId() })
  flowRows.value = data?.list || []
  flowTotal.value = data?.total || 0
}

async function loadInvoices(page) {
  if (page) invoiceQuery.pageNum = page
  const data = await getReconInvoicePage({ ...invoiceQuery, month: month.value, enterpriseId: entId() })
  invoiceRows.value = data?.list || []
  invoiceTotal.value = data?.total || 0
}

async function loadDiffs() {
  const params = { diffType: diffQuery.diffType, level: diffQuery.level, enterpriseId: entId() }
  if (diffQuery.month) params.month = diffQuery.month
  diffRows.value = (await getDiffList(params)) || []
}

async function reloadAll() {
  loading.value = true
  try {
    await loadSummary()
    await Promise.all([loadBills(1), loadFlows(1), loadInvoices(1), loadDiffs()])
  } finally {
    loading.value = false
  }
}

function onTabChange(name) {
  if (name === 'bill') loadBills(1)
  else if (name === 'flow') loadFlows(1)
  else if (name === 'invoice') loadInvoices(1)
  else loadDiffs()
}

async function doGenerate() {
  generating.value = true
  try {
    const res = await generateBills({ month: month.value, enterpriseId: entId() })
    ElMessage.success(`账单已生成：新增 ${res?.created || 0} 笔，刷新 ${res?.refreshed || 0} 笔，涉及 ${res?.enterpriseCount || 0} 家企业`)
    await reloadAll()
  } finally {
    generating.value = false
  }
}

async function doExport() {
  exporting.value = true
  try {
    await exportRecon({ month: month.value, scope: 'ALL', enterpriseId: entId() })
    ElMessage.success('导出已开始下载')
  } finally {
    exporting.value = false
  }
}

function openReceive(row) {
  receiveForm.id = row.id
  receiveForm.billNo = row.billNo
  receiveForm.enterpriseName = row.enterpriseName
  receiveForm.receivable = Number(row.receivableAmount || 0)
  receiveForm.receivedAmount = Number(row.unreceivedAmount || 0)
  receiveForm.receiveMethod = 'TRANSFER'
  receiveForm.remark = ''
  receiveVisible.value = true
}

async function doReceive() {
  submitting.value = true
  try {
    await receiveBill({
      id: receiveForm.id,
      receivedAmount: receiveForm.receivedAmount,
      receiveMethod: receiveForm.receiveMethod,
      remark: receiveForm.remark
    })
    ElMessage.success('收款已确认')
    receiveVisible.value = false
    await Promise.all([loadSummary(), loadBills(), loadDiffs()])
  } finally {
    submitting.value = false
  }
}

function openInvoice(row) {
  invoiceForm.id = row.id
  invoiceForm.title = row.title
  invoiceForm.amount = Number(row.amount || 0)
  invoiceForm.prevStatus = row.status
  invoiceForm.prevStatusDesc = row.statusDesc
  invoiceForm.status = row.status === 'APPLYING' ? 'ISSUED' : row.status
  invoiceForm.voucherUrl = ''
  invoiceForm.voucherName = row.voucherName || ''
  invoiceForm.remark = row.remark || ''
  invoiceVisible.value = true
}

async function doUpload({ file }) {
  uploading.value = true
  try {
    const url = await uploadVoucher(file)
    invoiceForm.voucherUrl = url
    invoiceForm.voucherName = String(url).split('/').pop()
    ElMessage.success('凭证已上传')
  } finally {
    uploading.value = false
  }
}

async function doInvoiceStatus() {
  if (invoiceForm.status === 'REJECTED' && !invoiceForm.remark) {
    ElMessage.warning('驳回请填写原因')
    return
  }
  submitting.value = true
  try {
    await updateInvoiceStatus({
      id: invoiceForm.id,
      status: invoiceForm.status,
      voucherUrl: invoiceForm.voucherUrl || undefined,
      remark: invoiceForm.remark || undefined
    })
    ElMessage.success('发票状态已更新')
    invoiceVisible.value = false
    await loadInvoices()
  } finally {
    submitting.value = false
  }
}

function viewVoucher(row) {
  const filename = String(row.voucherUrl || '').split('/').pop()
  if (filename) openVoucher(filename)
}

onMounted(reloadAll)
</script>

<style scoped lang="scss">
.actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.stat-row {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.stat-card {
  background: #fff;
  border-radius: 8px;
  padding: 14px 16px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);

  .label {
    font-size: 12px;
    color: #909399;
  }

  .value {
    font-size: 18px;
    font-weight: 600;
    margin-top: 6px;
    color: #303133;

    &.warn {
      color: #e6a23c;
    }

    &.danger {
      color: #f56c6c;
    }
  }

  .foot {
    font-size: 11px;
    color: #a0a6b8;
    margin-top: 4px;
  }
}

.filter {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
  flex-wrap: wrap;

  .tip {
    font-size: 12px;
    color: #909399;
  }
}

.tiny {
  font-size: 11px;
  color: #a0a6b8;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.ml4 {
  margin-left: 4px;
}

.price {
  color: #5b4be8;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

@media (max-width: 1440px) {
  .stat-row {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>

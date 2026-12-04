<template>
  <div class="page" v-loading="loading">
    <div class="page-header">
      <div>
        <div class="title">开票与对账</div>
        <div class="sub">按交付单元逐笔结算，每笔都含代扣个税明细</div>
      </div>
      <el-button type="primary" v-perm="'invoice.view'" @click="openInvoice">申请开票</el-button>
    </div>

    <div class="stat-row">
      <div class="stat-card">
        <div class="label">本月结算</div>
        <div class="value">{{ money(overview.monthPayAmount) }}</div>
      </div>
      <div class="stat-card">
        <div class="label">平台服务费</div>
        <div class="value">{{ money(overview.monthServiceFee) }}</div>
        <div class="foot" v-if="overview.freePeriod">免佣期，当前为 0</div>
      </div>
      <div class="stat-card">
        <div class="label">托管中余额</div>
        <div class="value">{{ money(overview.escrowBalance) }}</div>
      </div>
      <div class="stat-card">
        <div class="label">可开票额度</div>
        <div class="value">{{ money(quota.availableAmount) }}</div>
        <div class="foot">已开 {{ money(quota.invoicedAmount) }}</div>
      </div>
    </div>

    <div class="page-card">
      <el-tabs v-model="tab">
        <el-tab-pane label="订单对账" name="recon">
          <el-table :data="reconList" size="small">
            <el-table-column label="订单" min-width="200">
              <template #default="{ row }">
                <div>{{ row.title }}</div>
                <div class="tiny mono">{{ row.orderNo }}</div>
              </template>
            </el-table-column>
            <el-table-column prop="creatorName" label="接单人" width="110" />
            <el-table-column label="订单金额" width="110" align="right">
              <template #default="{ row }">{{ money(row.amount) }}</template>
            </el-table-column>
            <el-table-column label="已结算" width="110" align="right">
              <template #default="{ row }">{{ money(row.settledAmount) }}</template>
            </el-table-column>
            <el-table-column label="服务费" width="90" align="right">
              <template #default="{ row }">{{ money(row.serviceFee) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" :type="orderStatusType(row.status)">{{ row.statusDesc }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="开票" width="80">
              <template #default="{ row }">
                <el-tag size="small" :type="row.invoiced ? 'success' : 'info'" effect="plain">
                  {{ row.invoiced ? '已开' : '未开' }}
                </el-tag>
              </template>
            </el-table-column>
            <template #empty>暂无已完成订单</template>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="结算单" name="settlement">
          <el-table :data="settlementList" size="small">
            <el-table-column prop="settlementNo" label="结算单号" width="170">
              <template #default="{ row }"><span class="mono">{{ row.settlementNo }}</span></template>
            </el-table-column>
            <el-table-column label="订单 / 单元" min-width="200">
              <template #default="{ row }">
                <div>{{ row.title }}</div>
                <div class="tiny">{{ row.unitName }}</div>
              </template>
            </el-table-column>
            <el-table-column label="结算金额" width="110" align="right">
              <template #default="{ row }">{{ money(row.amount) }}</template>
            </el-table-column>
            <el-table-column label="服务费" width="90" align="right">
              <template #default="{ row }">{{ money(row.serviceFee) }}</template>
            </el-table-column>
            <el-table-column label="代扣个税" width="100" align="right">
              <template #default="{ row }">{{ money(row.taxAmount) }}</template>
            </el-table-column>
            <el-table-column label="实付" width="110" align="right">
              <template #default="{ row }"><b>{{ money(row.netAmount) }}</b></template>
            </el-table-column>
            <el-table-column label="结算时间" width="150">
              <template #default="{ row }">{{ datetime(row.settleTime) }}</template>
            </el-table-column>
            <template #empty>暂无结算单</template>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="发票" name="invoice">
          <el-table :data="invoiceList" size="small">
            <el-table-column prop="title" label="抬头" min-width="180" />
            <el-table-column label="金额" width="110" align="right">
              <template #default="{ row }">{{ money(row.amount) }}</template>
            </el-table-column>
            <el-table-column prop="invoiceTypeDesc" label="类型" width="150" />
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" :type="row.status === 'ISSUED' ? 'success' : row.status === 'REJECTED' ? 'danger' : 'warning'">
                  {{ row.statusDesc }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="申请时间" width="150">
              <template #default="{ row }">{{ datetime(row.applyTime) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="90" align="right">
              <template #default="{ row }">
                <el-link v-if="row.fileUrl" type="primary" :underline="false" :href="row.fileUrl" target="_blank">
                  下载
                </el-link>
                <span v-else class="text-muted tiny">—</span>
              </template>
            </el-table-column>
            <template #empty>还没有开票记录</template>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- 申请开票 -->
    <el-dialog v-model="invoiceVisible" title="申请开票" width="560px">
      <el-form :model="invoiceForm" label-width="100px">
        <el-form-item label="可开额度">
          <b class="price">{{ money(quota.availableAmount) }}</b>
        </el-form-item>
        <el-form-item label="开票金额" required>
          <el-input-number v-model="invoiceForm.amount" :min="0" :max="Number(quota.availableAmount || 0)" :step="100" style="width: 100%" />
        </el-form-item>
        <el-form-item label="发票类型" required>
          <el-radio-group v-model="invoiceForm.invoiceType">
            <el-radio value="SPECIAL">增值税专用发票</el-radio>
            <el-radio value="NORMAL">增值税普通发票</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="抬头" required>
          <el-input v-model="invoiceForm.title" />
        </el-form-item>
        <el-form-item label="税号" required>
          <el-input v-model="invoiceForm.taxNo" />
        </el-form-item>
        <el-form-item label="开户行信息">
          <el-input v-model="invoiceForm.bankInfo" />
        </el-form-item>
        <el-form-item label="地址电话">
          <el-input v-model="invoiceForm.addressInfo" />
        </el-form-item>
        <el-form-item label="接收邮箱" required>
          <el-input v-model="invoiceForm.email" />
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon>
        <template #title>平台向企业开「信息技术服务费」6% 专票，开具后推送至邮箱</template>
      </el-alert>
      <template #footer>
        <el-button @click="invoiceVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="doInvoice">提交申请</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getOverview, getReconPage, getSettlementPage, getInvoiceQuota, applyInvoice, getInvoicePage
} from '@/features/finance/api'
import { money, datetime, orderStatusType } from '@/utils/format'

const loading = ref(false)
const submitting = ref(false)
const tab = ref('recon')
const overview = ref({})
const quota = ref({})
const reconList = ref([])
const settlementList = ref([])
const invoiceList = ref([])
const invoiceVisible = ref(false)

const invoiceForm = reactive({
  amount: 0,
  invoiceType: 'SPECIAL',
  title: '',
  taxNo: '',
  bankInfo: '',
  addressInfo: '',
  email: ''
})

async function load() {
  loading.value = true
  try {
    overview.value = await getOverview()
    quota.value = await getInvoiceQuota()
    reconList.value = (await getReconPage({ pageSize: 50 })).list || []
    settlementList.value = (await getSettlementPage({ pageSize: 50 })).list || []
    invoiceList.value = (await getInvoicePage({ pageSize: 50 })).list || []
  } finally {
    loading.value = false
  }
}

function openInvoice() {
  invoiceForm.amount = Number(quota.value.availableAmount || 0)
  invoiceForm.title = quota.value.defaultTitle || ''
  invoiceForm.taxNo = quota.value.defaultTaxNo || ''
  invoiceForm.bankInfo = quota.value.defaultBankInfo || ''
  invoiceForm.addressInfo = quota.value.defaultAddress || ''
  invoiceForm.email = quota.value.defaultEmail || ''
  invoiceVisible.value = true
}

async function doInvoice() {
  submitting.value = true
  try {
    await applyInvoice(invoiceForm)
    ElMessage.success('已提交开票申请')
    invoiceVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.tiny {
  font-size: 11px;
  color: #a0a6b8;
  margin-top: 2px;
}

.price {
  color: #5b4be8;
  font-size: 16px;
}
</style>

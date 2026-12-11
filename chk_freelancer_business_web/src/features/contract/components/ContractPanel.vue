<template>
  <div class="page-card mb14">
    <div class="card-title">
      <span>电子合同与验收单</span>
      <el-tag v-if="contract.contractNo" size="small" type="info" class="mono">{{ contract.contractNo }}</el-tag>
    </div>

    <el-alert v-if="loadError" type="warning" :closable="false" show-icon class="mb12">
      {{ loadError }}
    </el-alert>

    <el-alert
      v-else-if="contract.contractStatus === 'PENDING'"
      type="info"
      :closable="false"
      show-icon
      class="mb12"
    >
      {{ contract.contractStatusDesc || '协议生成中，请稍后刷新' }}
    </el-alert>

    <template v-else>
      <el-descriptions :column="3" border size="small">
        <el-descriptions-item label="协议状态">
          <el-tag size="small" :type="contractStatusType">{{ contract.contractStatusDesc || '—' }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="签署进度">{{ contract.signStatusDesc || '—' }}</el-descriptions-item>
        <el-descriptions-item label="验收单">
          {{ contract.acceptanceStatusDesc || '暂无验收单' }}
        </el-descriptions-item>
        <el-descriptions-item label="需求方">{{ contract.partyAName || '—' }}</el-descriptions-item>
        <el-descriptions-item label="创作者">{{ contract.partyBName || '—' }}</el-descriptions-item>
        <el-descriptions-item label="协议金额">{{ money(contract.totalAmount) }}</el-descriptions-item>
        <el-descriptions-item label="分成口径" :span="3">
          平台服务费率 {{ percent(contract.serviceFeeRate) }}　服务费 {{ money(contract.serviceFee) }}
          <span class="tiny">（下单时固化，之后改规则不影响本单）</span>
        </el-descriptions-item>
      </el-descriptions>

      <el-collapse class="mb12">
        <el-collapse-item title="查看交付标准与版权条款（协议快照，不可修改）" name="terms">
          <div class="terms-block">
            <div class="terms-title">交付标准</div>
            <div class="terms-text">{{ contract.deliverStandard || '—' }}</div>
            <div class="terms-title">版权与使用</div>
            <div class="terms-text">{{ contract.copyrightClause || '—' }}</div>
            <div class="tiny">条款版本 {{ contract.clauseVersion || 'v1' }} · 生成时间 {{ datetime(contract.generatedTime) }}</div>
          </div>
        </el-collapse-item>
      </el-collapse>

      <div class="ops">
        <el-button
          v-if="contract.contractId"
          type="primary"
          plain
          size="small"
          :loading="downloading === 'contract'"
          @click="downloadPdf('contract')"
        >
          下载服务协议 PDF
        </el-button>
        <el-button
          v-if="contract.contractId"
          size="small"
          :loading="downloading === 'contractHtml'"
          @click="downloadHtml('contract')"
        >
          打印版（HTML）
        </el-button>
        <el-button size="small" :loading="exporting" @click="exportZip">导出争议证据包</el-button>
        <span v-if="contract.pdfAvailable === false" class="tiny">
          当前服务器未配置中文字体，PDF 会自动降级为可打印页面
        </span>
      </div>

      <div v-if="contract.canSign" class="sign-box">
        <div class="sign-title">在线签署</div>
        <el-checkbox v-model="sign.agreed">我已阅读并同意《服务协议》全部条款，确认以电子方式签署</el-checkbox>
        <div class="sign-form">
          <el-input v-model="sign.signName" placeholder="签署人姓名" maxlength="32" />
          <el-input v-model="sign.signPhone" placeholder="手机号（仅用于存证）" maxlength="11" />
          <el-button type="primary" :disabled="!sign.agreed" :loading="signing" @click="submitSign">
            提交签署
          </el-button>
        </div>
        <div class="tiny">
          签署将记录姓名、手机号、时间戳与 IP 作为存证，不接入第三方 CA；{' '}
          <el-link type="primary" :underline="false" @click="downloadHtml('contract')">签署前预览全文</el-link>
        </div>
      </div>

      <el-table :data="contract.acceptances || []" size="small" class="mt12">
        <el-table-column prop="acceptanceNo" label="验收单号" width="170" />
        <el-table-column prop="unitName" label="交付单元" min-width="140" />
        <!-- DEMA13：验收单表头按内容类型显示（图片/视频/镜头/文案），不再写死「镜头」 -->
        <el-table-column :label="contract.contentTypeDesc || '素材'" width="110" align="center">
          <template #default="{ row }">
            <span class="mono">{{ row.shotPassed }}/{{ row.shotTotal }}</span>
            <span v-if="row.shotRework" class="tiny">（返工 {{ row.shotRework }}）</span>
          </template>
        </el-table-column>
        <el-table-column prop="accepterName" label="验收人" width="100" />
        <el-table-column label="验收时间" width="160">
          <template #default="{ row }">{{ datetime(row.acceptTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" align="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="downloadAcceptanceFile(row, true)">PDF</el-button>
            <el-button link @click="downloadAcceptanceFile(row, false)">打印版</el-button>
          </template>
        </el-table-column>
        <template #empty>单元验收通过后自动出具验收单</template>
      </el-table>
    </template>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  downloadAcceptance,
  downloadContract,
  exportEvidencePackage,
  getOrderContract,
  signContract
} from '@/features/contract/api'
import { money, datetime } from '@/utils/format'

const props = defineProps({
  // DEMA7：父组件订单详情是异步加载的，detail.id 在首帧还是 undefined，
  // 这里不能声明 required 后直接 onMounted 请求，否则会打 /api/business/contract/order/undefined。
  orderId: { type: [Number, String], default: null }
})

const contract = ref({})
const loading = ref(false)
const loadError = ref('')
const downloading = ref('')
const signing = ref(false)
const exporting = ref(false)
const sign = reactive({ agreed: false, signName: '', signPhone: '' })

const contractStatusType = computed(() => {
  if (contract.value.contractStatus === 'SIGNED') return 'success'
  if (contract.value.contractStatus === 'VOID') return 'danger'
  return 'warning'
})

function percent(value) {
  if (value === null || value === undefined) return '—'
  return (Number(value) * 100).toFixed(2) + '%'
}

/** orderId 是否可用：detail 异步加载完成前是 undefined / null / '' / 'undefined'，一律不发请求 */
function validOrderId(id) {
  return id !== null && id !== undefined && id !== '' && id !== 'null' && id !== 'undefined'
}

async function load() {
  const orderId = props.orderId
  if (!validOrderId(orderId)) {
    // 父组件还没拿到订单详情：保持空白，等 watch 拿到有效 id 再加载
    contract.value = {}
    loadError.value = ''
    return
  }
  loading.value = true
  loadError.value = ''
  try {
    contract.value = await getOrderContract(orderId)
  } catch (e) {
    loadError.value = e?.message || '合同信息加载失败，请稍后刷新'
  } finally {
    loading.value = false
  }
}

async function downloadPdf(kind) {
  if (kind === 'contract') {
    downloading.value = 'contract'
    try {
      const res = await downloadContract(contract.value.contractId, true)
      if (res.fallback) ElMessage.warning('服务器未配置中文字体，已打开可打印版本，请用浏览器打印为 PDF')
    } finally {
      downloading.value = ''
    }
  }
}

async function downloadHtml(kind) {
  if (kind === 'contract') {
    downloading.value = 'contractHtml'
    try {
      await downloadContract(contract.value.contractId, false)
      ElMessage.success('已打开可打印版本')
    } finally {
      downloading.value = ''
    }
  }
}

async function downloadAcceptanceFile(row, pdf) {
  const res = await downloadAcceptance(row.id, pdf)
  if (res && res.fallback) {
    ElMessage.warning('服务器未配置中文字体，已打开可打印版本')
  }
}

async function submitSign() {
  if (!sign.signName.trim()) {
    ElMessage.warning('请填写签署人姓名')
    return
  }
  if (!/^1[3-9]\d{9}$/.test(sign.signPhone.trim())) {
    ElMessage.warning('请填写正确的手机号')
    return
  }
  signing.value = true
  try {
    await signContract({
      contractId: contract.value.contractId,
      agreed: sign.agreed,
      signName: sign.signName.trim(),
      signPhone: sign.signPhone.trim()
    })
    ElMessage.success('签署成功，已留存存证信息')
    sign.agreed = false
    await load()
  } finally {
    signing.value = false
  }
}

async function exportZip() {
  exporting.value = true
  try {
    await exportEvidencePackage(props.orderId)
    ElMessage.success('证据包已开始下载')
  } finally {
    exporting.value = false
  }
}

// DEMA7：detail.id 异步到位后再加载；id 变化（切换订单）时重载，避免拿到上一条订单的合同
watch(() => props.orderId, load, { immediate: true })
</script>

<style scoped lang="scss">
.card-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
}

.mono {
  font-family: Consolas, Monaco, monospace;
}

.tiny {
  font-size: 11px;
  color: #8d94a6;
}

.mb12 {
  margin-bottom: 12px;
}

.mt12 {
  margin-top: 12px;
}

.terms-block {
  font-size: 12.5px;
  line-height: 1.8;
}

.terms-title {
  font-weight: 600;
  margin: 6px 0 2px;
}

.terms-text {
  white-space: pre-wrap;
  color: #4a5364;
  background: #fafbfd;
  border: 1px solid #f0f2f7;
  border-radius: 4px;
  padding: 8px 10px;
}

.ops {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.sign-box {
  border: 1px dashed #d9dced;
  border-radius: 6px;
  padding: 10px 12px;
  background: #fbfbfe;
}

.sign-title {
  font-weight: 600;
  font-size: 13px;
  margin-bottom: 8px;
}

.sign-form {
  display: flex;
  gap: 8px;
  margin: 8px 0;
  max-width: 560px;

  .el-input {
    max-width: 160px;
  }
}
</style>

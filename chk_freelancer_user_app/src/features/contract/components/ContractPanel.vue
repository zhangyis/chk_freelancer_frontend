<template>
  <div class="card">
    <div class="sec-title">
      电子合同与验收单
      <span v-if="c.contractNo" class="cn">{{ c.contractNo }}</span>
    </div>

    <div v-if="err" class="ct-tip warn">{{ err }}</div>

    <div v-else-if="c.contractStatus === 'PENDING'" class="ct-tip">
      {{ c.contractStatusDesc || '协议生成中，请稍后下拉刷新' }}
    </div>

    <template v-else>
      <div class="ct-row">
        <span>协议状态</span>
        <b :class="statusClass">{{ c.contractStatusDesc || '—' }}</b>
      </div>
      <div class="ct-row">
        <span>签署进度</span>
        <b>{{ c.signStatusDesc || '—' }}</b>
      </div>
      <div class="ct-row">
        <span>需求方</span>
        <b>{{ c.partyAName || '—' }}</b>
      </div>
      <div class="ct-row">
        <span>协议金额</span>
        <b class="red">{{ money(c.totalAmount) }}</b>
      </div>

      <van-collapse v-model="open" class="ct-collapse">
        <van-collapse-item title="交付标准与版权条款（下单时固化）" name="terms">
          <div class="ct-block-title">交付标准</div>
          <div class="ct-block">{{ c.deliverStandard || '—' }}</div>
          <div class="ct-block-title">版权与使用</div>
          <div class="ct-block">{{ c.copyrightClause || '—' }}</div>
          <div class="ct-dim">条款版本 {{ c.clauseVersion || 'v1' }} · 生成时间 {{ datetime(c.generatedTime) }}</div>
        </van-collapse-item>
      </van-collapse>

      <div class="ct-actions">
        <van-button size="small" type="primary" plain round @click="downloadPdf">下载协议 PDF</van-button>
        <van-button size="small" plain round @click="openHtml">打印版</van-button>
        <van-button size="small" plain round :loading="exporting" @click="exportZip">证据包</van-button>
      </div>

      <div v-if="c.canSign" class="ct-sign">
        <div class="ct-block-title">在线签署</div>
        <van-checkbox v-model="sign.agreed" shape="square" icon-size="16px" class="ct-check">
          我已阅读并同意《服务协议》全部条款，确认电子签署
        </van-checkbox>
        <van-field v-model="sign.signName" label="姓名" placeholder="签署人姓名" maxlength="32" />
        <van-field v-model="sign.signPhone" label="手机号" type="tel" placeholder="仅用于签署存证" maxlength="11" />
        <van-button
          type="primary"
          size="small"
          round
          block
          class="ct-sign-btn"
          :disabled="!sign.agreed"
          :loading="signing"
          @click="submitSign"
        >
          提交签署（存证姓名/手机号/时间/IP）
        </van-button>
      </div>

      <div v-if="(c.acceptances || []).length" class="ct-accept">
        <div class="ct-block-title">验收单</div>
        <div v-for="a in c.acceptances" :key="a.id" class="ct-accept-row">
          <div class="ct-accept-head">
            <span class="ct-no">{{ a.acceptanceNo }}</span>
            <span class="ct-st">{{ a.shotPassed }}/{{ a.shotTotal }} 镜</span>
          </div>
          <div class="ct-accept-meta">
            {{ a.unitName }} · 验收人 {{ a.accepterName || '-' }} · {{ datetime(a.acceptTime) }}
          </div>
          <div class="ct-accept-ops">
            <van-button size="mini" plain round @click="downloadAcc(a, true)">PDF</van-button>
            <van-button size="mini" plain round @click="downloadAcc(a, false)">打印版</van-button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { showToast } from 'vant'
import {
  downloadAcceptance,
  downloadContract,
  exportEvidencePackage,
  getOrderContract,
  signContract
} from '@/features/contract/api'
import { money, datetime } from '@/shared/format'

const props = defineProps({ orderId: { type: [Number, String], required: true } })
const emit = defineEmits(['signed'])

const c = ref({})
const err = ref('')
const open = ref([])
const signing = ref(false)
const exporting = ref(false)
const sign = reactive({ agreed: false, signName: '', signPhone: '' })

const statusClass = computed(() => (c.value.contractStatus === 'SIGNED' ? 'ok' : 'warn'))

async function load() {
  err.value = ''
  try {
    c.value = await getOrderContract(props.orderId)
  } catch (e) {
    err.value = e?.message || '合同信息加载失败'
  }
}

async function downloadPdf() {
  const res = await downloadContract(c.value.contractId, true)
  if (res?.fallback) showToast('已打开可打印版本，可另存为 PDF')
}

async function openHtml() {
  await downloadContract(c.value.contractId, false)
  showToast('已打开可打印版本')
}

async function downloadAcc(row, pdf) {
  const res = await downloadAcceptance(row.id, pdf)
  if (res?.fallback) showToast('已打开可打印版本')
}

async function submitSign() {
  if (!sign.signName.trim()) {
    showToast('请填写签署人姓名')
    return
  }
  if (!/^1[3-9]\d{9}$/.test(sign.signPhone.trim())) {
    showToast('请填写正确的手机号')
    return
  }
  signing.value = true
  try {
    await signContract({
      contractId: c.value.contractId,
      agreed: sign.agreed,
      signName: sign.signName.trim(),
      signPhone: sign.signPhone.trim()
    })
    showToast('签署成功')
    sign.agreed = false
    await load()
    emit('signed')
  } finally {
    signing.value = false
  }
}

async function exportZip() {
  exporting.value = true
  try {
    await exportEvidencePackage(props.orderId)
    showToast('证据包已开始下载')
  } finally {
    exporting.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.cn {
  margin-left: 6px;
  font-size: 11px;
  color: #999;
  font-weight: 400;
}

.ct-tip {
  font-size: 12px;
  color: #666;
  background: #f6f7fb;
  border-radius: 6px;
  padding: 8px 10px;
}

.ct-tip.warn {
  color: #c08000;
  background: #fff8e6;
}

.ct-row {
  display: flex;
  justify-content: space-between;
  font-size: 12.5px;
  padding: 5px 0;
  border-bottom: 1px dashed #f2f3f7;
}

.ct-row span {
  color: #8d94a6;
}

.ok {
  color: #22a06b;
}

.warn {
  color: #e6a23c;
}

.red {
  color: #e5484d;
}

.ct-collapse {
  margin: 6px 0;
}

.ct-block-title {
  font-size: 12.5px;
  font-weight: 600;
  margin: 6px 0 4px;
}

.ct-block {
  font-size: 12px;
  line-height: 1.8;
  color: #4a5364;
  white-space: pre-wrap;
  background: #fafbfd;
  border-radius: 6px;
  padding: 8px 10px;
}

.ct-dim {
  font-size: 11px;
  color: #9aa1b1;
  margin-top: 6px;
}

.ct-actions {
  display: flex;
  gap: 8px;
  margin: 8px 0 4px;
}

.ct-sign {
  margin-top: 10px;
  border: 1px dashed #dddff0;
  border-radius: 8px;
  padding: 8px 10px 10px;
  background: #fbfbfe;
}

.ct-check {
  font-size: 12px;
  margin-bottom: 4px;
}

.ct-sign-btn {
  margin-top: 8px;
}

.ct-accept {
  margin-top: 8px;
}

.ct-accept-row {
  border: 1px solid #f0f1f7;
  border-radius: 8px;
  padding: 8px 10px;
  margin-bottom: 8px;
}

.ct-accept-head {
  display: flex;
  justify-content: space-between;
  font-size: 12.5px;
  font-weight: 600;
}

.ct-no {
  font-family: Consolas, Monaco, monospace;
  font-size: 12px;
}

.ct-st {
  color: #22a06b;
}

.ct-accept-meta {
  font-size: 11.5px;
  color: #8d94a6;
  margin: 4px 0 6px;
}

.ct-accept-ops {
  display: flex;
  gap: 8px;
}
</style>

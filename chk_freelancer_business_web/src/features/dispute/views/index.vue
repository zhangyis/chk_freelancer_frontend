<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">争议处理</div>
        <div class="sub">先与对方在站内沟通 48 小时，无果再申请平台介入；平台只按规则裁决，不做道德判断</div>
      </div>
    </div>

    <div class="page-card">
      <el-table :data="list" v-loading="loading">
        <el-table-column prop="disputeNo" label="争议单号" width="170">
          <template #default="{ row }"><span class="mono">{{ row.disputeNo }}</span></template>
        </el-table-column>
        <el-table-column label="订单" min-width="200">
          <template #default="{ row }">
            <div>{{ row.orderTitle }}</div>
            <div class="tiny mono">{{ row.orderNo }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="creatorName" label="接单人" width="110" />
        <el-table-column prop="disputeType" label="类型" width="100" />
        <el-table-column label="诉求金额" width="110" align="right">
          <template #default="{ row }">{{ money(row.claimAmount) }}</template>
        </el-table-column>
        <el-table-column label="阶段" width="150">
          <template #default="{ row }">
            <el-tag size="small" :type="row.stage === 'CLOSED' ? 'success' : 'danger'">
              {{ row.stageDesc }}
            </el-tag>
            <div v-if="row.hoursToDeadline !== null && row.hoursToDeadline !== undefined" class="tiny">
              {{ countdown(row.hoursToDeadline) }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" align="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">查看</el-button>
          </template>
        </el-table-column>
        <template #empty>没有争议记录</template>
      </el-table>
    </div>

    <el-drawer v-model="drawerVisible" title="争议详情" size="560px">
      <div v-if="detail.id" v-loading="detailLoading">
        <div class="d-head">
          <span class="mono">{{ detail.disputeNo }}</span>
          <el-tag size="small" :type="detail.status === 'CLOSED' ? 'success' : 'danger'">
            {{ detail.stageDesc }}
          </el-tag>
        </div>

        <el-descriptions :column="2" border size="small" class="mt12">
          <el-descriptions-item label="订单">{{ detail.orderTitle }}</el-descriptions-item>
          <el-descriptions-item label="订单金额">{{ money(detail.orderAmount) }}</el-descriptions-item>
          <el-descriptions-item label="争议类型">{{ detail.disputeType }}</el-descriptions-item>
          <el-descriptions-item label="诉求金额">{{ money(detail.claimAmount) }}</el-descriptions-item>
          <el-descriptions-item label="问题描述" :span="2">{{ detail.description }}</el-descriptions-item>
          <el-descriptions-item label="处理结果" :span="2" v-if="detail.result">{{ detail.result }}</el-descriptions-item>
        </el-descriptions>

        <div class="section-title mt14">处理进度</div>
        <el-steps direction="vertical" :active="activeStep" finish-status="success">
          <el-step
            v-for="s in detail.stages || []"
            :key="s.stage"
            :title="s.stageDesc"
            :description="s.desc + (s.deadline ? ' · 截止 ' + datetime(s.deadline) : '')"
          />
        </el-steps>

        <div class="section-title mt14">证据</div>
        <div v-for="e in detail.evidences || []" :key="e.id" class="evidence">
          <el-tag size="small" effect="plain">{{ e.uploaderName }}</el-tag>
          <span class="text">{{ e.content || e.fileUrl }}</span>
        </div>
        <el-empty v-if="!detail.evidences?.length" description="暂无证据" :image-size="50" />

        <div class="section-title mt14" v-if="detail.status !== 'CLOSED'">操作</div>
        <div class="actions" v-if="detail.status !== 'CLOSED'">
          <el-button @click="doAction('EVIDENCE')">补充证据</el-button>
          <el-button v-if="detail.stage === 'NEGOTIATING'" type="warning" @click="doAction('ESCALATE')">
            申请平台介入
          </el-button>
          <el-button type="primary" @click="doAction('AGREE')">协商一致</el-button>
          <el-button type="danger" plain @click="doAction('CLOSE')">撤销争议</el-button>
        </div>
        <el-alert
          v-if="detail.status !== 'CLOSED'"
          type="info"
          :closable="false"
          class="mt12"
          title="争议期间对应资金冻结、交付倒计时暂停。协商一致或撤销后订单回到履约中。"
        />
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getDisputePage, getDisputeDetail, disputeAction } from '@/features/dispute/api'
import { money, datetime, countdown } from '@/utils/format'

const loading = ref(false)
const detailLoading = ref(false)
const list = ref([])
const drawerVisible = ref(false)
const detail = ref({})

const activeStep = computed(() => {
  const map = { NEGOTIATING: 0, MEDIATING: 1, ARBITRATING: 2, CLOSED: 3 }
  return map[detail.value.stage] ?? 0
})

async function load() {
  loading.value = true
  try {
    const data = await getDisputePage({ pageNum: 1, pageSize: 50 })
    list.value = data.list || []
  } finally {
    loading.value = false
  }
}

async function openDetail(row) {
  drawerVisible.value = true
  detailLoading.value = true
  try {
    detail.value = await getDisputeDetail(row.id)
  } finally {
    detailLoading.value = false
  }
}

async function doAction(action) {
  const labels = { AGREE: '协商一致', ESCALATE: '申请平台介入', EVIDENCE: '补充证据', CLOSE: '撤销争议' }
  let remark = ''
  if (action !== 'ESCALATE') {
    const res = await ElMessageBox.prompt(`请填写${labels[action]}的说明：`, labels[action], {
      inputPlaceholder: action === 'EVIDENCE' ? '补充的事实或证据说明' : '说明'
    })
    remark = res.value
  } else {
    await ElMessageBox.confirm('申请平台介入后进入调解阶段，由客服出调解方案，确定？', '申请平台介入', {
      type: 'warning'
    })
  }
  await disputeAction({ disputeId: detail.value.id, action, remark })
  ElMessage.success('已提交')
  openDetail({ id: detail.value.id })
  load()
}

onMounted(load)
</script>

<style scoped lang="scss">
.tiny {
  font-size: 11px;
  color: #a0a6b8;
  margin-top: 2px;
}

.d-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 10px;
}

.mt12 {
  margin-top: 12px;
}

.mt14 {
  margin-top: 14px;
}

.evidence {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 5px 0;
  font-size: 12px;

  .text {
    color: #6b7280;
  }
}

.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
</style>

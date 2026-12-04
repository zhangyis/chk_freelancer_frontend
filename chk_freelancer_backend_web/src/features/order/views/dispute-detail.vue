<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">争议详情</div>
        <div class="sub">GET /api/backend/dispute/{id} · 只读（争议信息 / 证据 / 处理记录）</div>
      </div>
      <el-button @click="back">返回列表</el-button>
    </div>

    <el-result v-if="missed" icon="info" title="接口待实现">
      <template #sub-title>backend 9902 未响应详情接口，请确认服务已启动。</template>
    </el-result>

    <template v-else>
      <div class="page-card">
        <div class="sec-title">争议信息</div>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="争议编号"><span class="mono">{{ detail.disputeNo || '-' }}</span></el-descriptions-item>
          <el-descriptions-item label="订单号"><span class="mono">{{ detail.orderNo || '-' }}</span></el-descriptions-item>
          <el-descriptions-item label="订单标题">{{ detail.orderTitle || '-' }}</el-descriptions-item>
          <el-descriptions-item label="发起方">{{ INITIATOR_LABEL[detail.initiatorType] || detail.initiatorType || '-' }}</el-descriptions-item>
          <el-descriptions-item label="争议类型">{{ detail.disputeType || '-' }}</el-descriptions-item>
          <el-descriptions-item label="订单金额">{{ money(detail.orderAmount) }}</el-descriptions-item>
          <el-descriptions-item label="诉求金额">{{ money(detail.claimAmount) }}</el-descriptions-item>
          <el-descriptions-item label="当前阶段">
            <el-tag effect="plain" :type="detail.stage === 'CLOSED' ? 'success' : 'warning'">
              {{ detail.stageDesc || detail.stage || '-' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="状态">{{ detail.status || '-' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ datetime(detail.createdTime) }}</el-descriptions-item>
          <el-descriptions-item label="关闭时间">{{ datetime(detail.closeTime) }}</el-descriptions-item>
          <el-descriptions-item label="处理人">{{ detail.handlerName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="争议描述" :span="3">{{ detail.description || '-' }}</el-descriptions-item>
        </el-descriptions>
      </div>

      <div class="page-card">
        <div class="sec-title">证据材料</div>
        <el-table :data="detail.evidences || []" border size="small">
          <el-table-column label="上传方" width="120">
            <template #default="{ row }">{{ INITIATOR_LABEL[row.uploaderType] || row.uploaderType || '-' }}</template>
          </el-table-column>
          <el-table-column prop="content" label="说明" min-width="220" show-overflow-tooltip />
          <el-table-column label="附件" min-width="180">
            <template #default="{ row }">
              <el-link v-if="row.fileUrl" type="primary" :href="row.fileUrl" target="_blank">查看文件</el-link>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="时间" width="160">
            <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
          </el-table-column>
        </el-table>
        <div v-if="!(detail.evidences || []).length" class="empty">暂无证据材料</div>
      </div>

      <div class="page-card">
        <div class="sec-title">处理记录</div>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="协商截止">{{ datetime(detail.negotiateDeadline) }}</el-descriptions-item>
          <el-descriptions-item label="调解截止">{{ datetime(detail.mediateDeadline) }}</el-descriptions-item>
          <el-descriptions-item label="仲裁截止">{{ datetime(detail.arbitrateDeadline) }}</el-descriptions-item>
          <el-descriptions-item label="处理结果" :span="2">{{ detail.result || '-' }}</el-descriptions-item>
          <el-descriptions-item label="结果金额">{{ money(detail.resultAmount) }}</el-descriptions-item>
        </el-descriptions>
        <div class="timeline-tip">说明：协商 / 调解 / 仲裁各阶段截止时间与处理结果构成当前处理记录；后台只读，处理动作留到演示后。</div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { disputeDetail } from '../api'
import { datetime, money } from '@/utils/format'

const INITIATOR_LABEL = { ENTERPRISE: '企业', CREATOR: '创作者', PLATFORM: '平台' }

const route = useRoute()
const router = useRouter()
const detail = ref({})
const missed = ref(false)

async function load() {
  try {
    detail.value = (await disputeDetail(route.params.id)) || {}
    missed.value = false
  } catch (e) {
    if (e?.response?.status === 404) missed.value = true
  }
}

function back() {
  router.push('/dispute')
}

onMounted(load)
</script>

<style scoped lang="scss">
.page-card {
  margin-bottom: 14px;
}

.sec-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
}

.timeline-tip {
  margin-top: 10px;
  font-size: 12px;
  color: #909399;
}

.empty {
  padding: 16px;
  text-align: center;
  color: #909399;
  font-size: 13px;
}
</style>

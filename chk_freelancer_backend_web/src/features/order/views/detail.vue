<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">订单详情</div>
        <div class="sub">GET /api/backend/order/{id} · 只读（含交付单元 / 镜头验收 / 结算摘要）</div>
      </div>
      <el-button @click="back">返回列表</el-button>
    </div>

    <el-result v-if="missed" icon="info" title="接口待实现">
      <template #sub-title>backend 9902 未响应详情接口，请确认服务已启动。</template>
    </el-result>

    <template v-else>
      <div class="page-card">
        <div class="sec-title">订单信息</div>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="订单号"><span class="mono">{{ detail.orderNo || '-' }}</span></el-descriptions-item>
          <el-descriptions-item label="标题" :span="2">{{ detail.title || '-' }}</el-descriptions-item>
          <el-descriptions-item label="需求 ID">{{ detail.demandId || '-' }}</el-descriptions-item>
          <el-descriptions-item label="需求方企业">{{ detail.enterpriseName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="创作者">{{ detail.creatorName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="来源">{{ detail.source || '-' }}</el-descriptions-item>
          <el-descriptions-item label="交付类型">{{ detail.deliverType || '-' }}</el-descriptions-item>
          <el-descriptions-item label="验收粒度">{{ detail.acceptGranularity || '-' }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag effect="plain" type="info">{{ detail.statusDesc || detail.status || '-' }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="镜头总数">{{ detail.shotTotal ?? '-' }}</el-descriptions-item>
          <el-descriptions-item label="A / B / C 镜">{{ detail.shotA ?? '-' }} / {{ detail.shotB ?? '-' }} / {{ detail.shotC ?? '-' }}</el-descriptions-item>
          <el-descriptions-item label="返工次数上限">{{ detail.reworkLimit ?? '-' }}</el-descriptions-item>
        </el-descriptions>
      </div>

      <div class="page-card">
        <div class="sec-title">金额与时间</div>
        <el-descriptions :column="4" border>
          <el-descriptions-item label="订单总额">{{ money(detail.totalAmount) }}</el-descriptions-item>
          <el-descriptions-item label="托管金额">{{ money(detail.escrowAmount) }}</el-descriptions-item>
          <el-descriptions-item label="已结算金额">{{ money(detail.settledAmount) }}</el-descriptions-item>
          <el-descriptions-item label="已退款金额">{{ money(detail.refundedAmount) }}</el-descriptions-item>
          <el-descriptions-item label="平台服务费">{{ money(detail.serviceFee) }}</el-descriptions-item>
          <el-descriptions-item label="指派时间">{{ datetime(detail.assignTime) }}</el-descriptions-item>
          <el-descriptions-item label="截止时间">{{ datetime(detail.deadline) }}</el-descriptions-item>
          <el-descriptions-item label="验收时间">{{ datetime(detail.acceptTime) }}</el-descriptions-item>
          <el-descriptions-item label="结算时间">{{ datetime(detail.settleTime) }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ datetime(detail.createdTime) }}</el-descriptions-item>
        </el-descriptions>
      </div>

      <div class="page-card">
        <div class="sec-title">镜头验收统计</div>
        <div class="stat-row">
          <div class="stat"><span>镜头总数</span><b>{{ stat.total ?? 0 }}</b></div>
          <div class="stat"><span>已通过</span><b class="ok">{{ stat.passed ?? 0 }}</b></div>
          <div class="stat"><span>待验收</span><b class="warn">{{ stat.waitAccept ?? 0 }}</b></div>
          <div class="stat"><span>返工中</span><b class="bad">{{ stat.rework ?? 0 }}</b></div>
          <div class="stat"><span>待交付</span><b>{{ stat.waitDeliver ?? 0 }}</b></div>
        </div>
      </div>

      <div class="page-card">
        <div class="sec-title">交付单元（交付与验收记录）</div>
        <el-table :data="detail.units || []" border size="small">
          <el-table-column label="序号" width="70">
            <template #default="{ row }">{{ row.seq ?? '-' }}</template>
          </el-table-column>
          <el-table-column prop="unitType" label="单元类型" width="110" />
          <el-table-column prop="name" label="名称" min-width="160" show-overflow-tooltip />
          <el-table-column prop="shotCount" label="镜头数" width="90" />
          <el-table-column label="金额" min-width="120">
            <template #default="{ row }">{{ money(row.amount) }}</template>
          </el-table-column>
          <el-table-column prop="status" label="状态" width="110" />
          <el-table-column prop="reworkUsed" label="已返工次数" width="110" />
          <el-table-column label="交付时间" width="160">
            <template #default="{ row }">{{ datetime(row.deliverTime) }}</template>
          </el-table-column>
          <el-table-column label="验收时间" width="160">
            <template #default="{ row }">{{ datetime(row.acceptTime) }}</template>
          </el-table-column>
          <el-table-column label="结算时间" width="160">
            <template #default="{ row }">{{ datetime(row.settleTime) }}</template>
          </el-table-column>
        </el-table>
        <div v-if="!(detail.units || []).length" class="empty">暂无交付单元</div>
      </div>

      <div class="page-card">
        <div class="sec-title">结算信息（摘要）</div>
        <el-descriptions :column="4" border>
          <el-descriptions-item label="结算单笔数">{{ finance.settlementCount ?? 0 }}</el-descriptions-item>
          <el-descriptions-item label="结算单金额">{{ money(finance.settlementAmount) }}</el-descriptions-item>
          <el-descriptions-item label="已结算金额">{{ money(finance.settledAmount) }}</el-descriptions-item>
          <el-descriptions-item label="资金流水笔数">{{ finance.transactionCount ?? 0 }}</el-descriptions-item>
        </el-descriptions>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { orderDetail } from '../api'
import { datetime, money } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const detail = ref({})
const missed = ref(false)

const stat = computed(() => detail.value.shotStat || {})
const finance = computed(() => detail.value.finance || {})

async function load() {
  try {
    detail.value = (await orderDetail(route.params.id)) || {}
    missed.value = false
  } catch (e) {
    if (e?.response?.status === 404) missed.value = true
  }
}

function back() {
  router.push('/order')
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

.stat-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.stat {
  flex: 1 1 120px;
  background: #f5f7fa;
  border-radius: 6px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;

  span {
    font-size: 12px;
    color: #909399;
  }

  b {
    font-size: 20px;
    color: #303133;

    &.ok { color: #67c23a; }
    &.warn { color: #e6a23c; }
    &.bad { color: #f56c6c; }
  }
}

.empty {
  padding: 16px;
  text-align: center;
  color: #909399;
  font-size: 13px;
}
</style>

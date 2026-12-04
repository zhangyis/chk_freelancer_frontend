<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">工作台</div>
        <div class="sub">平台侧待办与资金概览（实时取数）</div>
      </div>
      <el-tag :type="health.ok ? 'success' : 'danger'" effect="plain">
        backend 服务 {{ health.ok ? '在线' : '未响应' }}
      </el-tag>
    </div>

    <div class="stat-row">
      <div v-for="s in stats" :key="s.label" class="stat-card">
        <div class="label">{{ s.label }}</div>
        <div class="value">{{ s.value }}</div>
        <div class="foot">{{ s.foot }}</div>
      </div>
    </div>

    <div class="page-card">
      <div class="sec-title">快捷入口</div>
      <div class="quick">
        <el-button @click="go('/audit/subject')">主体认证审核</el-button>
        <el-button @click="go('/audit/demand')">需求审核</el-button>
        <el-button @click="go('/order')">订单管理</el-button>
        <el-button @click="go('/dispute')">争议中心</el-button>
        <el-button @click="go('/finance/service-fee')">平台服务费</el-button>
      </div>
      <div class="tip">
        <p>数据取自后台只读列表接口（主体 / 需求 / 争议 / 结算单），无独立统计接口，口径与列表页一致。</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import service from '@/utils/request'
import { pageEnterprise } from '@/features/enterprise/api'
import { pageDemand } from '@/features/demand/api'
import { pageDispute } from '@/features/order/api'
import { pageServiceFee } from '@/features/finance/api'
import { money } from '@/utils/format'

const router = useRouter()
const health = ref({ ok: false, data: null })

const stats = ref([
  { label: '待审主体', value: '—', foot: '加载中' },
  { label: '待审需求', value: '—', foot: '加载中' },
  { label: '争议处理中', value: '—', foot: '加载中' },
  { label: '待结算金额', value: '—', foot: '加载中' }
])

const go = (p) => router.push(p)

/** 单个指标取数失败不影响其它卡片 */
async function loadStat(index, foot, fn) {
  try {
    const value = await fn()
    stats.value[index] = { ...stats.value[index], value, foot }
  } catch (e) {
    stats.value[index] = { ...stats.value[index], value: '—', foot: '取数失败' }
  }
}

onMounted(async () => {
  try {
    const data = await service.get('/api/admin/health')
    health.value = { ok: true, data }
  } catch (e) {
    health.value = { ok: false, data: null }
  }

  await Promise.all([
    loadStat(0, '待审核主体数', async () => (await pageEnterprise({ pageNum: 1, pageSize: 1, status: 'PENDING' })).total ?? 0),
    loadStat(1, '待审核需求数', async () => (await pageDemand({ pageNum: 1, pageSize: 1, status: 'PENDING_AUDIT' })).total ?? 0),
    loadStat(2, '未关闭争议数', async () => {
      const page = await pageDispute({ pageNum: 1, pageSize: 100 })
      return (page.list || []).filter((d) => d.status !== 'CLOSED').length
    }),
    loadStat(3, '状态 WAIT 的结算单', async () => {
      const page = await pageServiceFee({ pageNum: 1, pageSize: 100, status: 'WAIT' })
      const sum = (page.list || []).reduce((acc, r) => acc + Number(r.netAmount ?? r.amount ?? 0), 0)
      return money(sum)
    })
  ])
})
</script>

<style scoped lang="scss">
.tip {
  font-size: 12.5px;
  color: #6b7280;
  line-height: 1.9;
  margin-top: 10px;

  .mono {
    color: #2563eb;
    background: #f2f6ff;
    border-radius: 4px;
    padding: 3px 8px;
    display: inline-block;
    font-size: 11.5px;
  }
}

.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding: 4px 0 2px;
}
</style>

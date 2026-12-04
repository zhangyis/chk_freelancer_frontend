<template>
  <div class="page" v-loading="loading">
    <el-alert
      v-if="data.needVerify"
      type="warning"
      show-icon
      :closable="false"
      class="verify-tip"
    >
      <template #title>
        企业主体尚未通过审核（当前：{{ data.entStatusDesc }}），通过后才能发布需求。
        <el-link type="primary" :underline="false" @click="$router.push('/enterprise')">
          去完善资料
        </el-link>
      </template>
    </el-alert>

    <div class="page-header">
      <div>
        <div class="title">{{ greeting }}，{{ userStore.userInfo?.name || '' }}</div>
        <div class="sub">{{ data.entName || '未绑定企业' }} · {{ userStore.roleName }}</div>
      </div>
      <el-button
        v-perm="'demand.publish'"
        type="primary"
        :icon="Plus"
        @click="$router.push('/demand/create')"
      >
        发布需求
      </el-button>
    </div>

    <!-- 待办 -->
    <div class="section-title">待办</div>
    <div class="stat-row">
      <div
        v-for="t in todoCards"
        :key="t.type"
        class="stat-card todo"
        :class="{ active: t.count > 0, danger: t.level === 'HIGH' && t.count > 0 }"
        @click="goTodo(t)"
      >
        <div class="label">{{ t.title }}</div>
        <div class="value">{{ t.count }}</div>
        <div class="foot">{{ t.desc }}</div>
      </div>
    </div>

    <!-- 经营数据 -->
    <div class="section-title">经营数据</div>
    <div class="stat-row">
      <div class="stat-card">
        <div class="label">进行中订单</div>
        <div class="value">{{ data.ongoingOrders || 0 }}</div>
        <div class="foot">已完成 {{ data.finishedOrders || 0 }} 单</div>
      </div>
      <div class="stat-card">
        <div class="label">托管中金额</div>
        <div class="value">{{ money(data.escrowAmount) }}</div>
        <div class="foot">验收通过后解冻给接单方</div>
      </div>
      <div class="stat-card">
        <div class="label">本月结算</div>
        <div class="value">{{ money(data.monthPayAmount) }}</div>
        <div class="foot">按交付单元逐笔结清</div>
      </div>
      <div class="stat-card">
        <div class="label">招募中需求</div>
        <div class="value">{{ data.recruitingDemands || 0 }}</div>
        <div class="foot">可继续接收申请</div>
      </div>
    </div>

    <el-row :gutter="14">
      <el-col :span="14">
        <div class="page-card">
          <div class="card-head">
            <span class="card-title">最近订单</span>
            <el-link type="primary" :underline="false" @click="$router.push('/order')">
              查看全部
            </el-link>
          </div>
          <el-table :data="data.recentOrders || []" size="small" :show-header="true">
            <el-table-column prop="orderNo" label="订单号" width="170">
              <template #default="{ row }">
                <span class="mono">{{ row.orderNo }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="title" label="项目" show-overflow-tooltip />
            <el-table-column prop="totalAmount" label="金额" width="100" align="right">
              <template #default="{ row }">{{ money(row.totalAmount) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="110">
              <template #default="{ row }">
                <el-tag size="small" :type="orderStatusType(row.status)">{{ row.statusDesc }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="" width="70" align="right">
              <template #default="{ row }">
                <el-link type="primary" :underline="false" @click="$router.push(`/order/detail/${row.id}`)">
                  详情
                </el-link>
              </template>
            </el-table-column>
            <template #empty>还没有订单，先去发布一条需求</template>
          </el-table>
        </div>
      </el-col>

      <el-col :span="10">
        <div class="page-card">
          <div class="card-head">
            <span class="card-title">最近需求</span>
            <el-link type="primary" :underline="false" @click="$router.push('/demand/list')">
              查看全部
            </el-link>
          </div>
          <div v-for="d in data.recentDemands || []" :key="d.id" class="demand-item">
            <div class="left">
              <div class="name">{{ d.title }}</div>
              <div class="meta">{{ d.shotTotal }} 镜 · {{ d.applyCount }} 个申请</div>
            </div>
            <el-tag size="small" :type="demandStatusType(d.status)">{{ d.statusDesc }}</el-tag>
          </div>
          <el-empty v-if="!data.recentDemands?.length" description="暂无需求" :image-size="60" />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Plus } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { getDashboard } from '@/features/dashboard/api'
import { useUserStore } from '@/store/user'
import { money, orderStatusType, demandStatusType } from '@/utils/format'

const router = useRouter()
const userStore = useUserStore()
const loading = ref(false)
const data = ref({})

const greeting = computed(() => {
  const h = dayjs().hour()
  if (h < 6) return '夜深了'
  if (h < 12) return '上午好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})

const todoCards = computed(() => data.value.todos || [])

function goTodo(todo) {
  if (!todo.count) return
  const map = {
    APPLY: '/apply',
    ACCEPT: '/accept',
    REWORK: '/accept',
    CONFIRM: '/order?status=WAIT_CREATOR_CONFIRM',
    DISPUTE: '/dispute',
    REVIEW: '/archive'
  }
  router.push(map[todo.type] || '/dashboard')
}

async function load() {
  loading.value = true
  try {
    data.value = await getDashboard()
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.verify-tip {
  margin-bottom: 14px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: #4b5162;
  margin: 4px 0 10px;
}

.todo {
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    border-color: #d8d2fb;
    box-shadow: 0 2px 12px rgba(91, 75, 232, 0.08);
  }

  &.active .value {
    color: #5b4be8;
  }

  &.danger.active .value {
    color: #f56c6c;
  }
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;

  .card-title {
    font-size: 14px;
    font-weight: 600;
  }
}

.demand-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 0;
  border-bottom: 1px solid #f4f5f9;

  &:last-child {
    border-bottom: none;
  }

  .name {
    font-size: 13px;
    margin-bottom: 3px;
  }

  .meta {
    font-size: 11.5px;
    color: #a0a6b8;
  }
}
</style>

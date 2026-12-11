<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">订单管理</div>
        <div class="sub">订单成立后，按交付单元跟踪进度与结算</div>
      </div>
    </div>

    <div class="stat-row" v-if="stat">
      <div class="stat-card">
        <div class="label">进行中</div>
        <div class="value">{{ stat.ongoing }}</div>
      </div>
      <div class="stat-card">
        <div class="label">待验收</div>
        <div class="value warn">{{ stat.waitAccept }}</div>
      </div>
      <div class="stat-card">
        <div class="label">返工中</div>
        <div class="value danger">{{ stat.reworking }}</div>
      </div>
      <div class="stat-card">
        <div class="label">托管中金额</div>
        <div class="value">{{ money(stat.escrowAmount) }}</div>
      </div>
    </div>

    <div class="page-card">
      <div class="filter-bar">
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 160px" @change="reload">
          <el-option label="待创作者确认" value="WAIT_CREATOR_CONFIRM" />
          <el-option label="创作中" value="CREATING" />
          <el-option label="交付中" value="DELIVERING" />
          <el-option label="待验收" value="WAIT_ACCEPT" />
          <el-option label="返工中" value="REWORKING" />
          <el-option label="已完成" value="FINISHED" />
          <el-option label="已归档" value="ARCHIVED" />
          <el-option label="已结算" value="SETTLED" />
        </el-select>
        <el-input v-model="query.keyword" placeholder="搜索项目名 / 订单号" clearable style="width: 220px" @keyup.enter="reload" />
        <el-button :icon="Search" @click="reload">查询</el-button>
      </div>

      <el-table :data="list" v-loading="loading">
        <el-table-column label="订单" min-width="230">
          <template #default="{ row }">
            <div class="proj">
              <div class="name">{{ row.title }}</div>
              <div class="meta">
                <span class="mono">{{ row.orderNo }}</span>
                <el-tag v-if="row.source === 'PACKAGE'" size="small" effect="plain">整包</el-tag>
                <!-- DEMA2：外包模式一眼可辨（按集成片 / 按素材） -->
                <el-tag
                  v-if="row.outsourceMode"
                  size="small"
                  effect="plain"
                  :type="row.outsourceMode === 'EPISODE' ? 'warning' : 'info'"
                >
                  {{ row.outsourceModeDesc || (row.outsourceMode === 'EPISODE' ? '按集成片' : '按素材') }}
                </el-tag>
                <!-- DEMA13：内容类型标签（图片 / 视频 / 镜头 / 文案） -->
                <el-tag size="small" effect="plain" type="success">{{ ctOf(row).label }}</el-tag>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="接单人" width="120">
          <template #default="{ row }">{{ row.creatorName || '—' }}</template>
        </el-table-column>

        <el-table-column label="进度" width="150">
          <template #default="{ row }">
            <!-- 按集成片：进度按集看，不显示镜头数（该模式没有镜头记录） -->
            <div v-if="row.outsourceMode === 'EPISODE'" class="qty">
              <span>{{ row.progressLabel || (row.episodeCount + ' 集 · 按集验收') }}</span>
            </div>
            <div v-else class="progress">
              <el-progress
                :percentage="row.shotTotal ? Math.round((row.shotPassed / row.shotTotal) * 100) : 0"
                :stroke-width="6"
                :show-text="false"
              />
              <span class="mono">{{ row.shotPassed }}/{{ row.shotTotal }} {{ row.contentUnit || ctOf(row).unit }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="金额" width="110" align="right">
          <template #default="{ row }">{{ money(row.totalAmount) }}</template>
        </el-table-column>

        <el-table-column label="状态" width="130">
          <template #default="{ row }">
            <el-tag size="small" :type="orderStatusType(row.status)">{{ row.statusDesc }}</el-tag>
            <div class="todo" v-if="row.pendingTodo">{{ row.pendingTodo }}</div>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="150" align="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="$router.push(`/order/detail/${row.id}`)">详情</el-button>
            <el-button
              v-if="['WAIT_ACCEPT', 'REWORKING'].includes(row.status)"
              link
              type="primary"
              v-perm="'order.accept'"
              @click="$router.push(`/accept/${row.id}`)"
            >
              去验收
            </el-button>
          </template>
        </el-table-column>

        <template #empty>暂无订单</template>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="query.pageNum"
          v-model:page-size="query.pageSize"
          :total="total"
          layout="total, prev, pager, next"
          @change="load"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { Search } from '@element-plus/icons-vue'
import { getOrderPage, getOrderStat } from '@/features/order/api'
import { money, orderStatusType } from '@/utils/format'
import { contentTypeInfo, contentUnit } from '@/features/demand/contentType'

const route = useRoute()
const loading = ref(false)
const list = ref([])
const total = ref(0)
const stat = ref(null)

const query = reactive({
  pageNum: 1,
  pageSize: 10,
  status: route.query.status || '',
  keyword: ''
})

async function load() {
  loading.value = true
  try {
    const data = await getOrderPage(query)
    list.value = data.list || []
    total.value = data.total || 0
    stat.value = await getOrderStat()
  } finally {
    loading.value = false
  }
}

function reload() {
  query.pageNum = 1
  load()
}

onMounted(load)

/** DEMA13：订单内容类型（图片/视频/镜头/文案），后端下发优先，缺字段按同一规则兜底 */
function ctOf(row) {
  return { ...contentTypeInfo(row), unit: row.contentUnit || contentUnit(row) }
}
</script>

<style scoped lang="scss">
.proj {
  .name {
    font-size: 13.5px;
  }

  .meta {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11.5px;
    color: #a0a6b8;
    margin-top: 2px;
  }
}

.progress {
  display: flex;
  align-items: center;
  gap: 8px;

  :deep(.el-progress) {
    flex: 1;
  }

  span {
    font-size: 11px;
    color: #8d94a6;
  }
}

.qty {
  font-size: 11.5px;
  color: #5b4be8;
}

.todo {  font-size: 11px;
  color: #e6a23c;
  margin-top: 2px;
}

.stat-card .value.warn {
  color: #e6a23c;
}

.stat-card .value.danger {
  color: #f56c6c;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}
</style>

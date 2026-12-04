<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">我的需求</div>
        <div class="sub">发布后的需求在这里跟进申请与订单</div>
      </div>
      <el-button v-perm="'demand.publish'" type="primary" :icon="Plus" @click="$router.push('/demand/create')">
        发布需求
      </el-button>
    </div>

    <div class="page-card">
      <div class="filter-bar">
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 140px" @change="reload">
          <el-option label="草稿" value="DRAFT" />
          <el-option label="招募中" value="RECRUITING" />
          <el-option label="已给单" value="ASSIGNED" />
          <el-option label="已完成" value="FINISHED" />
          <el-option label="已关闭" value="CLOSED" />
        </el-select>
        <el-select v-model="query.deliverType" placeholder="全部环节" clearable style="width: 140px" @change="reload">
          <el-option v-for="o in deliverTypes" :key="o.code" :label="o.name" :value="o.code" />
        </el-select>
        <el-input
          v-model="query.keyword"
          placeholder="搜索剧名 / 需求单号"
          clearable
          style="width: 220px"
          @keyup.enter="reload"
        />
        <el-button :icon="Search" @click="reload">查询</el-button>
      </div>

      <el-table :data="list" v-loading="loading" size="default">
        <el-table-column prop="title" label="项目" min-width="200">
          <template #default="{ row }">
            <div class="proj">
              <div class="name">{{ row.title }}</div>
              <div class="meta">
                <span class="mono">{{ row.demandNo }}</span>
                <el-tag size="small" effect="plain">{{ row.deliverTypeDesc }}</el-tag>
                <span>{{ row.theme || '—' }} · {{ row.style || '不限画风' }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="镜头" width="150">
          <template #default="{ row }">
            <div>{{ row.shotTotal }} 镜</div>
            <div class="tiny">A{{ row.shotA }} / B{{ row.shotB }} / C{{ row.shotC }}</div>
          </template>
        </el-table-column>

        <el-table-column label="预算" width="140">
          <template #default="{ row }">
            <span class="mono">{{ money(row.budgetMin, false) }} - {{ money(row.budgetMax) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="申请" width="80" align="center">
          <template #default="{ row }">
            <el-badge :value="row.applyCount" :hidden="!row.applyCount" type="primary">
              <span class="mono">{{ row.applyCount }}</span>
            </el-badge>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="demandStatusType(row.status)">{{ row.statusDesc }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="230" align="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="$router.push(`/demand/detail/${row.id}`)">详情</el-button>

            <el-button
              v-if="['RECRUITING', 'ASSIGNED', 'FINISHED'].includes(row.status)"
              link
              type="primary"
              @click="goApply(row)"
            >
              看申请
            </el-button>

            <el-button v-if="row.orderId" link type="primary" @click="$router.push(`/order/detail/${row.orderId}`)">
                订单
              </el-button>

            <el-button
              v-if="['DRAFT', 'RECRUITING', 'REJECTED'].includes(row.status)"
              link
              type="primary"
              @click="$router.push(`/demand/create?id=${row.id}`)"
            >
              编辑
            </el-button>

            <el-dropdown v-if="moreActions(row).length" trigger="click" @command="(c) => onCommand(c, row)">
              <el-button link type="primary" style="margin-left: 12px">更多</el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-for="a in moreActions(row)" :key="a.cmd" :command="a.cmd">
                    {{ a.label }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </el-table-column>

        <template #empty>还没有需求，点右上角「发布需求」开始</template>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="query.pageNum"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          @change="load"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import { getDemandPage, closeDemand, copyDemand, deleteDemand, getOptions } from '@/features/demand/api'
import { money, demandStatusType } from '@/utils/format'

const router = useRouter()
const route = useRoute()

const loading = ref(false)
const list = ref([])
const total = ref(0)
const deliverTypes = ref([])

const query = reactive({
  pageNum: 1,
  pageSize: 10,
  status: route.query.status || '',
  deliverType: '',
  keyword: ''
})

function moreActions(row) {
  const actions = []
  if (row.status === 'RECRUITING') actions.push({ cmd: 'close', label: '关闭需求' })
  if (['CLOSED', 'FINISHED'].includes(row.status)) actions.push({ cmd: 'copy', label: '复制为新需求' })
  if (['DRAFT', 'CLOSED'].includes(row.status)) actions.push({ cmd: 'delete', label: '删除' })
  return actions
}

function goApply(row) {
  router.push({ path: '/apply', query: { demandId: row.id } })
}

async function onCommand(cmd, row) {
  if (cmd === 'close') {
    await ElMessageBox.confirm('关闭后未处理的申请会置为已过期，确定关闭？', '关闭需求', { type: 'warning' })
    await closeDemand(row.id)
    ElMessage.success('已关闭')
    load()
  } else if (cmd === 'copy') {
    const id = await copyDemand(row.id)
    ElMessage.success('已复制为新草稿')
    router.push(`/demand/create?id=${id}`)
  } else if (cmd === 'delete') {
    await ElMessageBox.confirm('删除后不可恢复，确定删除？', '删除需求', { type: 'warning' })
    await deleteDemand(row.id)
    ElMessage.success('已删除')
    load()
  }
}

async function load() {
  loading.value = true
  try {
    const data = await getDemandPage(query)
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}

function reload() {
  query.pageNum = 1
  load()
}

onMounted(async () => {
  const opts = await getOptions()
  deliverTypes.value = opts.deliverTypes || []
  load()
})
</script>

<style scoped lang="scss">
.proj {
  .name {
    font-size: 13.5px;
    margin-bottom: 3px;
  }

  .meta {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11.5px;
    color: #a0a6b8;
  }
}

.tiny {
  font-size: 11px;
  color: #a0a6b8;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}
</style>

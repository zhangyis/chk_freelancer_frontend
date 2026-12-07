<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">操作日志</div>
        <div class="sub">
          主体审核、成员变更、角色与权限点调整统一留痕；一条记录 = 一次写操作（谁、何时、对谁做了什么）
        </div>
      </div>
      <div class="head-actions">
        <el-button @click="search(1)">刷新</el-button>
      </div>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="企业 ID">
          <el-input
            v-model="query.enterpriseId"
            placeholder="dem_enterprise.id"
            clearable
            style="width: 170px"
            @keyup.enter="search(1)"
          />
        </el-form-item>
        <el-form-item label="动作">
          <el-select v-model="query.action" placeholder="全部" clearable style="width: 160px" @change="search(1)">
            <el-option v-for="a in AUDIT_ACTIONS" :key="a.value" :label="a.label" :value="a.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="对象">
          <el-select v-model="query.targetType" placeholder="全部" clearable style="width: 130px" @change="search(1)">
            <el-option v-for="t in TARGET_TYPES" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="操作人">
          <el-input v-model="query.operatorName" placeholder="姓名" clearable style="width: 130px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item label="时间">
          <el-date-picker
            v-model="range"
            type="datetimerange"
            value-format="YYYY-MM-DD HH:mm:ss"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            style="width: 330px"
            @change="search(1)"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="rows" v-loading="loading" size="small" row-key="id">
        <el-table-column label="时间" width="150">
          <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
        </el-table-column>
        <el-table-column label="企业" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            {{ row.enterpriseName || '—' }}
            <span class="mono">#{{ row.enterpriseId }}</span>
          </template>
        </el-table-column>
        <el-table-column label="动作" width="140">
          <template #default="{ row }">
            <el-tag size="small" :type="actionTag(row.action)" effect="plain">
              {{ row.actionDesc || row.action }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="对象" width="120">
          <template #default="{ row }">
            {{ targetText(row.targetType) }}
            <span v-if="row.targetId" class="mono">#{{ row.targetId }}</span>
          </template>
        </el-table-column>
        <el-table-column label="变更" width="170">
          <template #default="{ row }">
            <span v-if="row.fromStatus || row.toStatus" class="flow">
              {{ row.fromStatus || '—' }} → {{ row.toStatus || '—' }}
            </span>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="详情" min-width="260" show-overflow-tooltip />
        <el-table-column label="操作人" width="120">
          <template #default="{ row }">{{ row.operatorName || '—' }}</template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无操作记录" :image-size="70" />
        </template>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="query.pageNum"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="load"
          @size-change="search(1)"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { pageAuditLogs, AUDIT_ACTIONS, TARGET_TYPES } from '@/features/auditlog/api'
import { datetime } from '@/utils/format'

const loading = ref(false)
const rows = ref([])
const total = ref(0)
const range = ref([])

const query = reactive({
  pageNum: 1,
  pageSize: 10,
  enterpriseId: '',
  action: '',
  targetType: '',
  operatorName: ''
})

function actionTag(action) {
  if (!action) return 'info'
  if (action === 'MEMBER_DISABLE' || action === 'MEMBER_REMOVE' || action === 'REJECT' || action === 'ROLE_DELETE') {
    return 'danger'
  }
  if (action.startsWith('ROLE')) return 'primary'
  if (action === 'VIEW') return 'info'
  return 'success'
}

function targetText(type) {
  return TARGET_TYPES.find((t) => t.value === type)?.label || '—'
}

async function load() {
  loading.value = true
  try {
    const payload = {
      pageNum: query.pageNum,
      pageSize: query.pageSize,
      enterpriseId: query.enterpriseId ? Number(query.enterpriseId) : undefined,
      action: query.action || undefined,
      targetType: query.targetType || undefined,
      operatorName: query.operatorName || undefined,
      startTime: range.value?.[0] || undefined,
      endTime: range.value?.[1] || undefined
    }
    const data = await pageAuditLogs(payload)
    rows.value = data.list || []
    total.value = data.total || 0
  } catch (e) {
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search(pageNum = 1) {
  query.pageNum = pageNum
  load()
}

function reset() {
  query.enterpriseId = ''
  query.action = ''
  query.targetType = ''
  query.operatorName = ''
  range.value = []
  search(1)
}

onMounted(load)
</script>

<style scoped lang="scss">
.filter {
  margin-bottom: 6px;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: #9aa1b1;
}

.flow {
  font-size: 12px;
  color: #4b5563;
}
</style>

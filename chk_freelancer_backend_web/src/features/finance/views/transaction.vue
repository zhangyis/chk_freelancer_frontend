<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">结算流水</div>
        <div class="sub">只读查询（GET /api/backend/finance/transaction/page）· 资金流水账本</div>
      </div>
      <el-tag effect="plain" type="info">只读</el-tag>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px" @change="search(1)">
            <el-option v-for="o in TRANSACTION_STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="流水号 / 业务类型" clearable style="width: 220px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-result v-if="missed" icon="info" title="接口待实现">
        <template #sub-title>backend 9902 未响应 /api/backend/finance/transaction/page，请确认服务已启动并已加载新接口。</template>
      </el-result>

      <template v-else>
        <el-table v-loading="loading" :data="rows" border stripe>
          <el-table-column prop="transactionNo" label="流水号" min-width="180" class-name="mono" />
          <el-table-column label="业务类型" width="120">
            <template #default="{ row }">{{ row.bizTypeDesc || row.bizType || '-' }}</template>
          </el-table-column>
          <el-table-column prop="orderId" label="订单 ID" min-width="120" class-name="mono" />
          <el-table-column label="金额" min-width="130">
            <template #default="{ row }">{{ money(row.amount) }}</template>
          </el-table-column>
          <el-table-column label="方向" width="90">
            <template #default="{ row }">
              <el-tag effect="plain" :type="row.direction === 'IN' ? 'success' : 'warning'">
                {{ row.direction === 'IN' ? '入账' : row.direction === 'OUT' ? '出账' : row.direction || '-' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag effect="plain" :type="row.status === 'SUCCESS' ? 'success' : 'info'">
                {{ row.status || '-' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip />
          <el-table-column label="时间" width="160">
            <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
          </el-table-column>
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
      </template>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted } from 'vue'
import { pageTransaction, TRANSACTION_STATUS_OPTIONS } from '../api'
import { datetime, money } from '@/utils/format'

const query = reactive({ pageNum: 1, pageSize: 10, status: '', keyword: '' })
const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)

async function load() {
  loading.value = true
  try {
    const data = await pageTransaction({ ...query })
    rows.value = data?.list || data?.records || []
    total.value = data?.total || 0
    missed.value = false
  } catch (e) {
    if (e?.response?.status === 404) missed.value = true
  } finally {
    loading.value = false
  }
}

function search(page = 1) {
  query.pageNum = page
  load()
}

function reset() {
  query.status = ''
  query.keyword = ''
  search(1)
}

onMounted(load)
</script>

<style scoped lang="scss">
.filter {
  margin-bottom: 4px;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}
</style>

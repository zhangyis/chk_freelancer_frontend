<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">发票列表</div>
        <div class="sub">只读查询（GET /api/backend/finance/invoice/page）· 敏感字段按 SEC1 脱敏展示</div>
      </div>
      <el-tag effect="plain" type="info">只读</el-tag>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px" @change="search(1)">
            <el-option v-for="o in INVOICE_STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="抬头 / 税号 / 订单 ID" clearable style="width: 220px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-result v-if="missed" icon="info" title="接口待实现">
        <template #sub-title>backend 9902 未响应 /api/backend/finance/invoice/page，请确认服务已启动并已加载新接口。</template>
      </el-result>

      <template v-else>
        <el-table v-loading="loading" :data="rows" border stripe>
          <el-table-column prop="title" label="发票抬头" min-width="200" show-overflow-tooltip />
          <el-table-column prop="enterpriseName" label="企业" min-width="170" show-overflow-tooltip />
          <el-table-column label="类型" width="130">
            <template #default="{ row }">{{ row.invoiceTypeDesc || row.invoiceType || '-' }}</template>
          </el-table-column>
          <el-table-column label="金额" min-width="120">
            <template #default="{ row }">{{ money(row.amount) }}</template>
          </el-table-column>
          <el-table-column prop="taxNo" label="税号" min-width="180" class-name="mono" show-overflow-tooltip />
          <el-table-column label="接收邮箱（脱敏）" min-width="190">
            <template #default="{ row }">{{ maskEmail(row.email) }}</template>
          </el-table-column>
          <el-table-column label="开户行与账号（脱敏）" min-width="190">
            <template #default="{ row }">{{ maskBankInfo(row.bankInfo) }}</template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag effect="plain" :type="row.status === 'ISSUED' ? 'success' : row.status === 'REJECTED' ? 'danger' : 'info'">
                {{ row.statusDesc || row.status || '-' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="申请时间" width="160">
            <template #default="{ row }">{{ datetime(row.applyTime) }}</template>
          </el-table-column>
          <el-table-column label="开具时间" width="160">
            <template #default="{ row }">{{ datetime(row.issueTime) }}</template>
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
import { pageInvoice, INVOICE_STATUS_OPTIONS } from '../api'
import { maskEmail, maskBankInfo } from '../mask'
import { datetime, money } from '@/utils/format'

const query = reactive({ pageNum: 1, pageSize: 10, status: '', keyword: '' })
const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)

async function load() {
  loading.value = true
  try {
    const data = await pageInvoice({ ...query })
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

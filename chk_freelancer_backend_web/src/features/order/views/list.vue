<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">订单管理</div>
        <div class="sub">只读查询（POST /api/backend/order/page）</div>
      </div>
      <el-tag effect="plain" type="info">只读</el-tag>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="订单号 / 标题 / 企业 / 创作者" clearable style="width: 240px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item label="创建时间">
          <el-date-picker
            v-model="range"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            style="width: 260px"
            @change="onRangeChange"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-result v-if="missed" icon="info" title="接口待实现">
        <template #sub-title>backend 9902 未响应 /api/backend/order/page，请确认服务已启动。</template>
      </el-result>

      <template v-else>
        <el-table v-loading="loading" :data="rows" border stripe>
          <el-table-column prop="orderNo" label="订单号" min-width="170" class-name="mono" />
          <el-table-column prop="title" label="标题" min-width="220" show-overflow-tooltip />
          <el-table-column prop="enterpriseName" label="企业" min-width="170" show-overflow-tooltip />
          <el-table-column prop="creatorName" label="创作者" width="120" />
          <el-table-column label="订单金额" min-width="120">
            <template #default="{ row }">{{ money(row.amount) }}</template>
          </el-table-column>
          <el-table-column label="状态" width="120">
            <template #default="{ row }">
              <el-tag effect="plain" type="info">{{ row.statusDesc || row.status || '-' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="160">
            <template #default="{ row }">{{ datetime(row.createTime) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="90" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="goDetail(row)">详情</el-button>
            </template>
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
import { useRouter } from 'vue-router'
import { pageOrder } from '../api'
import { datetime, money } from '@/utils/format'

const router = useRouter()
const query = reactive({ pageNum: 1, pageSize: 10, keyword: '', startDate: '', endDate: '' })
const range = ref(null)
const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)

function onRangeChange(v) {
  query.startDate = v?.[0] || ''
  query.endDate = v?.[1] || ''
  search(1)
}

async function load() {
  loading.value = true
  try {
    const data = await pageOrder({ ...query })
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
  query.keyword = ''
  range.value = null
  query.startDate = ''
  query.endDate = ''
  search(1)
}

function goDetail(row) {
  router.push(`/order/detail/${row.id}`)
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

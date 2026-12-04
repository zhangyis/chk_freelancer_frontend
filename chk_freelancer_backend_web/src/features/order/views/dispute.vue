<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">争议中心</div>
        <div class="sub">只读查询（POST /api/backend/dispute/page）</div>
      </div>
      <el-tag effect="plain" type="info">只读</el-tag>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="阶段">
          <el-select v-model="query.stage" placeholder="全部" clearable style="width: 140px" @change="search(1)">
            <el-option v-for="o in DISPUTE_STAGE_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="争议编号 / 订单号" clearable style="width: 220px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-result v-if="missed" icon="info" title="接口待实现">
        <template #sub-title>backend 9902 未响应 /api/backend/dispute/page，请确认服务已启动。</template>
      </el-result>

      <template v-else>
        <el-table v-loading="loading" :data="rows" border stripe>
          <el-table-column prop="disputeNo" label="争议编号" min-width="170" class-name="mono" />
          <el-table-column prop="orderNo" label="订单号" min-width="170" class-name="mono" />
          <el-table-column label="发起方" width="110">
            <template #default="{ row }">{{ INITIATOR_LABEL[row.initiatorType] || row.initiatorType || '-' }}</template>
          </el-table-column>
          <el-table-column prop="disputeType" label="争议类型" width="120" />
          <el-table-column label="诉求金额" min-width="120">
            <template #default="{ row }">{{ money(row.claimAmount) }}</template>
          </el-table-column>
          <el-table-column label="阶段" width="110">
            <template #default="{ row }">
              <el-tag effect="plain" :type="row.stage === 'CLOSED' ? 'success' : 'warning'">
                {{ row.stageDesc || row.stage || '-' }}
              </el-tag>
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
import { pageDispute, DISPUTE_STAGE_OPTIONS } from '../api'
import { datetime, money } from '@/utils/format'

const INITIATOR_LABEL = { ENTERPRISE: '企业', CREATOR: '创作者', PLATFORM: '平台' }

const router = useRouter()

const query = reactive({ pageNum: 1, pageSize: 10, stage: '', keyword: '' })
const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)

async function load() {
  loading.value = true
  try {
    const data = await pageDispute({ ...query })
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
  query.stage = ''
  query.keyword = ''
  search(1)
}

function goDetail(row) {
  router.push(`/dispute/detail/${row.id}`)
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

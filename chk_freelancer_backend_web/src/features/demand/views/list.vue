<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">需求审核</div>
        <div class="sub">企业发布需求审核（POST /api/backend/demand/page）</div>
      </div>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px" @change="search(1)">
            <el-option v-for="o in DEMAND_STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="交付类型">
          <el-select v-model="query.deliverType" placeholder="全部" clearable style="width: 140px" @change="search(1)">
            <el-option v-for="(label, val) in DELIVER_TYPE_LABEL" :key="val" :label="label" :value="val" />
          </el-select>
        </el-form-item>
        <el-form-item label="内容类型">
          <el-select v-model="query.contentType" placeholder="全部" clearable style="width: 140px" @change="search(1)">
            <el-option v-for="o in CONTENT_TYPE_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="需求编号 / 标题 / 企业" clearable style="width: 220px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-result v-if="missed" icon="info" title="接口待实现">
        <template #sub-title>backend 9902 未响应 /api/backend/demand/page，请确认服务已启动。</template>
      </el-result>

      <template v-else>
        <el-table v-loading="loading" :data="rows" border stripe>
          <el-table-column prop="demandNo" label="需求编号" min-width="160" class-name="mono" />
          <el-table-column prop="title" label="标题" min-width="220" show-overflow-tooltip />
          <el-table-column prop="enterpriseName" label="发布企业" min-width="180" show-overflow-tooltip />
          <el-table-column label="交付类型" width="110">
            <template #default="{ row }">{{ DELIVER_TYPE_LABEL[row.deliverType] || row.deliverType || '-' }}</template>
          </el-table-column>
          <!-- DEMA13：内容类型标签（图片 / 视频 / 镜头 / 文案），不再只按「镜头」理解 -->
          <el-table-column label="内容类型" width="100">
            <template #default="{ row }">
              <el-tag type="success" effect="plain">{{ row.contentTypeDesc || ctOf(row).label }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="预算区间" min-width="150">
            <template #default="{ row }">
              {{ money(row.budgetMin) }} ~ {{ money(row.budgetMax) }}
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <el-tag :type="DEMAND_STATUS_TAG[row.status] || 'info'" effect="plain">
                {{ row.statusDesc || row.status || '-' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="发布时间" width="160">
            <template #default="{ row }">{{ datetime(row.publishTime) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="100" fixed="right">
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
import { pageDemand, DEMAND_STATUS_OPTIONS, DEMAND_STATUS_TAG, DELIVER_TYPE_LABEL } from '../api'
import { datetime, money } from '@/utils/format'
import { contentTypeInfo, CONTENT_TYPE_OPTIONS } from '@/features/demand/contentType'

const router = useRouter()
const query = reactive({ pageNum: 1, pageSize: 10, status: '', deliverType: '', contentType: '', keyword: '' })
const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)

async function load() {
  loading.value = true
  try {
    const data = await pageDemand({ ...query })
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
  query.deliverType = ''
  query.contentType = ''
  query.keyword = ''
  search(1)
}

function goDetail(row) {
  router.push(`/audit/demand/detail/${row.id}`)
}

onMounted(load)

/** DEMA13：内容类型（图片/视频/镜头/文案），后端下发优先，缺字段按同一规则兜底 */
function ctOf(row) {
  return contentTypeInfo(row || {})
}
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

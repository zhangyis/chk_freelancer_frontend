<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">整包审核</div>
        <div class="sub">
          共 {{ options.totalCount || 0 }} 个 · 待审 {{ options.pendingCount || 0 }} 个 · 在售
          {{ options.onCount || 0 }} 个 · 已售完 {{ options.soldOutCount || 0 }} 个 · 已驳回
          {{ options.rejectedCount || 0 }} 个（POST /api/backend/package/page）
        </div>
      </div>
      <el-button :icon="DataAnalysis" @click="openSales">售出统计</el-button>
    </div>

    <div class="page-card">
      <el-tabs v-model="query.status" class="status-tabs" @tab-change="search()">
        <el-tab-pane label="全部" name="ALL" />
        <el-tab-pane
          v-for="o in PACKAGE_STATUS_OPTIONS"
          :key="o.value"
          :label="`${o.label} ${statusCount(o.value)}`"
          :name="o.value"
        />
      </el-tabs>

      <el-form inline class="filter">
        <el-form-item label="交付类型">
          <el-select v-model="query.deliverType" placeholder="全部" clearable style="width: 130px" @change="search()">
            <el-option v-for="o in options.deliverTypes || []" :key="o.code" :label="o.name" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="整包名称" clearable style="width: 220px" @keyup.enter="search()" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search()">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-table v-loading="loading" :data="rows" border stripe>
        <el-table-column label="封面" width="86">
          <template #default="{ row }">
            <el-image v-if="row.coverUrl" :src="row.coverUrl" :preview-src-list="[row.coverUrl]" fit="cover" class="thumb" />
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="整包名称" min-width="180" show-overflow-tooltip />
        <el-table-column label="作者" width="140">
          <template #default="{ row }">
            <span>{{ row.creatorName || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="规格" width="150">
          <template #default="{ row }">
            <div>{{ row.shotCount }} 镜 · {{ row.deliveryDays }} 天</div>
            <div class="text-muted">
              A{{ row.shotA || 0 }} / B{{ row.shotB || 0 }} / C{{ row.shotC || 0 }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="价格" width="110">
          <template #default="{ row }">{{ money(row.price) }}</template>
        </el-table-column>
        <el-table-column label="库存 / 已售" width="120">
          <template #default="{ row }">
            <span v-if="row.stockTotal > 0">{{ row.stockLeft }} / {{ row.stockTotal }}</span>
            <span v-else class="text-muted">不限量</span>
            <div class="text-muted">已售 {{ row.soldCount }}</div>
          </template>
        </el-table-column>
        <el-table-column label="售出统计" width="150">
          <template #default="{ row }">
            <div>{{ row.orderCount || 0 }} 单 · {{ money(row.salesAmount) }}</div>
            <div class="text-muted">已结算 {{ money(row.settledAmount) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="PACKAGE_STATUS_TAG[row.status] || 'info'" size="small">{{ row.statusText }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="提交时间" width="160">
          <template #default="{ row }">{{ fmtTime(row.createdTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="190" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-button v-if="row.status === 'PENDING'" link type="primary" @click="openAudit(row)">审核</el-button>
            <el-button
              v-if="row.auditStatus === 'PASSED' && row.status === 'ON'"
              link
              type="warning"
              @click="doShelf(row, false)"
            >
              下架
            </el-button>
            <el-button
              v-if="row.auditStatus === 'PASSED' && row.status !== 'ON'"
              link
              type="success"
              @click="doShelf(row, true)"
            >
              上架
            </el-button>
          </template>
        </el-table-column>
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

    <!-- 详情 / 审核弹窗 -->
    <el-dialog v-model="dialogVisible" :title="mode === 'audit' ? '审核整包' : '整包详情'" width="760px">
      <div v-if="detail" class="detail">
        <div class="d-head">
          <el-image v-if="detail.item.coverUrl" :src="detail.item.coverUrl" fit="cover" class="d-cover" :preview-src-list="[detail.item.coverUrl]" />
          <div class="d-main">
            <div class="d-name">{{ detail.item.name }}</div>
            <div class="d-tags">
              <el-tag size="small">{{ detail.item.deliverTypeDesc || detail.item.deliverType }}</el-tag>
              <el-tag v-if="detail.item.theme" size="small" type="info">{{ detail.item.theme }}</el-tag>
              <el-tag v-if="detail.item.style" size="small" type="info">{{ detail.item.style }}</el-tag>
              <el-tag size="small" :type="PACKAGE_STATUS_TAG[detail.item.status] || 'info'">
                {{ detail.item.statusText }}
              </el-tag>
            </div>
            <div class="d-meta">
              <span>作者：{{ detail.item.creatorName || '-' }}</span>
              <span>价格：{{ money(detail.item.price) }}</span>
              <span>交付：{{ detail.item.deliveryDays }} 天</span>
              <span>返工：{{ detail.item.reworkLimit }} 次</span>
            </div>
            <div class="d-meta">
              <span>镜头：{{ detail.item.shotCount }} 镜（A{{ detail.item.shotA || 0 }} / B{{ detail.item.shotB || 0 }} / C{{ detail.item.shotC || 0 }}）</span>
              <span v-if="detail.item.stockTotal > 0">库存：{{ detail.item.stockLeft }} / {{ detail.item.stockTotal }}</span>
              <span v-else>库存：不限量</span>
              <span>已售：{{ detail.item.soldCount }}</span>
            </div>
            <div v-if="detail.item.sampleUrl" class="d-meta">
              <el-link type="primary" :href="detail.item.sampleUrl" target="_blank">查看样片</el-link>
            </div>
          </div>
        </div>

        <div v-if="detail.contentDesc" class="d-desc">{{ detail.contentDesc }}</div>

        <div class="d-block">
          <div class="d-label">内含作品（{{ (detail.works || []).length }}）</div>
          <div class="d-works">
            <div v-for="w in detail.works || []" :key="w.id" class="w-item">
              <el-image v-if="w.coverUrl" :src="w.coverUrl" fit="cover" class="w-cover" />
              <div v-else class="w-cover ph">无封面</div>
              <div class="w-title">{{ w.title }}</div>
              <div class="text-muted">{{ w.workType }} · {{ w.shotLevel || '-' }}</div>
            </div>
            <el-empty v-if="!(detail.works || []).length" description="未关联作品" :image-size="60" />
          </div>
        </div>

        <div class="d-block" v-if="detail.creator">
          <div class="d-label">作者</div>
          <div class="d-meta">
            <span>{{ detail.creator.nickname }}</span>
            <span>等级：{{ detail.creator.level || '-' }}</span>
            <span>信誉：{{ detail.creator.creditScore ?? '-' }}</span>
            <span>状态：{{ detail.creator.statusText }}</span>
          </div>
        </div>

        <div class="d-block">
          <div class="d-label">售出统计</div>
          <div class="d-meta">
            <span>订单：{{ detail.sales?.orderCount || 0 }} 单</span>
            <span>成交额：{{ money(detail.sales?.salesAmount) }}</span>
            <span>已结算：{{ money(detail.sales?.settledAmount) }}</span>
            <span>已退款：{{ money(detail.sales?.refundedAmount) }}</span>
          </div>
        </div>

        <div class="d-block" v-if="detail.audit">
          <div class="d-label">审核记录</div>
          <div class="d-meta">
            <span>审核人：{{ detail.audit.reviewerName || '-' }}</span>
            <span>审核时间：{{ fmtTime(detail.audit.auditTime) }}</span>
          </div>
          <el-alert v-if="detail.audit.rejectReason" type="error" :closable="false" class="mt8" :title="`驳回原因：${detail.audit.rejectReason}`" />
        </div>

        <el-form v-if="mode === 'audit'" label-width="80px" class="mt12">
          <el-form-item label="审核结论">
            <el-radio-group v-model="auditForm.approved">
              <el-radio :label="true">通过并上架</el-radio>
              <el-radio :label="false">驳回</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="审核意见">
            <el-input
              v-model="auditForm.remark"
              type="textarea"
              :rows="2"
              maxlength="300"
              show-word-limit
              :placeholder="auditForm.approved ? '可留空，会通知作者已上架' : '驳回必须填写原因，将原样通知作者'"
            />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="dialogVisible = false">关闭</el-button>
        <el-button v-if="mode === 'audit'" type="primary" :loading="auditing" @click="doAudit">
          确认{{ auditForm.approved ? '通过' : '驳回' }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 售出统计 -->
    <el-drawer v-model="salesVisible" title="整包售出统计" size="560px">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="累计售出">{{ sales.soldTotal || 0 }} 份</el-descriptions-item>
        <el-descriptions-item label="整包订单">{{ sales.orderCount || 0 }} 单</el-descriptions-item>
        <el-descriptions-item label="累计成交额">{{ money(sales.salesAmount) }}</el-descriptions-item>
        <el-descriptions-item label="累计已结算">{{ money(sales.settledAmount) }}</el-descriptions-item>
        <el-descriptions-item label="累计已退款">{{ money(sales.refundedAmount) }}</el-descriptions-item>
        <el-descriptions-item label="在售 / 已售完">{{ sales.onPackageCount || 0 }} / {{ sales.soldOutPackageCount || 0 }}</el-descriptions-item>
      </el-descriptions>
      <div class="d-label mt12">销量前 {{ (sales.rows || []).length }} 整包</div>
      <el-table :data="sales.rows || []" border size="small" class="mt8">
        <el-table-column prop="name" label="整包" min-width="150" show-overflow-tooltip />
        <el-table-column prop="creatorName" label="作者" width="110" />
        <el-table-column prop="soldCount" label="已售" width="70" />
        <el-table-column label="成交额" width="110">
          <template #default="{ row }">{{ money(row.salesAmount) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag size="small" :type="PACKAGE_STATUS_TAG[row.status] || 'info'">{{ row.statusText }}</el-tag>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!(sales.rows || []).length" description="暂无售出记录" />
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { DataAnalysis } from '@element-plus/icons-vue'
import { money } from '@/utils/format'
import {
  PACKAGE_STATUS_OPTIONS,
  PACKAGE_STATUS_TAG,
  auditPackage,
  packageAuditOptions,
  packageDetail,
  packageSales,
  pagePackage,
  shelfPackage
} from '@/features/package/api'

const loading = ref(false)
const auditing = ref(false)
const rows = ref([])
const total = ref(0)
const options = ref({})
const detail = ref(null)
const dialogVisible = ref(false)
const mode = ref('view')
const salesVisible = ref(false)
const sales = ref({})

const query = reactive({ pageNum: 1, pageSize: 10, status: 'PENDING', deliverType: '', keyword: '' })
const auditForm = reactive({ packageId: null, approved: true, remark: '' })

function statusCount(code) {
  return options.value.statusCounts?.[code] ?? 0
}

function fmtTime(v) {
  if (!v) return '-'
  return String(v).replace('T', ' ').slice(0, 16)
}

async function loadOptions() {
  options.value = await packageAuditOptions()
}

async function load() {
  loading.value = true
  try {
    const data = await pagePackage(query)
    rows.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}

function search() {
  query.pageNum = 1
  load()
}

function reset() {
  query.deliverType = ''
  query.keyword = ''
  search()
}

async function openDetail(row) {
  mode.value = 'view'
  detail.value = await packageDetail(row.id)
  dialogVisible.value = true
}

async function openAudit(row) {
  mode.value = 'audit'
  auditForm.packageId = row.id
  auditForm.approved = true
  auditForm.remark = ''
  detail.value = await packageDetail(row.id)
  dialogVisible.value = true
}

async function doAudit() {
  if (!auditForm.approved && !(auditForm.remark || '').trim()) {
    return ElMessage.warning('驳回必须填写原因，将原样通知作者')
  }
  auditing.value = true
  try {
    const res = await auditPackage({ ...auditForm })
    ElMessage.success(`已${auditForm.approved ? '通过' : '驳回'}：${res.statusText}`)
    dialogVisible.value = false
    await loadOptions()
    load()
  } finally {
    auditing.value = false
  }
}

async function doShelf(row, on) {
  try {
    await ElMessageBox.confirm(
      on ? `确认上架《${row.name}》？上架后买家可立即下单。` : `确认下架《${row.name}》？下架后买家无法购买。`,
      on ? '上架' : '下架',
      { type: 'warning' }
    )
  } catch (e) {
    return
  }
  const res = await shelfPackage({ packageId: row.id, on })
  ElMessage.success(res.statusText || '操作成功')
  await loadOptions()
  load()
}

async function openSales() {
  sales.value = await packageSales()
  salesVisible.value = true
}

onMounted(async () => {
  await loadOptions()
  load()
})
</script>

<style scoped lang="scss">
.status-tabs {
  margin-bottom: 8px;
}

.filter {
  margin-bottom: 4px;
}

.thumb {
  width: 56px;
  height: 72px;
  border-radius: 6px;
}

.text-muted {
  color: #909399;
  font-size: 12px;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.detail {
  max-height: 62vh;
  overflow-y: auto;
  padding-right: 4px;
}

.d-head {
  display: flex;
  gap: 14px;
}

.d-cover {
  width: 120px;
  height: 160px;
  border-radius: 8px;
  background: #f2f3f8;
}

.d-main {
  flex: 1;
}

.d-name {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 6px;
}

.d-tags {
  display: flex;
  gap: 6px;
  margin-bottom: 8px;
}

.d-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  font-size: 12px;
  color: #606266;
  margin-bottom: 4px;
}

.d-desc {
  margin-top: 10px;
  padding: 8px 10px;
  background: #f7f8fa;
  border-radius: 6px;
  font-size: 12px;
  color: #606266;
  line-height: 1.6;
}

.d-block {
  margin-top: 14px;
}

.d-label {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 6px;
}

.d-works {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.w-item {
  width: 96px;
  font-size: 12px;
}

.w-cover {
  width: 96px;
  height: 72px;
  border-radius: 6px;
  background: #f2f3f8;
}

.w-cover.ph {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #b6bccb;
  font-size: 11px;
}

.w-title {
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mt8 {
  margin-top: 8px;
}

.mt12 {
  margin-top: 12px;
}
</style>

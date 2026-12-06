<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">申诉复核</div>
        <div class="sub">
          待复核 {{ options.pendingCount || 0 }} 条 · 超时 {{ options.overdueCount || 0 }} 条 ·
          申诉开放 {{ options.appealDays || 7 }} 天 · 复核时限 {{ options.reviewSlaHours || 72 }} 小时
          （POST /api/backend/report/appeal/page）
        </div>
      </div>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 130px" @change="search(1)">
            <el-option v-for="o in APPEAL_STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="对象">
          <el-select v-model="query.targetType" placeholder="全部" clearable style="width: 120px" @change="search(1)">
            <el-option v-for="o in TARGET_TYPE_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="申诉理由" clearable style="width: 200px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-result v-if="missed" icon="info" title="接口待实现">
        <template #sub-title>backend 9902 未响应 /api/backend/report/appeal/page，请确认服务已启动。</template>
      </el-result>

      <template v-else>
        <el-table v-loading="loading" :data="rows" border stripe>
          <el-table-column prop="id" label="申诉单 ID" width="190" class-name="mono" />
          <el-table-column label="处置对象" min-width="200">
            <template #default="{ row }">
              <el-tag size="small" effect="plain">{{ row.targetTypeText }}</el-tag>
              <span class="ml">{{ row.workTitle || ('工单 #' + row.reportId) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="nickname" label="申诉人" width="130" show-overflow-tooltip />
          <el-table-column prop="reportType" label="原分类" width="110" />
          <el-table-column prop="handleActionText" label="原处置" width="110" />
          <el-table-column prop="reason" label="申诉理由" min-width="240" show-overflow-tooltip />
          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <el-tag :type="APPEAL_STATUS_TAG[row.status] || 'info'" effect="plain">{{ row.statusText }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="申诉时间" width="160">
            <template #default="{ row }">
              <div>{{ datetime(row.createdTime) }}</div>
              <el-tag v-if="row.overdue" type="danger" size="small" effect="dark">超时</el-tag>
              <el-tag v-else-if="row.withinWindow === false" type="warning" size="small" effect="plain">超期申诉</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openDetail(row)">
                {{ row.status === 'PENDING' ? '复核' : '详情' }}
              </el-button>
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

    <!-- 详情 + 复核 -->
    <el-drawer v-model="drawer" title="申诉复核" size="640px" @closed="onClosed">
      <div v-loading="detailLoading" class="drawer-body">
        <template v-if="detail.id">
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="申诉单 ID">{{ detail.id }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="APPEAL_STATUS_TAG[detail.status] || 'info'" effect="plain">{{ detail.statusText }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="原工单">
              {{ detail.targetTypeText }} #{{ detail.reportId }}
            </el-descriptions-item>
            <el-descriptions-item label="申诉时间">{{ datetime(detail.createdTime) }}</el-descriptions-item>
            <el-descriptions-item label="申诉理由" :span="2">{{ detail.reason }}</el-descriptions-item>
            <el-descriptions-item v-if="detail.withinWindow === false" label="时效提示" :span="2">
              <el-tag type="warning" effect="plain">
                该申诉已超出 {{ detail.appealDays }} 天申诉期提交，请谨慎判断是否受理
              </el-tag>
            </el-descriptions-item>
          </el-descriptions>

          <div v-if="detail.report" class="block">
            <div class="block-title">原举报工单</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="分类">{{ detail.report.reportType }}</el-descriptions-item>
              <el-descriptions-item label="结论">{{ detail.report.statusText }}</el-descriptions-item>
              <el-descriptions-item label="处置动作">{{ detail.report.handleActionText || '-' }}</el-descriptions-item>
              <el-descriptions-item label="处理人">{{ detail.report.handlerName || '-' }}</el-descriptions-item>
              <el-descriptions-item label="举报说明" :span="2">{{ detail.report.reason }}</el-descriptions-item>
              <el-descriptions-item label="处理说明" :span="2">{{ detail.report.handleNote || '-' }}</el-descriptions-item>
            </el-descriptions>
          </div>

          <div v-if="detail.work" class="block">
            <div class="block-title">被处置作品</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="标题">{{ detail.work.title }}</el-descriptions-item>
              <el-descriptions-item label="状态">{{ detail.work.statusText }}</el-descriptions-item>
              <el-descriptions-item label="累计举报 / 有效举报">
                {{ detail.work.reportCnt || 0 }} / {{ detail.work.effectiveReportCnt || 0 }}
              </el-descriptions-item>
              <el-descriptions-item label="权重">{{ detail.work.weightScore }}</el-descriptions-item>
            </el-descriptions>
          </div>

          <div v-if="detail.commentContent" class="block">
            <div class="block-title">被处置评论</div>
            <div class="comment">{{ detail.commentContent }}</div>
          </div>

          <div v-if="detail.author" class="block">
            <div class="block-title">被处置方（申诉人）</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="昵称">{{ detail.author.nickname || '-' }}</el-descriptions-item>
              <el-descriptions-item label="信誉分">{{ detail.author.creditScore ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="账号状态">{{ detail.author.statusText }}</el-descriptions-item>
              <el-descriptions-item label="创作者 ID">{{ detail.author.creatorId }}</el-descriptions-item>
            </el-descriptions>
          </div>

          <div v-if="(detail.creditLogs || []).length" class="block">
            <div class="block-title">
              本工单扣分流水（可回滚合计 {{ detail.revocablePoints || 0 }} 分）
            </div>
            <el-table :data="detail.creditLogs" size="small" border>
              <el-table-column prop="changeScore" label="变动" width="80" />
              <el-table-column label="前 → 后" width="120">
                <template #default="{ row }">{{ row.beforeScore }} → {{ row.afterScore }}</template>
              </el-table-column>
              <el-table-column prop="sourceText" label="来源" width="100" />
              <el-table-column prop="remark" label="备注" show-overflow-tooltip />
            </el-table>
          </div>

          <div v-if="!detail.reviewable" class="block">
            <div class="block-title">复核结果</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="结论">{{ detail.statusText }}</el-descriptions-item>
              <el-descriptions-item label="复核人">{{ detail.handlerName || '-' }}</el-descriptions-item>
              <el-descriptions-item label="复核时间" :span="2">{{ datetime(detail.handledTime) }}</el-descriptions-item>
              <el-descriptions-item label="复核说明" :span="2">{{ detail.handleNote || '-' }}</el-descriptions-item>
            </el-descriptions>
          </div>

          <div v-else class="block">
            <div class="block-title">复核处理</div>
            <el-form :model="form" label-width="96px">
              <el-form-item label="复核结论">
                <el-radio-group v-model="form.approved">
                  <el-radio :label="true">申诉成立（撤销处罚）</el-radio>
                  <el-radio :label="false">维持原判</el-radio>
                </el-radio-group>
              </el-form-item>
              <el-form-item label="复核说明">
                <el-input
                  v-model="form.note"
                  type="textarea"
                  :rows="3"
                  maxlength="300"
                  show-word-limit
                  placeholder="必填，会通知申诉人；撤销时同时通知原举报人"
                />
              </el-form-item>
              <el-form-item>
                <el-button type="primary" :loading="submitting" @click="submit">提交复核</el-button>
                <span class="hint">
                  撤销会：回滚本工单信誉分、恢复作品上架与有效举报数、恢复被隐藏评论、解除封禁并重算权重
                </span>
              </el-form-item>
            </el-form>
          </div>
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  APPEAL_STATUS_OPTIONS,
  APPEAL_STATUS_TAG,
  appealDetail,
  appealOptions,
  handleAppeal,
  pageAppeal,
  TARGET_TYPE_OPTIONS
} from '@/features/report/api'
import { datetime } from '@/utils/format'

const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)
const options = ref({ appealDays: 7, reviewSlaHours: 72, pendingCount: 0, overdueCount: 0 })

const query = reactive({ pageNum: 1, pageSize: 10, status: 'PENDING', targetType: '', keyword: '' })

const drawer = ref(false)
const detailLoading = ref(false)
const detail = ref({})
const submitting = ref(false)
const form = reactive({ approved: true, note: '' })

async function load() {
  loading.value = true
  try {
    const res = await pageAppeal({ ...query })
    rows.value = res.list || []
    total.value = res.total || 0
    missed.value = false
  } catch (e) {
    missed.value = true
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
  query.status = 'PENDING'
  query.targetType = ''
  query.keyword = ''
  search(1)
}

async function loadOptions() {
  try {
    options.value = (await appealOptions()) || options.value
  } catch (e) {
    // 选项拉不到时页面仍可查询
  }
}

async function openDetail(row) {
  drawer.value = true
  detailLoading.value = true
  detail.value = {}
  try {
    detail.value = (await appealDetail(row.id)) || {}
    form.approved = true
    form.note = ''
  } catch (e) {
    ElMessage.error('申诉详情加载失败')
  } finally {
    detailLoading.value = false
  }
}

function onClosed() {
  detail.value = {}
}

async function submit() {
  if (!form.note.trim()) {
    ElMessage.warning('复核说明必填')
    return
  }
  try {
    await ElMessageBox.confirm(
      form.approved
        ? '确认申诉成立？将回滚该工单的信誉分扣减、恢复作品/评论/封禁状态并重算权重，同时通知双方。'
        : '确认维持原判？处罚数据不变，复核说明会通知申诉人。',
      '提交复核',
      { type: 'warning', confirmButtonText: '确认提交' }
    )
  } catch (e) {
    return
  }
  submitting.value = true
  try {
    const res = await handleAppeal({
      appealId: detail.value.id,
      approved: form.approved,
      note: form.note.trim()
    })
    const extra = form.approved
      ? `加回 ${res.creditRestored ?? 0} 分（${res.creditBefore ?? '-'}→${res.creditAfter ?? '-'}），作品 ${res.workStatusAfter || '-'}`
      : '已维持原判'
    ElMessage.success(`复核完成：${extra}`)
    drawer.value = false
    load()
    loadOptions()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadOptions()
  load()
})
</script>

<style scoped lang="scss">
.ml {
  margin-left: 6px;
}

.drawer-body {
  padding: 4px 4px 20px;
}

.block {
  margin-top: 18px;

  .block-title {
    font-size: 13px;
    font-weight: 600;
    color: #303133;
    margin-bottom: 8px;
  }
}

.comment {
  padding: 10px 12px;
  font-size: 13px;
  line-height: 1.7;
  color: #606266;
  background: #f7f8fa;
  border-radius: 6px;
  word-break: break-all;
}

.hint {
  margin-left: 12px;
  font-size: 12px;
  color: #909399;
}
</style>

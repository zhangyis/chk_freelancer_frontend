<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">举报处理</div>
        <div class="sub">
          待审 {{ options.pendingCount || 0 }} 条 · 超时 {{ options.overdueCount || 0 }} 条 ·
          SLA {{ options.slaHours || 24 }} 小时（POST /api/backend/report/page）
        </div>
      </div>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 130px" @change="search(1)">
            <el-option v-for="o in REPORT_STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="对象">
          <el-select v-model="query.targetType" placeholder="全部" clearable style="width: 120px" @change="search(1)">
            <el-option v-for="o in TARGET_TYPE_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="query.reportType" placeholder="全部" clearable style="width: 140px" @change="search(1)">
            <el-option v-for="o in options.reportTypes || []" :key="o.code" :label="o.name" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="举报说明" clearable style="width: 200px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-result v-if="missed" icon="info" title="接口待实现">
        <template #sub-title>backend 9902 未响应 /api/backend/report/page，请确认服务已启动。</template>
      </el-result>

      <template v-else>
        <el-table v-loading="loading" :data="rows" border stripe>
          <el-table-column prop="id" label="工单 ID" width="190" class-name="mono" />
          <el-table-column label="举报对象" min-width="200">
            <template #default="{ row }">
              <el-tag size="small" effect="plain">{{ row.targetTypeText }}</el-tag>
              <span class="ml">{{ row.workTitle || ('#' + row.targetId) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="reporterName" label="举报人" width="130" show-overflow-tooltip />
          <el-table-column prop="reportType" label="分类" width="110" />
          <el-table-column prop="reason" label="举报说明" min-width="240" show-overflow-tooltip />
          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <el-tag :type="REPORT_STATUS_TAG[row.status] || 'info'" effect="plain">{{ row.statusText }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="提交时间" width="160">
            <template #default="{ row }">
              <div>{{ datetime(row.createdTime) }}</div>
              <el-tag v-if="row.overdue" type="danger" size="small" effect="dark">超时</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button
                v-if="row.status === 'PENDING' || row.status === 'PROCESSING'"
                link
                type="danger"
                @click="openDetail(row)"
              >
                处理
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

    <!-- 详情 + 处理 -->
    <el-drawer v-model="drawer" title="举报工单" size="620px" @closed="onClosed">
      <div v-loading="detailLoading" class="drawer-body">
        <template v-if="detail.id">
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="工单 ID">{{ detail.id }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="REPORT_STATUS_TAG[detail.status] || 'info'" effect="plain">{{ detail.statusText }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="举报对象">
              {{ detail.targetTypeText }} #{{ detail.targetId }}
            </el-descriptions-item>
            <el-descriptions-item label="举报分类">{{ detail.reportType }}</el-descriptions-item>
            <el-descriptions-item label="举报人">{{ detail.reporterName || detail.reporterId }}</el-descriptions-item>
            <el-descriptions-item label="提交时间">{{ datetime(detail.createdTime) }}</el-descriptions-item>
            <el-descriptions-item label="举报说明" :span="2">{{ detail.reason }}</el-descriptions-item>
            <el-descriptions-item v-if="detail.commentContent" label="被举报评论" :span="2">
              {{ detail.commentContent }}
            </el-descriptions-item>
          </el-descriptions>

          <div v-if="(detail.evidenceUrls || []).length" class="block">
            <div class="block-title">证据（{{ detail.evidenceUrls.length }}）</div>
            <div class="evidence">
              <el-image
                v-for="(url, i) in detail.evidenceUrls"
                :key="i"
                :src="url"
                :preview-src-list="detail.evidenceUrls"
                :initial-index="i"
                fit="cover"
                class="ev-img"
              />
            </div>
          </div>

          <div v-if="detail.work" class="block">
            <div class="block-title">作品摘要</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="标题">{{ detail.work.title }}</el-descriptions-item>
              <el-descriptions-item label="状态">{{ detail.work.statusText }}</el-descriptions-item>
              <el-descriptions-item label="赞 / 藏 / 评">
                {{ detail.work.likeCnt || 0 }} / {{ detail.work.collectCnt || 0 }} / {{ detail.work.commentCnt || 0 }}
              </el-descriptions-item>
              <el-descriptions-item label="累计举报 / 有效举报">
                {{ detail.work.reportCnt || 0 }} / {{ detail.work.effectiveReportCnt || 0 }}
              </el-descriptions-item>
              <el-descriptions-item label="权重">{{ detail.work.weightScore }}</el-descriptions-item>
              <el-descriptions-item label="实时排序分">{{ detail.work.sortScore }}</el-descriptions-item>
              <el-descriptions-item label="同作品有效举报" :span="2">
                {{ detail.sameWorkEffectiveCount || 0 }} 条（同作品累计扣分上限见系统配置）
              </el-descriptions-item>
            </el-descriptions>
          </div>

          <div v-if="detail.author" class="block">
            <div class="block-title">被处置方</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="昵称">{{ detail.author.nickname || '-' }}</el-descriptions-item>
              <el-descriptions-item label="信誉分">{{ detail.author.creditScore ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="账号状态">{{ detail.author.statusText }}</el-descriptions-item>
              <el-descriptions-item label="创作者 ID">{{ detail.author.creatorId }}</el-descriptions-item>
            </el-descriptions>
          </div>

          <div v-if="isFinished" class="block">
            <div class="block-title">处理结果</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="结论">{{ detail.statusText }}</el-descriptions-item>
              <el-descriptions-item label="处置动作">{{ detail.handleActionText || '-' }}</el-descriptions-item>
              <el-descriptions-item label="处理人">{{ detail.handlerName || '-' }}</el-descriptions-item>
              <el-descriptions-item label="处理时间">{{ datetime(detail.handledTime) }}</el-descriptions-item>
              <el-descriptions-item label="处理说明" :span="2">{{ detail.handleNote || '-' }}</el-descriptions-item>
            </el-descriptions>
          </div>

          <div v-else class="block">
            <div class="block-title">处理</div>
            <el-form :model="form" label-width="96px">
              <el-form-item label="审核结论">
                <el-radio-group v-model="form.approved" @change="onApprovedChange">
                  <el-radio :label="true">举报成立</el-radio>
                  <el-radio :label="false">驳回</el-radio>
                </el-radio-group>
              </el-form-item>
              <el-form-item v-if="form.approved" label="处置动作">
                <el-select v-model="form.handleAction" placeholder="请选择" style="width: 260px">
                  <el-option
                    v-for="o in actionOptions"
                    :key="o.code"
                    :label="o.name"
                    :value="o.code"
                  />
                </el-select>
              </el-form-item>
              <el-form-item :label="form.approved ? '处理说明' : '驳回说明'">
                <el-input
                  v-model="form.note"
                  type="textarea"
                  :rows="3"
                  maxlength="300"
                  show-word-limit
                  :placeholder="form.approved ? '选填，会随通知下发给双方' : '必填，会原样通知举报人'"
                />
              </el-form-item>
              <el-form-item>
                <el-button type="primary" :loading="submitting" @click="submit">提交处理</el-button>
                <span class="hint">
                  成立后会：扣被处置方信誉分、重算作品权重、下架/隐藏（按处置动作）、通知双方（文案与开关见「配置 → 通知模板」，OPT5）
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
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  handleReport,
  pageReport,
  reportDetail,
  reportOptions,
  REPORT_STATUS_OPTIONS,
  REPORT_STATUS_TAG,
  TARGET_TYPE_OPTIONS
} from '@/features/report/api'
import { datetime } from '@/utils/format'

const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)
const options = ref({ reportTypes: [], handleActions: [], pendingCount: 0, overdueCount: 0, slaHours: 24 })

const query = reactive({ pageNum: 1, pageSize: 10, status: 'PENDING', targetType: '', reportType: '', keyword: '' })

const drawer = ref(false)
const detailLoading = ref(false)
const detail = ref({})
const submitting = ref(false)
const form = reactive({ approved: true, handleAction: '', note: '' })

const isFinished = computed(() => detail.value.status === 'APPROVED' || detail.value.status === 'REJECTED')

/**
 * 处置动作与举报对象必须匹配（后端也会校验）：评论类只能隐藏评论，作品类才能下架
 */
const actionOptions = computed(() => {
  const all = options.value.handleActions || []
  return all.filter((o) => {
    if (o.code === 'HIDE') return detail.value.targetType === 'COMMENT'
    if (o.code === 'OFFLINE' || o.code === 'BAN') return !!detail.value.workId || detail.value.targetType === 'USER'
    return o.code === 'NONE'
  })
})

async function load() {
  loading.value = true
  try {
    const res = await pageReport({ ...query })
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
  query.reportType = ''
  query.keyword = ''
  search(1)
}

async function loadOptions() {
  try {
    options.value = (await reportOptions()) || options.value
  } catch (e) {
    // 选项拉不到时页面仍可查询
  }
}

async function openDetail(row) {
  drawer.value = true
  detailLoading.value = true
  detail.value = {}
  try {
    detail.value = (await reportDetail(row.id)) || {}
    form.approved = true
    form.handleAction = ''
    form.note = ''
    if (detail.value.targetType === 'COMMENT') form.handleAction = 'HIDE'
    else if (detail.value.workId) form.handleAction = 'OFFLINE'
    else form.handleAction = 'NONE'
  } catch (e) {
    ElMessage.error('工单详情加载失败')
  } finally {
    detailLoading.value = false
  }
}

function onApprovedChange() {
  if (!form.approved) form.handleAction = ''
}

function onClosed() {
  detail.value = {}
}

async function submit() {
  if (form.approved && !form.handleAction) {
    ElMessage.warning('请选择处置动作')
    return
  }
  if (!form.approved && !form.note.trim()) {
    ElMessage.warning('驳回必须填写说明')
    return
  }
  try {
    await ElMessageBox.confirm(
      form.approved
        ? '确认举报成立？将扣减被处置方信誉分、重算作品权重并通知双方。'
        : '确认驳回？驳回说明会原样通知举报人。',
      '提交处理',
      { type: 'warning', confirmButtonText: '确认提交' }
    )
  } catch (e) {
    return
  }
  submitting.value = true
  try {
    const res = await handleReport({
      reportId: detail.value.id,
      approved: form.approved,
      handleAction: form.approved ? form.handleAction : 'NONE',
      note: form.note.trim()
    })
    const extra = form.approved
      ? `扣分 ${res.creditDeducted ?? 0}（${res.creditBefore ?? '-'}→${res.creditAfter ?? '-'}），权重 ${res.weightBefore}→${res.weightAfter}`
      : '已驳回'
    ElMessage.success(`处理完成：${extra}`)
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

.evidence {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;

  .ev-img {
    width: 96px;
    height: 96px;
    border-radius: 6px;
    border: 1px solid #ebeef5;
  }
}

.hint {
  margin-left: 12px;
  font-size: 12px;
  color: #909399;
}
</style>

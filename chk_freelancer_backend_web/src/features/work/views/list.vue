<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">作品审核</div>
        <div class="sub">
          共 {{ options.totalCount || 0 }} 个 · 待审 {{ options.pendingCount || 0 }} 个 · 已通过
          {{ options.passedCount || 0 }} 个 · 已驳回 {{ options.rejectedCount || 0 }} 个 · 已下架
          {{ options.offCount || 0 }} 个（POST /api/backend/work/page）
        </div>
      </div>
    </div>

    <div class="page-card">
      <!-- 状态 tab：默认「全部」，每档带数量；审核后自动切到结果所在档，避免「审完就找不到了」 -->
      <el-tabs v-model="query.status" class="status-tabs" @tab-change="search(1)">
        <el-tab-pane label="全部" name="ALL" />
        <el-tab-pane
          v-for="o in workStatusOptions"
          :key="o.value"
          :label="`${o.label} ${statusCount(o.value)}`"
          :name="o.value"
        />
      </el-tabs>

      <el-form inline class="filter">
        <el-form-item label="类型">
          <el-select v-model="query.workType" placeholder="全部" clearable style="width: 120px" @change="search(1)">
            <el-option v-for="o in options.workTypes || []" :key="o.code" :label="o.name" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="作品标题" clearable style="width: 220px" @keyup.enter="search(1)" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-result v-if="missed" icon="info" title="接口待实现">
        <template #sub-title>backend 9902 未响应 /api/backend/work/page，请确认服务已启动。</template>
      </el-result>

      <template v-else>
        <el-table v-loading="loading" :data="rows" border stripe>
          <el-table-column label="封面" width="86">
            <template #default="{ row }">
              <el-image
                v-if="row.coverUrl"
                :src="mediaUrl(row.coverUrl)"
                :preview-src-list="[mediaUrl(row.coverUrl)]"
                fit="cover"
                class="thumb"
              />
              <span v-else class="text-muted">{{ row.workType === 'VIDEO' ? '无封面' : '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="title" label="标题" min-width="200" show-overflow-tooltip />
          <el-table-column label="类型" width="90">
            <template #default="{ row }">
              <el-tag size="small" effect="plain">{{ row.workTypeText }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="authorName" label="作者" width="130" show-overflow-tooltip />
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="WORK_STATUS_TAG[row.status] || 'info'" effect="plain">{{ row.statusText }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="提交时间" width="160">
            <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openDetail(row)">详情</el-button>
              <el-button v-if="row.status === 'PENDING'" link type="danger" @click="openDetail(row, true)">
                审核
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

    <!-- 详情 + 审核 -->
    <el-drawer v-model="drawer" title="作品详情" size="760px" @closed="onClosed">
      <div v-loading="detailLoading" class="drawer-body">
        <template v-if="detail.id">
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="作品 ID">{{ detail.id }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="WORK_STATUS_TAG[detail.status] || 'info'" effect="plain">{{ detail.statusText }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="标题" :span="2">{{ detail.title }}</el-descriptions-item>
            <el-descriptions-item label="类型">{{ detail.workTypeText }}</el-descriptions-item>
            <el-descriptions-item label="提交时间">{{ datetime(detail.createdTime) }}</el-descriptions-item>
            <el-descriptions-item label="题材">{{ detail.theme || '-' }}</el-descriptions-item>
            <el-descriptions-item label="画风">{{ detail.style || '-' }}</el-descriptions-item>
            <el-descriptions-item label="镜头等级">{{ detail.shotLevel || '-' }}</el-descriptions-item>
            <el-descriptions-item label="视频时长">
              {{ detail.duration ? detail.duration + ' 秒' : '-' }}
            </el-descriptions-item>
            <el-descriptions-item label="分辨率">
              {{ detail.width && detail.height ? detail.width + ' × ' + detail.height : '-' }}
            </el-descriptions-item>
            <el-descriptions-item label="浏览 / 赞 / 藏 / 评">
              {{ detail.viewCount || 0 }} / {{ detail.likeCnt || 0 }} / {{ detail.collectCnt || 0 }} /
              {{ detail.commentCnt || 0 }}
            </el-descriptions-item>
            <el-descriptions-item v-if="detail.description" label="作品说明" :span="2">
              {{ detail.description }}
            </el-descriptions-item>
          </el-descriptions>

          <div v-if="(detail.images || []).length" class="block">
            <div class="block-title">图片（{{ detail.images.length }}）</div>
            <div class="gallery">
              <el-image
                v-for="(url, i) in detail.images"
                :key="i"
                :src="mediaUrl(url)"
                :preview-src-list="detail.images.map(mediaUrl)"
                :initial-index="i"
                fit="cover"
                class="gallery-img"
              />
            </div>
          </div>

          <div v-if="detail.video" class="block">
            <div class="block-title">视频</div>
            <video :src="mediaUrl(detail.video.url)" :poster="mediaUrl(detail.video.coverUrl)" controls class="video" />
            <div class="hint">{{ detail.video.url }}</div>
          </div>

          <div v-if="detail.content" class="block">
            <div class="block-title">剧本文案（{{ detail.content.length }} 字）</div>
            <pre class="script">{{ detail.content }}</pre>
          </div>

          <div v-if="detail.author" class="block">
            <div class="block-title">作者</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="昵称">{{ detail.author.nickname || '-' }}</el-descriptions-item>
              <el-descriptions-item label="信誉分">{{ detail.author.creditScore ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="账号状态">{{ detail.author.statusText }}</el-descriptions-item>
              <el-descriptions-item label="创作者 ID">{{ detail.author.creatorId }}</el-descriptions-item>
            </el-descriptions>
          </div>

          <div class="block">
            <div class="block-title">审核记录</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="当前状态">{{ detail.audit.statusText }}</el-descriptions-item>
              <el-descriptions-item label="审核人">{{ detail.audit.reviewerName || detail.audit.reviewerId || '-' }}</el-descriptions-item>
              <el-descriptions-item label="审核时间">{{ datetime(detail.audit.auditTime) }}</el-descriptions-item>
              <el-descriptions-item label="审核意见">{{ detail.audit.auditRemark || '-' }}</el-descriptions-item>
            </el-descriptions>
          </div>

          <div v-if="detail.status === 'PENDING'" class="block">
            <div class="block-title">审核</div>
            <el-form :model="form" label-width="96px">
              <el-form-item label="审核结论">
                <el-radio-group v-model="form.approved">
                  <el-radio :label="true">通过</el-radio>
                  <el-radio :label="false">驳回</el-radio>
                </el-radio-group>
              </el-form-item>
              <el-form-item v-if="!form.approved" label="驳回原因">
                <el-input
                  v-model="form.remark"
                  type="textarea"
                  :rows="3"
                  maxlength="300"
                  show-word-limit
                  placeholder="必填，会原样通知作者，作者修改后可重新提交"
                />
              </el-form-item>
              <el-form-item>
                <el-button type="primary" :loading="submitting" @click="submit">提交审核</el-button>
                <span class="hint">
                  通过后：作品立即出现在 C 端「作品广场」，其他用户可见可点赞/收藏/评论，同时保留在【已通过】；<br />
                  驳回后：仅作者可见，并在作品详情展示驳回原因，可在【已驳回】查看；两种结果都通知作者。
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
  auditWork,
  mediaUrl,
  pageWork,
  workAuditOptions,
  workDetail,
  WORK_STATUS_OPTIONS,
  WORK_STATUS_TAG
} from '@/features/work/api'
import { datetime } from '@/utils/format'

const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)
const options = ref({
  statuses: [],
  workTypes: [],
  statusCounts: {},
  totalCount: 0,
  pendingCount: 0,
  passedCount: 0,
  rejectedCount: 0,
  offCount: 0
})

/**
 * 状态档位：固定四档（待审/已通过/已驳回/已下架），数量取后端 statusCounts，取不到显示 0
 */
const workStatusOptions = WORK_STATUS_OPTIONS

function statusCount(code) {
  const counts = options.value.statusCounts || {}
  return counts[code] ?? 0
}

/** 列表默认「全部」（ALL 只是前端 tab 值，请求时转成空串 = 后端不过滤状态） */
const query = reactive({ pageNum: 1, pageSize: 10, status: 'ALL', workType: '', keyword: '' })

const drawer = ref(false)
const detailLoading = ref(false)
const detail = ref({})
const submitting = ref(false)
const form = reactive({ approved: true, remark: '' })

async function load() {
  loading.value = true
  try {
    const res = await pageWork({ ...query, status: query.status === 'ALL' ? '' : query.status })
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
  query.status = 'ALL'
  query.workType = ''
  query.keyword = ''
  search(1)
}

async function loadOptions() {
  try {
    options.value = (await workAuditOptions()) || options.value
  } catch (e) {
    // 选项拉不到时页面仍可查询
  }
}

async function openDetail(row) {
  drawer.value = true
  detailLoading.value = true
  detail.value = {}
  try {
    detail.value = (await workDetail(row.id)) || {}
    form.approved = true
    form.remark = ''
  } catch (e) {
    ElMessage.error('作品详情加载失败')
  } finally {
    detailLoading.value = false
  }
}

function onClosed() {
  detail.value = {}
}

async function submit() {
  if (!form.approved && !form.remark.trim()) {
    ElMessage.warning('驳回必须填写原因')
    return
  }
  try {
    await ElMessageBox.confirm(
      form.approved
        ? '确认通过？作品将公开展示，其他用户可见并可互动，同时通知作者。'
        : '确认驳回？驳回原因会原样通知作者，作者在作品详情可见。',
      '提交审核',
      { type: 'warning', confirmButtonText: '确认提交' }
    )
  } catch (e) {
    return
  }
  submitting.value = true
  try {
    const res = await auditWork({
      workId: detail.value.id,
      approved: form.approved,
      remark: form.approved ? '' : form.remark.trim()
    })
    const statusText = res.statusText || (form.approved ? '已通过' : '已驳回')
    // 审核成功后：明确告知结果去哪个 tab，并自动切过去 —— 避免「审核完作品从列表消失」的困惑
    ElMessage.success(`审核完成：${statusText}，可在【${statusText}】查看${res.notified ? '，已通知作者' : ''}`)
    drawer.value = false
    query.status = res.status || query.status
    search(1)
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
.status-tabs {
  margin-bottom: 6px;
}

.filter {
  margin-bottom: 4px;
}

.pager {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
}

.thumb {
  width: 56px;
  height: 40px;
  border-radius: 4px;
  border: 1px solid #ebeef5;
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

.gallery {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;

  .gallery-img {
    width: 104px;
    height: 104px;
    border-radius: 6px;
    border: 1px solid #ebeef5;
  }
}

.video {
  width: 100%;
  max-height: 360px;
  background: #000;
  border-radius: 6px;
}

.script {
  max-height: 240px;
  overflow: auto;
  margin: 0;
  padding: 12px;
  background: #fafafa;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

.hint {
  margin-top: 6px;
  font-size: 12px;
  color: #909399;
  line-height: 1.6;
}
</style>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">项目档案</div>
        <div class="sub">订单全部验收通过后自动归档，成片与源文件都在这里</div>
      </div>
    </div>

    <div class="page-card">
      <el-table :data="list" v-loading="loading">
        <el-table-column label="项目" min-width="220">
          <template #default="{ row }">
            <div>{{ row.title }}</div>
            <div class="tiny mono">{{ row.orderNo }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="creatorName" label="接单人" width="110" />
        <el-table-column prop="shotTotal" label="镜头" width="80" align="center" />
        <el-table-column label="金额" width="110" align="right">
          <template #default="{ row }">{{ money(row.amount) }}</template>
        </el-table-column>
        <el-table-column label="归档时间" width="150">
          <template #default="{ row }">{{ datetime(row.archiveTime) }}</template>
        </el-table-column>
        <el-table-column label="评价" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="row.reviewed ? 'success' : 'warning'" effect="plain">
              {{ row.reviewed ? '已评价' : '待评价' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" align="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">查看</el-button>
            <el-button v-if="!row.reviewed" link type="primary" @click="openReview(row)">去评价</el-button>
          </template>
        </el-table-column>
        <template #empty>还没有归档项目</template>
      </el-table>
    </div>

    <el-drawer v-model="drawerVisible" title="档案详情" size="520px">
      <div v-if="detail.id" v-loading="detailLoading">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="项目">{{ detail.title }}</el-descriptions-item>
          <el-descriptions-item label="订单号">
            <span class="mono">{{ detail.orderNo }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="接单人">{{ detail.creatorName }}（{{ detail.creatorLevel }}）</el-descriptions-item>
          <el-descriptions-item label="镜头 / 金额">
            {{ detail.shotTotal }} 镜 · {{ money(detail.amount) }}
          </el-descriptions-item>
          <el-descriptions-item label="验收时间">{{ datetime(detail.acceptedAt) }}</el-descriptions-item>
        </el-descriptions>

        <div class="section-title mt14">归档文件</div>
        <div v-for="(f, i) in detail.files || []" :key="i" class="file-row">
          <el-icon><Document /></el-icon>
          <span class="name">{{ f.name }}</span>
          <el-link type="primary" :underline="false" :href="f.url" target="_blank">下载</el-link>
        </div>
        <el-empty v-if="!detail.files?.length" description="暂无文件" :image-size="50" />

        <div class="section-title mt14">评价</div>
        <div v-if="detail.review" class="review-box">
          <el-rate :model-value="detail.review.totalScore" disabled show-score score-template="{value} 分" />
          <div class="stars">
            <span>画风还原 {{ detail.review.scoreStyle }}</span>
            <span>角色一致 {{ detail.review.scoreConsistency }}</span>
            <span>沟通 {{ detail.review.scoreComm }}</span>
            <span>守时 {{ detail.review.scoreOntime }}</span>
            <span>返工 {{ detail.review.scoreRework }}</span>
          </div>
          <div class="content">{{ detail.review.content || '无文字评价' }}</div>
        </div>
        <div v-else>
          <el-button type="primary" @click="openReview({ orderId: detail.orderId })">去评价</el-button>
        </div>
      </div>
    </el-drawer>

    <!-- 评价弹窗 -->
    <el-dialog v-model="reviewVisible" title="评价本次合作" width="520px">
      <el-form label-width="100px">
        <el-form-item v-for="f in scoreFields" :key="f.key" :label="f.label">
          <el-rate v-model="reviewForm[f.key]" />
        </el-form-item>
        <el-form-item label="评价内容">
          <el-input v-model="reviewForm.content" type="textarea" :rows="3" placeholder="对方会看到这条评价" />
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon>
        <template #title>评价会计入创作者信誉与信用分，直接影响后续接单成功率</template>
      </el-alert>
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitReviewForm">提交评价</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Document } from '@element-plus/icons-vue'
import { getArchivePage, getArchiveDetail, submitReview } from '@/features/archive/api'
import { money, datetime } from '@/utils/format'

const loading = ref(false)
const detailLoading = ref(false)
const submitting = ref(false)
const list = ref([])
const drawerVisible = ref(false)
const reviewVisible = ref(false)
const detail = ref({})
const reviewOrderId = ref(null)

const scoreFields = [
  { key: 'scoreStyle', label: '画风还原度' },
  { key: 'scoreConsistency', label: '角色一致性' },
  { key: 'scoreComm', label: '沟通效率' },
  { key: 'scoreOntime', label: '守时' },
  { key: 'scoreRework', label: '返工控制' }
]

const reviewForm = reactive({
  scoreStyle: 5,
  scoreConsistency: 5,
  scoreComm: 5,
  scoreOntime: 5,
  scoreRework: 5,
  content: '',
  tags: []
})

async function load() {
  loading.value = true
  try {
    const data = await getArchivePage({ pageNum: 1, pageSize: 50 })
    list.value = data.list || []
  } finally {
    loading.value = false
  }
}

async function openDetail(row) {
  drawerVisible.value = true
  detailLoading.value = true
  try {
    detail.value = await getArchiveDetail(row.id)
  } finally {
    detailLoading.value = false
  }
}

function openReview(row) {
  reviewOrderId.value = row.orderId
  reviewVisible.value = true
}

async function submitReviewForm() {
  submitting.value = true
  try {
    await submitReview({ orderId: reviewOrderId.value, ...reviewForm })
    ElMessage.success('评价已提交')
    reviewVisible.value = false
    load()
  } finally {
    submitting.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.tiny {
  font-size: 11px;
  color: #a0a6b8;
  margin-top: 2px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 10px;
}

.mt14 {
  margin-top: 14px;
}

.file-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 0;
  border-bottom: 1px dashed #f4f5f9;
  font-size: 12.5px;

  .name {
    flex: 1;
  }
}

.review-box {
  background: #fafbfe;
  border-radius: 8px;
  padding: 12px 14px;

  .stars {
    display: flex;
    gap: 12px;
    font-size: 11px;
    color: #8d94a6;
    margin: 8px 0;
  }

  .content {
    font-size: 12.5px;
    color: #4b5162;
    line-height: 1.7;
  }
}
</style>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">需求详情</div>
        <div class="sub">GET /api/backend/demand/{id}</div>
      </div>
      <el-button @click="back">返回列表</el-button>
    </div>

    <el-result v-if="missed" icon="info" title="接口待实现">
      <template #sub-title>backend 9902 未响应详情接口，请确认服务已启动。</template>
    </el-result>

    <template v-else>
      <div class="page-card">
        <div class="sec-title">基本信息</div>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="需求编号"><span class="mono">{{ detail.demandNo || '-' }}</span></el-descriptions-item>
          <el-descriptions-item label="标题" :span="2">{{ detail.title || '-' }}</el-descriptions-item>
          <el-descriptions-item label="发布企业">{{ detail.enterpriseName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="交付类型">{{ DELIVER_TYPE_LABEL[detail.deliverType] || detail.deliverType || '-' }}</el-descriptions-item>
          <el-descriptions-item label="当前状态">
            <el-tag :type="DEMAND_STATUS_TAG[detail.status] || 'info'" effect="plain">
              {{ detail.statusDesc || detail.status || '-' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="内容类型">
            <el-tag type="success" effect="plain">{{ detail.contentTypeDesc || ct.label }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="题材">{{ detail.theme || '-' }}{{ detail.themeGroup ? ' / ' + detail.themeGroup : '' }}</el-descriptions-item>
          <el-descriptions-item label="目标平台">{{ detail.targetPlatform || '-' }}</el-descriptions-item>
          <el-descriptions-item label="参考剧目">{{ detail.referenceDrama || '-' }}</el-descriptions-item>
          <el-descriptions-item label="画风">{{ detail.style || '-' }}</el-descriptions-item>
          <el-descriptions-item label="画幅 / 分辨率">{{ detail.aspectRatio || '-' }} / {{ detail.resolution || '-' }}</el-descriptions-item>
          <el-descriptions-item label="集数 / 单集时长">{{ detail.episodeCount ?? '-' }} 集 / {{ detail.episodeDuration ?? '-' }} 秒</el-descriptions-item>
        </el-descriptions>
      </div>

      <div class="page-card">
        <div class="sec-title">预算与{{ ct.label }}配比</div>
        <el-descriptions :column="4" border class="mb">
          <el-descriptions-item label="预算区间">{{ money(detail.budgetMin) }} ~ {{ money(detail.budgetMax) }}</el-descriptions-item>
          <el-descriptions-item :label="`${ct.label}总数`">{{ detail.materialTotal || detail.shotTotal || '-' }} {{ unit }}</el-descriptions-item>
          <el-descriptions-item :label="`A/B/C ${unit}`">{{ detail.shotA ?? '-' }} / {{ detail.shotB ?? '-' }} / {{ detail.shotC ?? '-' }}</el-descriptions-item>
          <el-descriptions-item label="角色数">{{ detail.characterCount ?? '-' }}</el-descriptions-item>
          <el-descriptions-item label="验收粒度">{{ detail.acceptGranularity || '-' }}</el-descriptions-item>
          <el-descriptions-item label="打包规模">{{ detail.rangeSize ?? '-' }}</el-descriptions-item>
          <el-descriptions-item label="返工次数上限">{{ detail.reworkLimit ?? '-' }}</el-descriptions-item>
          <el-descriptions-item label="交付天数">{{ detail.deliveryDays ?? '-' }}</el-descriptions-item>
        </el-descriptions>

        <el-table :data="detail.shotPlans || []" border size="small" class="mb">
          <el-table-column prop="shotLevel" :label="`${ct.label}级别`" width="100" />
          <el-table-column prop="quantity" label="数量" width="90" />
          <el-table-column label="参考单价" min-width="120">
            <template #default="{ row }">{{ money(row.refPrice) }}</template>
          </el-table-column>
          <el-table-column label="小计" min-width="120">
            <template #default="{ row }">{{ money(row.amount) }}</template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip />
        </el-table>
      </div>

      <div class="page-card">
        <div class="sec-title">交付与授权要求</div>
        <el-descriptions :column="2" border>
          <el-descriptions-item label="交付清单">{{ detail.deliverList || '-' }}</el-descriptions-item>
          <el-descriptions-item label="文件格式">{{ detail.fileFormat || '-' }}</el-descriptions-item>
          <el-descriptions-item label="基调要求">{{ detail.toneRequirement || '-' }}</el-descriptions-item>
          <el-descriptions-item label="禁止元素">{{ detail.forbiddenElements || '-' }}</el-descriptions-item>
          <el-descriptions-item label="授权范围">{{ detail.authorizationScope || '-' }}</el-descriptions-item>
          <el-descriptions-item label="备案状态">{{ detail.filingStatus || '-' }}</el-descriptions-item>
          <el-descriptions-item label="需要署名">{{ yesNo(detail.signatureRequired) }}</el-descriptions-item>
          <el-descriptions-item label="保密">{{ yesNo(detail.confidential) }}</el-descriptions-item>
          <el-descriptions-item label="IP 已授权">{{ yesNo(detail.ipAuthorized) }}</el-descriptions-item>
          <el-descriptions-item label="IP 授权文件">
            <el-link v-if="detail.ipLicenseUrl" type="primary" :href="detail.ipLicenseUrl" target="_blank">查看文件</el-link>
            <span v-else>-</span>
          </el-descriptions-item>
          <el-descriptions-item label="审核备注" :span="2">{{ detail.auditRemark || '-' }}</el-descriptions-item>
        </el-descriptions>

        <template v-if="(detail.baselines || []).length">
          <div class="sec-title mt">基准文件</div>
          <el-table :data="detail.baselines" border size="small">
            <el-table-column prop="fileType" label="类型" width="110" />
            <el-table-column prop="name" label="名称" min-width="200" />
            <el-table-column label="文件" min-width="200">
              <template #default="{ row }">
                <el-link v-if="row.fileUrl" type="primary" :href="row.fileUrl" target="_blank">查看</el-link>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column prop="remark" label="备注" min-width="160" />
          </el-table>
        </template>
      </div>

      <div class="page-card action-bar" v-if="detail.status === 'PENDING_AUDIT'">
        <el-button type="success" :loading="acting" @click="onPass">审核通过（进入招募）</el-button>
        <el-button type="danger" :loading="acting" @click="onReject">驳回</el-button>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { demandDetail, auditDemand, DEMAND_STATUS_TAG, DELIVER_TYPE_LABEL } from '../api'
import { money } from '@/utils/format'
import { contentTypeInfo } from '@/features/demand/contentType'

const route = useRoute()
const router = useRouter()
const detail = ref({})

/** DEMA13：内容类型与量词（图片 张 / 视频 条 / 镜头 镜 / 文案 篇） */
const ct = computed(() => contentTypeInfo(detail.value || {}))
const unit = computed(() => detail.value?.contentUnit || ct.value.unit)
const missed = ref(false)
const acting = ref(false)

function yesNo(v) {
  if (v === 1 || v === true) return '是'
  if (v === 0 || v === false) return '否'
  return '-'
}

async function load() {
  try {
    detail.value = (await demandDetail(route.params.id)) || {}
    missed.value = false
  } catch (e) {
    if (e?.response?.status === 404) missed.value = true
  }
}

async function submitAudit(pass, remark) {
  acting.value = true
  try {
    await auditDemand(route.params.id, { pass, remark })
    ElMessage.success(pass ? '已通过，需求进入招募' : '已驳回')
    load()
  } finally {
    acting.value = false
  }
}

async function onPass() {
  try {
    await ElMessageBox.confirm(
      `确认通过需求「${detail.value.title || detail.value.demandNo || route.params.id}」？通过后立即进入招募状态。`,
      '二次确认',
      { type: 'warning', confirmButtonText: '确认通过', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  submitAudit(true)
}

async function onReject() {
  let remark
  try {
    const { value } = await ElMessageBox.prompt('请填写驳回原因（必填）', '驳回确认', {
      type: 'warning',
      confirmButtonText: '确认驳回',
      cancelButtonText: '取消',
      inputPlaceholder: '驳回原因',
      inputValidator: (v) => (v && v.trim() ? true : '驳回原因不能为空')
    })
    remark = value.trim()
  } catch {
    return
  }
  submitAudit(false, remark)
}

function back() {
  router.push('/audit/demand')
}

onMounted(load)
</script>

<style scoped lang="scss">
.page-card {
  margin-bottom: 14px;
}

.sec-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
}

.mb {
  margin-bottom: 12px;
}

.mt {
  margin-top: 16px;
}

.action-bar {
  position: sticky;
  bottom: 0;
  display: flex;
  gap: 4px;
}
</style>

<template>
  <div class="page" v-loading="loading">
    <div class="page-header">
      <div>
        <div class="title">
          {{ detail.title }}
          <el-tag size="small" :type="demandStatusType(detail.status)" style="margin-left: 8px">
            {{ detail.statusDesc }}
          </el-tag>
        </div>
        <div class="sub">
          <span class="mono">{{ detail.demandNo }}</span> · 发布于 {{ datetime(detail.publishTime) }}
        </div>
      </div>
      <div>
        <el-button @click="$router.back()">返回</el-button>
        <el-button
          v-if="detail.pendingApplyCount > 0"
          type="primary"
          @click="$router.push({ path: '/apply', query: { demandId: detail.id } })"
        >
          查看 {{ detail.pendingApplyCount }} 个待审申请
        </el-button>
      </div>
    </div>

    <el-row :gutter="14">
      <el-col :span="16">
        <div class="page-card mb14">
          <div class="card-title">项目信息</div>
          <el-descriptions :column="3" border size="small">
            <el-descriptions-item label="环节">{{ detail.deliverTypeDesc }}</el-descriptions-item>
            <el-descriptions-item label="题材">{{ detail.themeGroup }} / {{ detail.theme || '—' }}</el-descriptions-item>
            <el-descriptions-item label="画风">{{ detail.style || '—' }}</el-descriptions-item>
            <el-descriptions-item label="画幅">{{ detail.aspectRatio || '—' }}</el-descriptions-item>
            <el-descriptions-item label="分辨率">{{ detail.resolution || '—' }}</el-descriptions-item>
            <el-descriptions-item label="目标平台">{{ detail.targetPlatform || '—' }}</el-descriptions-item>
            <el-descriptions-item label="集数">{{ detail.episodeCount || '—' }}</el-descriptions-item>
            <el-descriptions-item label="单集时长">{{ detail.episodeDuration || '—' }} 秒</el-descriptions-item>
            <el-descriptions-item label="角色数">{{ detail.characterCount || '—' }}</el-descriptions-item>
            <el-descriptions-item label="预算">
              {{ money(detail.budgetMin) }} - {{ money(detail.budgetMax) }}
            </el-descriptions-item>
            <el-descriptions-item label="期望交期">{{ detail.deliveryDays }} 天</el-descriptions-item>
            <el-descriptions-item label="参考剧集">{{ detail.referenceDrama || '—' }}</el-descriptions-item>
            <el-descriptions-item label="项目背景" :span="3">
              {{ detail.background || '—' }}
            </el-descriptions-item>
          </el-descriptions>
        </div>

        <div class="page-card mb14">
          <div class="card-title">镜头配比</div>
          <el-table :data="detail.shotPlans || []" size="small">
            <el-table-column prop="shotLevel" label="等级" width="80">
              <template #default="{ row }">
                <el-tag size="small" effect="dark" :type="row.shotLevel === 'A' ? 'danger' : row.shotLevel === 'B' ? 'primary' : 'info'">
                  {{ row.shotLevel }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="quantity" label="数量" width="90" />
            <el-table-column prop="refPrice" label="参考单价" width="110">
              <template #default="{ row }">{{ money(row.refPrice) }}</template>
            </el-table-column>
            <el-table-column prop="amount" label="小计" width="120">
              <template #default="{ row }">{{ money(row.amount) }}</template>
            </el-table-column>
            <el-table-column prop="remark" label="说明" />
          </el-table>
          <div class="sum-line">
            合计 <b>{{ detail.shotTotal }}</b> 镜（A{{ detail.shotA }} / B{{ detail.shotB }} / C{{ detail.shotC }}）
          </div>
        </div>

        <div class="page-card mb14">
          <div class="card-title">一致性基准</div>
          <div class="baseline-grid">
            <div v-for="(b, i) in detail.baselines || []" :key="i" class="baseline-card">
              <div class="thumb">
                <img v-if="b.fileUrl" :src="b.fileUrl" alt="" @error="onImgError" />
                <div v-else class="no-img">无预览</div>
              </div>
              <div class="info">
                <div class="type">{{ typeText(b.fileType) }}</div>
                <div class="name">{{ b.name || '未命名' }}</div>
              </div>
            </div>
            <el-empty v-if="!detail.baselines?.length" description="没有基准，验收时无法判定画风责任" :image-size="60" />
          </div>
        </div>

        <div class="page-card">
          <div class="card-title">交付与商务</div>
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="验收粒度">
              {{ detail.acceptGranularityDesc }}
              <span v-if="detail.acceptGranularity === 'RANGE'">（每 {{ detail.rangeSize }} 镜一段）</span>
            </el-descriptions-item>
            <el-descriptions-item label="免费返工">{{ detail.reworkLimit }} 次</el-descriptions-item>
            <el-descriptions-item label="交付清单" :span="2">{{ detail.deliverList || '—' }}</el-descriptions-item>
            <el-descriptions-item label="交付格式">{{ detail.fileFormat || '—' }}</el-descriptions-item>
            <el-descriptions-item label="授权范围">{{ detail.authorizationScope || '—' }}</el-descriptions-item>
            <el-descriptions-item label="色调要求" :span="2">{{ detail.toneRequirement || '—' }}</el-descriptions-item>
            <el-descriptions-item label="禁用元素" :span="2">{{ detail.forbiddenElements || '—' }}</el-descriptions-item>
            <el-descriptions-item label="IP 授权">
              <el-tag size="small" :type="detail.ipAuthorized === 1 ? 'success' : 'info'">
                {{ detail.ipAuthorized === 1 ? '已授权' : '原创 / 未填' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="备案状态">{{ detail.filingStatus || '—' }}</el-descriptions-item>
          </el-descriptions>
        </div>
      </el-col>

      <el-col :span="8">
        <div class="page-card mb14">
          <div class="card-title">申请情况</div>
          <div class="apply-stat">
            <div class="row">
              <span>待审核</span>
              <b class="warn">{{ detail.pendingApplyCount || 0 }}</b>
            </div>
            <div class="row">
              <span>已通过 / 已中选</span>
              <b class="ok">{{ detail.passedApplyCount || 0 }}</b>
            </div>
            <div class="row">
              <span>申请总数</span>
              <b>{{ detail.applyCount || 0 }}</b>
            </div>
            <div class="row">
              <span>浏览量</span>
              <b>{{ detail.viewCount || 0 }}</b>
            </div>
          </div>
          <el-button
            v-if="detail.pendingApplyCount > 0"
            type="primary"
            style="width: 100%; margin-top: 12px"
            @click="$router.push({ path: '/apply', query: { demandId: detail.id } })"
          >
            去审资格
          </el-button>
        </div>

        <div class="page-card">
          <div class="card-title">操作提示</div>
          <ul class="tips">
            <li>给单后资金进入托管，创作者 48 小时内确认才正式成立</li>
            <li>验收粒度与返工次数在给单时固化，之后不可修改</li>
            <li>图片按区间结算，区间内全过才解冻该段资金</li>
          </ul>
          <el-button
            v-if="['DRAFT', 'RECRUITING', 'REJECTED'].includes(detail.status)"
            style="width: 100%; margin-top: 10px"
            v-perm="'demand.publish'"
            @click="$router.push(`/demand/create?id=${detail.id}`)"
          >
            编辑需求
          </el-button>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getDemandDetail } from '@/features/demand/api'
import { money, datetime, demandStatusType } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const detail = ref({})

function typeText(t) {
  return { CHARACTER: '角色设定', STYLE: '画风参考', MATERIAL: '素材包' }[t] || t
}

function onImgError(e) {
  e.target.style.display = 'none'
}

onMounted(async () => {
  loading.value = true
  try {
    detail.value = await getDemandDetail(route.params.id)
  } catch (e) {
    ElMessage.error('需求不存在或已被删除')
    router.replace('/demand/list')
  } finally {
    loading.value = false
  }
})
</script>

<style scoped lang="scss">
.mb14 {
  margin-bottom: 14px;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
}

.sum-line {
  margin-top: 10px;
  font-size: 12.5px;
  color: #6b7280;
}

.baseline-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
}

.baseline-card {
  border: 1px solid #eef0f5;
  border-radius: 8px;
  overflow: hidden;

  .thumb {
    height: 100px;
    background: #f7f8fc;
    display: grid;
    place-items: center;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .no-img {
      font-size: 11px;
      color: #b6bccb;
    }
  }

  .info {
    padding: 7px 9px;

    .type {
      font-size: 11px;
      color: #5b4be8;
    }

    .name {
      font-size: 12px;
      margin-top: 2px;
    }
  }
}

.apply-stat {
  .row {
    display: flex;
    justify-content: space-between;
    padding: 7px 0;
    font-size: 13px;
    border-bottom: 1px dashed #f4f5f9;

    &:last-child {
      border-bottom: none;
    }

    b {
      font-family: Consolas, monospace;
    }

    .warn {
      color: #e6a23c;
    }

    .ok {
      color: #22a06b;
    }
  }
}

.tips {
  margin: 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.9;
  color: #8d94a6;
}
</style>

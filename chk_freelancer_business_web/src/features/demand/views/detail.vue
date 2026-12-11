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
          <el-tag size="small" effect="plain" :type="detail.outsourceMode === 'EPISODE' ? 'warning' : 'info'">
            {{ detail.outsourceModeDesc || '按素材' }}
          </el-tag>
          <span class="mono" style="margin-left: 8px">{{ detail.demandNo }}</span> · 发布于 {{ datetime(detail.publishTime) }}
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
            <el-descriptions-item label="内容类型">
              <el-tag size="small" effect="plain" type="success">{{ ct.label }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="外包模式">
              <el-tag size="small" effect="plain" :type="detail.outsourceMode === 'EPISODE' ? 'warning' : 'info'">
                {{ detail.outsourceModeDesc || '按素材' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item v-if="detail.outsourceMode === 'MATERIAL'" label="素材">
              {{ detail.materialTotal || detail.shotTotal }} {{ unit }}（{{ ct.label }}）
            </el-descriptions-item>
            <el-descriptions-item label="题材">{{ detail.themeGroup }} / {{ detail.theme || '—' }}</el-descriptions-item>
            <el-descriptions-item label="画风">{{ detail.style || '—' }}</el-descriptions-item>
            <el-descriptions-item label="画幅">{{ detail.aspectRatio || '—' }}</el-descriptions-item>
            <el-descriptions-item label="分辨率">{{ detail.resolution || '—' }}</el-descriptions-item>
            <el-descriptions-item label="目标平台">{{ detail.targetPlatform || '—' }}</el-descriptions-item>
            <el-descriptions-item v-if="detail.outsourceMode === 'EPISODE'" label="集数">{{ detail.episodeCount || '—' }}</el-descriptions-item>
            <el-descriptions-item v-if="detail.outsourceMode === 'EPISODE'" label="单集时长">{{ detail.episodeDuration || '—' }} 秒</el-descriptions-item>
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
          <div class="card-title">{{ detail.outsourceMode === 'EPISODE' ? '交付单元（按集）' : `${ct.label}配比` }}</div>
          <el-alert
            v-if="detail.outsourceMode === 'EPISODE'"
            type="info"
            :closable="false"
            show-icon
            class="mb12"
          >
            <template #title>
              按集成片：共 {{ detail.episodeCount || '—' }} 集 × {{ detail.episodeDuration || '—' }} 秒，
              验收粒度固定「按集」，一集一结算；该模式不填素材配比。
            </template>
          </el-alert>
          <el-table v-else :data="detail.shotPlans || []" size="small">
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
            <template v-if="detail.outsourceMode === 'EPISODE'">
              合计 <b>{{ detail.episodeCount || 0 }}</b> 个交付单元（按集验收）
            </template>
            <template v-else>
              合计 <b>{{ detail.materialTotal || detail.shotTotal }}</b> {{ unit }}
              （A{{ detail.shotA }} / B{{ detail.shotB }} / C{{ detail.shotC }}）
            </template>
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

        <div class="page-card mb14">
          <div class="card-title">
            匹配创作者（TopN）
            <span class="title-tip">按题材 / 画风 / 标签 / 历史品类 / 信誉 / 活跃度综合排序</span>
          </div>

          <div class="match-actions">
            <el-input
              v-model="inviteNote"
              size="small"
              maxlength="300"
              show-word-limit
              placeholder="邀约附言（可选），例如：这个题材你之前做过，想请你接"
              style="max-width: 460px"
            />
            <el-button
              type="primary"
              size="small"
              :loading="inviting"
              :disabled="!selected.length || !canInvite"
              @click="submitInvite"
            >
              定向邀约{{ selected.length ? `（${selected.length}）` : '' }}
            </el-button>
          </div>

          <el-table
            v-if="matchList.length"
            :data="matchList"
            size="small"
            row-key="creatorId"
            @selection-change="onSelectionChange"
          >
            <el-table-column type="selection" width="42" :selectable="rowSelectable" />
            <el-table-column label="匹配度" width="110">
              <template #default="{ row }">
                <div class="score-cell">
                  <b :class="scoreClass(row.matchScore)">{{ row.matchScore }}</b>
                  <div class="score-bar">
                    <i :style="{ width: (row.matchScore || 0) + '%' }"></i>
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="创作者" min-width="170">
              <template #default="{ row }">
                <div class="creator-cell">
                  <el-avatar :size="28">{{ (row.nickname || '?').slice(0, 1) }}</el-avatar>
                  <div class="cc-main">
                    <div class="cc-name">
                      {{ row.nickname }}
                      <el-tag size="small" effect="plain">{{ row.levelDesc }}</el-tag>
                    </div>
                    <div class="cc-tags">{{ row.styleTags || '未填写擅长标签' }}</div>
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="推荐理由" min-width="200">
              <template #default="{ row }">
                <span v-for="(r, i) in row.matchReasons || []" :key="i" class="reason-chip">{{ r }}</span>
              </template>
            </el-table-column>
            <el-table-column label="信誉 / 完成" width="110">
              <template #default="{ row }">
                <div class="mono-small">{{ row.creditScore }} 分</div>
                <div class="mono-small muted">{{ row.finishedOrders || 0 }} 单</div>
              </template>
            </el-table-column>
            <el-table-column label="产能" min-width="150">
              <template #default="{ row }">
                <span :class="row.capacityCovered ? 'ok-text' : 'warn-text'">{{ row.capacityTip }}</span>
              </template>
            </el-table-column>
            <el-table-column label="邀约状态" width="110">
              <template #default="{ row }">
                <el-tag v-if="row.inviteStatus" size="small" :type="inviteTagType(row.inviteStatus)">
                  {{ row.inviteStatusDesc }}
                </el-tag>
                <span v-else class="muted">未邀约</span>
              </template>
            </el-table-column>
          </el-table>

          <el-empty
            v-else-if="!matchLoading"
            description="暂无匹配创作者（匹配参数未配置或尚无创作者入驻）"
            :image-size="60"
          />
        </div>

        <div class="page-card">
          <div class="card-title">交付与商务</div>
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="验收粒度">
              {{ detail.acceptGranularityDesc }}
              <span v-if="detail.acceptGranularity === 'RANGE'">（每 {{ detail.rangeSize }} {{ unit }}一段）</span>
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

        <div class="page-card mb14">
          <div class="card-title">邀约进度</div>
          <div v-if="invites.length" class="invite-list">
            <div v-for="it in invites" :key="it.id" class="invite-row">
              <div class="ir-head">
                <span class="ir-name">{{ it.nickname }}</span>
                <el-tag size="small" :type="inviteTagType(it.status)">{{ it.statusDesc }}</el-tag>
              </div>
              <div class="ir-meta">
                <span>匹配度 {{ it.matchScore }}</span>
                <span>{{ datetime(it.createTime) }} 发出</span>
              </div>
              <div v-if="it.respondNote" class="ir-note">回复：{{ it.respondNote }}</div>
            </div>
            <div class="ir-sum">
              待响应 {{ inviteStat.pending }} · 已接受 {{ inviteStat.accepted }} · 已拒绝 {{ inviteStat.rejected }} ·
              已过期 {{ inviteStat.expired }}
            </div>
          </div>
          <el-empty v-else description="还没有发出定向邀约" :image-size="56" />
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
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getDemandDetail, getMatchCreators, inviteCreators, getDemandInvites } from '@/features/demand/api'
import { money, datetime, demandStatusType } from '@/utils/format'
import { contentTypeInfo, contentUnit } from '@/features/demand/contentType'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const detail = ref({})

/** 素材单位后缀（DEMA1）：镜头 / 张 / 条，未配置按镜头兜底 —— DEMA13 起量词统一走内容类型 */
function unitSuffix(code) {
  return { SHOT: '镜', IMAGE: '张', VIDEO: '条' }[code] || '镜'
}

/** DEMA13：内容类型（图片/视频/镜头/文案）与量词（张/条/镜/篇） */
const ct = computed(() => contentTypeInfo(detail.value || {}))
const unit = computed(() => detail.value?.contentUnit || contentUnit(detail.value || {}))

/* ==================== OPT1：匹配创作者 + 定向邀约 ==================== */
const matchList = ref([])
const matchLoading = ref(false)
const invites = ref([])
const selected = ref([])
const inviteNote = ref('')
const inviting = ref(false)

/** 只有招募中的需求可以邀约（与后端校验同口径） */
const canInvite = computed(() => detail.value.status === 'RECRUITING')

const inviteStat = computed(() => {
  const stat = { pending: 0, accepted: 0, rejected: 0, expired: 0 }
  invites.value.forEach((it) => {
    if (it.status === 'PENDING') stat.pending++
    else if (it.status === 'ACCEPTED') stat.accepted++
    else if (it.status === 'REJECTED') stat.rejected++
    else if (it.status === 'EXPIRED') stat.expired++
  })
  return stat
})

function scoreClass(score) {
  if (score >= 80) return 'hi'
  if (score >= 60) return 'mid'
  return 'low'
}

function inviteTagType(status) {
  return {
    PENDING: 'warning',
    ACCEPTED: 'success',
    REJECTED: 'info',
    EXPIRED: 'info'
  }[status] || 'info'
}

/** 已存在有效邀约（待响应 / 已接受）的创作者不能再勾选 */
function rowSelectable(row) {
  return row.inviteable !== false
}

function onSelectionChange(rows) {
  selected.value = rows
}

async function loadMatch() {
  matchLoading.value = true
  try {
    const data = await getMatchCreators({ demandId: detail.value.id })
    matchList.value = data || []
  } catch (e) {
    matchList.value = []
  } finally {
    matchLoading.value = false
  }
}

async function loadInvites() {
  try {
    invites.value = (await getDemandInvites({ demandId: detail.value.id })) || []
  } catch (e) {
    invites.value = []
  }
}

async function submitInvite() {
  if (!selected.value.length) return
  inviting.value = true
  try {
    const result = await inviteCreators({
      demandId: detail.value.id,
      creatorIds: selected.value.map((r) => r.creatorId),
      note: inviteNote.value || undefined
    })
    ElMessage.success(
      `已发出 ${result?.invited || 0} 条邀约${result?.skipped ? `，跳过 ${result.skipped} 条（已邀约过）` : ''}`
    )
    inviteNote.value = ''
    selected.value = []
    // 邀约后状态变化：重新拉「匹配创作者」与「邀约进度」
    await Promise.all([loadMatch(), loadInvites()])
  } catch (e) {
    // 拦截器已提示
  } finally {
    inviting.value = false
  }
}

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
    // 匹配推荐与邀约进度是旁路数据：失败只提示，不影响详情主体
    loadMatch()
    loadInvites()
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

/* ---------------- OPT1：匹配创作者 / 定向邀约 ---------------- */
.title-tip {
  margin-left: 8px;
  font-size: 11.5px;
  font-weight: 400;
  color: #9aa0b0;
}

.match-actions {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 10px;
}

.score-cell {
  b {
    font-family: Consolas, monospace;
    font-size: 15px;

    &.hi {
      color: #22a06b;
    }

    &.mid {
      color: #e6a23c;
    }

    &.low {
      color: #9aa0b0;
    }
  }

  .score-bar {
    margin-top: 3px;
    height: 4px;
    border-radius: 3px;
    background: #f1f2f7;
    overflow: hidden;

    i {
      display: block;
      height: 100%;
      border-radius: 3px;
      background: linear-gradient(90deg, #7b6bff, #5b4be8);
    }
  }
}

.creator-cell {
  display: flex;
  gap: 8px;
  align-items: center;

  .cc-main {
    min-width: 0;
  }

  .cc-name {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
  }

  .cc-tags {
    margin-top: 2px;
    font-size: 11px;
    color: #8d94a6;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.reason-chip {
  display: inline-block;
  margin: 1px 4px 1px 0;
  padding: 1px 7px;
  font-size: 11px;
  border-radius: 10px;
  color: #5b4be8;
  background: #f0edff;
}

.mono-small {
  font-family: Consolas, monospace;
  font-size: 12px;

  &.muted {
    color: #9aa0b0;
  }
}

.ok-text {
  font-size: 12px;
  color: #22a06b;
}

.warn-text {
  font-size: 12px;
  color: #e6a23c;
}

.muted {
  color: #9aa0b0;
  font-size: 12px;
}

.invite-list {
  .invite-row {
    padding: 8px 0;
    border-bottom: 1px dashed #f4f5f9;

    &:last-of-type {
      border-bottom: none;
    }
  }

  .ir-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }

  .ir-name {
    font-size: 13px;
    font-weight: 500;
  }

  .ir-meta {
    display: flex;
    gap: 10px;
    margin-top: 3px;
    font-size: 11px;
    color: #9aa0b0;
  }

  .ir-note {
    margin-top: 4px;
    font-size: 12px;
    color: #6b7280;
  }

  .ir-sum {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid #f4f5f9;
    font-size: 11.5px;
    color: #8d94a6;
  }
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

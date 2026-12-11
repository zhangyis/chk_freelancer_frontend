<template>
  <div class="page" v-loading="loading">
    <div class="page-header">
      <div>
        <div class="title">
          {{ detail.title }}
          <el-tag size="small" :type="orderStatusType(detail.status)" style="margin-left: 8px">
            {{ detail.statusDesc }}
          </el-tag>
        </div>
        <div class="sub">
          <span class="mono">{{ detail.orderNo }}</span>
          · 接单人 {{ detail.creatorName }} · 交期 {{ date(detail.deadline) }}
          <el-tag
            size="small"
            effect="plain"
            :type="isEpisode ? 'warning' : 'info'"
            style="margin-left: 8px"
          >
            {{ isEpisode ? '按集成片 · 按集验收' : `按素材 · 按${ct.label}验收` }}
          </el-tag>
          <span class="text-muted" style="margin-left: 8px">{{ detail.quantityLabel }}</span>
        </div>
      </div>
      <div class="head-actions">
        <el-button @click="$router.back()">返回</el-button>
        <el-button
          v-if="['WAIT_ACCEPT', 'REWORKING'].includes(detail.status)"
          type="primary"
          v-perm="'order.accept'"
          @click="$router.push(`/accept/${detail.id}`)"
        >
          {{ isEpisode ? '按集验收' : ctAcceptLabel }}
        </el-button>
      </div>
    </div>

    <el-alert
      v-if="detail.hoursToAutoAccept !== null && detail.hoursToAutoAccept !== undefined && detail.status === 'WAIT_ACCEPT'"
      :type="detail.hoursToAutoAccept < 48 ? 'warning' : 'info'"
      show-icon
      :closable="false"
      class="mb14"
    >
      <template #title>
        距自动验收还剩 <b>{{ countdown(detail.hoursToAutoAccept) }}</b>，逾期未处理将自动通过并解冻资金。
        <el-link
          v-if="detail.canExtendAutoAccept"
          type="primary"
          :underline="false"
          style="margin-left: 8px"
          @click="extend"
        >
          申请延期 3 天
        </el-link>
      </template>
    </el-alert>

    <el-row :gutter="14">
      <el-col :span="16">
        <div class="page-card mb14">
          <div class="card-title">交付单元</div>
          <el-table :data="detail.units || []" size="small">
            <el-table-column prop="name" label="单元" min-width="150" />
            <!-- 按集成片：单元即集，不显示数量；按素材按内容类型显示通过数 -->
            <el-table-column :label="isEpisode ? '集进度' : ct.label" width="110">
              <template #default="{ row }">
                <span v-if="isEpisode" class="mono">
                  {{ row.status === 'PASSED' || row.status === 'SETTLED' ? '已通过' : '待验收' }}
                </span>
                <span v-else class="mono">{{ row.shotPassed }}/{{ row.shotCount }}</span>
              </template>
            </el-table-column>
            <el-table-column label="金额" width="110" align="right">
              <template #default="{ row }">{{ money(row.amount) }}</template>
            </el-table-column>
            <el-table-column label="返工" width="90" align="center">
              <template #default="{ row }">
                <span :class="row.reworkLeft === 0 ? 'text-danger' : ''">
                  {{ row.reworkUsed }}/{{ detail.reworkLimit }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" :type="unitStatusType(row.status)">{{ row.statusDesc }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="90" align="right">
              <template #default="{ row }">
                <el-button
                  v-if="row.canAccept"
                  link
                  type="primary"
                  @click="$router.push(`/accept/${detail.id}?unitId=${row.id}`)"
                >
                  验收
                </el-button>
                <el-button v-else-if="row.canSettle" link type="success" disabled>可结算</el-button>
                <span v-else class="text-muted tiny">—</span>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <div class="page-card mb14">
          <div class="card-title">{{ isEpisode ? '集进度' : progTitle }}</div>
          <el-progress :percentage="detail.progressPercent || 0" :stroke-width="14" text-inside />
          <div class="progress-meta" v-if="isEpisode">
            <span class="ok">已通过 {{ detail.episodePassed || 0 }} 集</span>
            <span class="danger">需修改 {{ detail.episodeRework || 0 }} 集</span>
            <span>已结算 {{ detail.episodeSettled || 0 }} 集</span>
            <span>共 {{ detail.episodeCount || 0 }} 集</span>
          </div>
          <div class="progress-meta" v-else>
            <span>已交付 {{ detail.shotDelivered }} {{ unit }}</span>
            <span class="ok">通过 {{ detail.shotPassed }}</span>
            <span class="danger">需修改 {{ detail.shotRework }}</span>
            <span>共 {{ detail.shotTotal }} {{ unit }}</span>
          </div>
        </div>

        <div class="page-card mb14">
          <div class="card-title">改价记录</div>
          <el-table :data="detail.priceChanges || []" size="small">
            <el-table-column prop="changeNo" label="单号" width="160" />
            <el-table-column label="变更" width="200">
              <template #default="{ row }">
                {{ money(row.fromAmount) }} → <b>{{ money(row.toAmount) }}</b>
              </template>
            </el-table-column>
            <el-table-column prop="reason" label="原因" show-overflow-tooltip />
            <el-table-column prop="initiatorTypeDesc" label="发起方" width="100" />
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" :type="row.status === 'CONFIRMED' ? 'success' : 'info'">
                  {{ row.statusDesc }}
                </el-tag>
              </template>
            </el-table-column>
            <template #empty>暂无改价</template>
          </el-table>
        </div>

        <div class="page-card">
          <div class="card-title">订单快照（下单时固化，之后不随需求变更）</div>
          <el-descriptions :column="3" border size="small" v-if="detail.snapshot">
            <el-descriptions-item label="画风">{{ detail.snapshot.style || '—' }}</el-descriptions-item>
            <el-descriptions-item label="画幅">{{ detail.snapshot.aspectRatio || '—' }}</el-descriptions-item>
            <el-descriptions-item label="分辨率">{{ detail.snapshot.resolution || '—' }}</el-descriptions-item>
            <el-descriptions-item v-if="detail.outsourceMode === 'EPISODE'" label="集数">{{ detail.snapshot.episodeCount || '—' }}</el-descriptions-item>
            <el-descriptions-item v-if="detail.outsourceMode === 'EPISODE'" label="单集时长">{{ detail.snapshot.episodeDuration || '—' }} 秒</el-descriptions-item>
            <el-descriptions-item label="验收粒度">
              {{ detail.acceptGranularityDesc }}（返工上限 {{ detail.reworkLimit }} 次）
            </el-descriptions-item>
            <el-descriptions-item label="外包模式">
              {{ detail.outsourceModeDesc || '按素材' }}
            </el-descriptions-item>
            <el-descriptions-item label="量口径">
              {{ detail.quantityLabel || ((detail.materialTotal || 0) + ' ' + unit) }}
            </el-descriptions-item>
            <el-descriptions-item label="色调要求" :span="3">{{ detail.snapshot.toneRequirement || '—' }}</el-descriptions-item>
            <el-descriptions-item label="交付清单" :span="3">{{ detail.snapshot.deliverList || '—' }}</el-descriptions-item>
            <el-descriptions-item label="分批计划" :span="3">{{ detail.snapshot.batchPlan || '—' }}</el-descriptions-item>
          </el-descriptions>
        </div>
      </el-col>

      <el-col :span="8">
        <div class="page-card mb14">
          <div class="card-title">金额</div>
          <div class="money-row">
            <span>订单总额</span><b>{{ money(detail.totalAmount) }}</b>
          </div>
          <div class="money-row">
            <span>托管中</span><b>{{ money(detail.escrowAmount) }}</b>
          </div>
          <div class="money-row">
            <span>已结算</span><b class="ok">{{ money(detail.settledAmount) }}</b>
          </div>
          <div class="money-row">
            <span>已退款</span><b>{{ money(detail.refundedAmount) }}</b>
          </div>
          <div class="money-row">
            <span>平台服务费</span>
            <b>{{ money(detail.serviceFee) }}<span class="free">免佣期</span></b>
          </div>
        </div>

        <div class="page-card mb14">
          <div class="card-title">接单人</div>
          <div class="creator">
            <el-avatar :size="36" class="avatar">{{ (detail.creatorName || '?').slice(0, 1) }}</el-avatar>
            <div class="info">
              <div class="name">{{ detail.creatorName }}</div>
              <div class="meta">
                一次通过 {{ detail.creatorFirstPassRate || 0 }}% · 返工率 {{ detail.creatorReworkRate || 0 }}%
              </div>
            </div>
          </div>
          <el-button style="width: 100%; margin-top: 10px" v-perm="'im.use'" @click="openChat">发消息</el-button>
        </div>

        <div class="page-card mb14">
          <div class="card-title">履约时间轴</div>
          <el-timeline>
            <el-timeline-item
              v-for="(t, i) in detail.timeline || []"
              :key="i"
              :timestamp="tlTimestamp(t)"
              :type="tlType(t)"
              :hollow="tlState(t) === 'pending' || tlState(t) === 'skipped'"
              :class="['tl-item', 'tl-' + tlState(t)]"
              size="normal"
            >
              <div class="tl-title">{{ t.title }}</div>
              <div class="tl-desc">{{ t.desc }}</div>
              <div v-if="t.reason && !(t.desc || '').includes(t.reason)" class="tl-reason">
                原因：{{ t.reason }}
              </div>
            </el-timeline-item>
          </el-timeline>
        </div>

        <div class="page-card">
          <div class="card-title">订单操作</div>
          <el-button
            v-if="detail.status === 'WAIT_CREATOR_CONFIRM'"
            style="width: 100%"
            v-perm="'order.terminate'"
            @click="cancelOrder"
          >
            取消订单（全额退回）
          </el-button>
          <el-button
            v-if="!['FINISHED', 'ARCHIVED', 'SETTLED', 'CANCELED', 'TERMINATED', 'REFUNDED'].includes(detail.status)"
            style="width: 100%; margin: 8px 0 0"
            v-perm="'order.terminate'"
            @click="finishEarly"
          >
            提前结束
          </el-button>
          <el-button
            v-if="!['FINISHED', 'ARCHIVED', 'SETTLED', 'CANCELED', 'TERMINATED', 'REFUNDED'].includes(detail.status)"
            style="width: 100%; margin: 8px 0 0"
            type="danger"
            plain
            v-perm="'order.terminate'"
            @click="terminate"
          >
            终止并退回需求池
          </el-button>
        </div>
      </el-col>
    </el-row>

    <!-- OPT10：电子服务协议 + 验收单（查看/签署/下载/证据包） -->
    <!-- DEMA7：detail 异步加载，订单 id 到位前不挂载面板，避免请求 /contract/order/undefined -->
    <contract-panel v-if="detail.id" :order-id="detail.id" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ContractPanel from '@/features/contract/components/ContractPanel.vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getOrderDetail, cancelOrder as apiCancel, finishOrder, terminateOrder } from '@/features/order/api'
import { extendAutoAccept } from '@/features/accept/api'
import { openSession } from '@/features/im/api'
import { money, date, datetime, countdown, orderStatusType, unitStatusType } from '@/utils/format'
import { contentTypeInfo, contentUnit, progressTitle } from '@/features/demand/contentType'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const detail = ref({})

/** DEMA2：按集成片 → 详情按「集」展示进度与验收口径（历史订单无该字段，按素材兜底） */
const isEpisode = computed(() => detail.value.outsourceMode === 'EPISODE')

/** DEMA13：内容类型决定页面量词与标题（图片 张 / 视频 条 / 镜头 镜 / 文案 篇） */
const ct = computed(() => contentTypeInfo(detail.value || {}))
const unit = computed(() => detail.value?.contentUnit || contentUnit(detail.value || {}))
const progTitle = computed(() => detail.value?.progressTitle || progressTitle(detail.value || {}))
const ctAcceptLabel = computed(() => `按${ct.value.label}验收`)

/* 时间轴节点状态：done 绿 / current 蓝 / pending 灰 / error·canceled 红 / skipped 灰线 */
function tlState(t) {
  if (t.state) return t.state
  // 兼容老接口：只有 status(DONE/WAIT)
  return t.status === 'DONE' ? 'done' : 'pending'
}

function tlType(t) {
  const s = tlState(t)
  if (s === 'done') return 'success'
  if (s === 'current') return 'primary'
  if (s === 'error' || s === 'canceled') return 'danger'
  return 'info'
}

function tlTimestamp(t) {
  if (tlState(t) === 'skipped') return '未执行'
  return datetime(t.time)
}

async function load() {
  loading.value = true
  try {
    detail.value = await getOrderDetail(route.params.id)
  } finally {
    loading.value = false
  }
}

async function extend() {
  await extendAutoAccept({ orderId: detail.value.id, days: 3, reason: '需要更多时间验收' })
  ElMessage.success('已延期 3 天')
  load()
}

async function cancelOrder() {
  await ElMessageBox.confirm('取消后托管款全额退回，创作者需重新接单，确定？', '取消订单', { type: 'warning' })
  await apiCancel(detail.value.id)
  ElMessage.success('已取消')
  load()
}

async function finishEarly() {
  const { value } = await ElMessageBox.prompt('提前结束会按已交付单元结算，剩余托管款退回。请填写原因：', '提前结束', {
    inputPlaceholder: '例如：前 60 个素材质量达标，项目提前收尾',
    inputValidator: (v) => (v && v.trim() ? true : '请填写原因')
  })
  const res = await finishOrder({ orderId: detail.value.id, reason: value, settleDone: true })
  ElMessage.success(`已结束，结算 ${money(res.settleAmount)}，退回 ${money(res.refundAmount)}`)
  load()
}

async function terminate() {
  const { value } = await ElMessageBox.prompt('终止后需求会退回需求池，可继续筛选其他创作者。请填写原因：', '终止订单', {
    inputPlaceholder: '例如：接单人交期无法保证',
    inputValidator: (v) => (v && v.trim() ? true : '请填写原因')
  })
  await terminateOrder({ orderId: detail.value.id, reason: value })
  ElMessage.success('已终止，需求已回到招募中')
  load()
}

async function openChat() {
  const res = await openSession({ orderId: detail.value.id })
  router.push({ path: '/im', query: { sessionId: res.session.id } })
}

onMounted(load)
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

.head-actions {
  display: flex;
  gap: 10px;
}

.progress-meta {
  display: flex;
  gap: 18px;
  font-size: 11.5px;
  color: #8d94a6;
  margin-top: 8px;

  .ok {
    color: #22a06b;
  }

  .danger {
    color: #f56c6c;
  }
}

.money-row {
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
  font-size: 13px;
  border-bottom: 1px dashed #f4f5f9;

  &:last-child {
    border-bottom: none;
  }

  span {
    color: #8d94a6;
  }

  .ok {
    color: #22a06b;
  }

  .free {
    font-size: 10px;
    color: #22a06b;
    background: #eaf7f0;
    border-radius: 3px;
    padding: 1px 4px;
    margin-left: 6px;
  }
}

.creator {
  display: flex;
  gap: 10px;
  align-items: center;

  .avatar {
    background: linear-gradient(135deg, #7a6bff, #5b4be8);
  }

  .name {
    font-size: 13.5px;
    font-weight: 600;
  }

  .meta {
    font-size: 11px;
    color: #a0a6b8;
    margin-top: 2px;
  }
}

.tl-title {
  font-size: 12.5px;
  font-weight: 500;
}

.tl-desc {
  font-size: 11.5px;
  color: #8d94a6;
  margin-top: 2px;
  line-height: 1.6;
}

/* 时间轴按节点状态上色 */
.tl-item {
  :deep(.el-timeline-item__timestamp) {
    font-size: 11px;
    color: #a0a6b8;
  }

  &.tl-current {
    .tl-title {
      color: #5b4be8;
      font-weight: 600;
    }

    :deep(.el-timeline-item__timestamp) {
      color: #5b4be8;
    }
  }

  &.tl-done .tl-title {
    color: #22a06b;
  }

  &.tl-skipped {
    opacity: 0.6;

    .tl-title {
      color: #a0a6b8;
      text-decoration: line-through;
    }

    /* 不会执行的节点用灰虚线连接 */
    :deep(.el-timeline-item__tail) {
      border-left: 1px dashed #dcdfe6;
    }
  }

  &.tl-error .tl-title,
  &.tl-canceled .tl-title {
    color: #f56c6c;
    font-weight: 600;
  }

  &.tl-error :deep(.el-timeline-item__tail),
  &.tl-canceled :deep(.el-timeline-item__tail) {
    border-left-color: #fbc4c4;
  }
}

.tl-reason {
  margin-top: 4px;
  font-size: 11.5px;
  line-height: 1.6;
  color: #f56c6c;
  background: #fef0f0;
  border-radius: 4px;
  padding: 4px 8px;
}

.tiny {
  font-size: 11px;
}
</style>

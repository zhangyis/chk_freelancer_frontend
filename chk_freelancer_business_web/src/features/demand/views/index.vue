<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title-row">
          <span class="title">我的需求</span>
          <span v-if="pendingTotal > 0" class="head-chip" @click="$router.push('/apply')">
            待处理申请 <b>{{ pendingTotal }}</b>
          </span>
        </div>
        <div class="sub">发布后的需求在这里跟进申请与订单</div>
      </div>
      <el-button v-perm="'demand.publish'" type="primary" :icon="Plus" @click="$router.push('/demand/create')">
        发布需求
      </el-button>
    </div>

    <div class="page-card">
      <div class="filter-bar">
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 140px" @change="reload">
          <el-option label="草稿" value="DRAFT" />
          <el-option label="招募中" value="RECRUITING" />
          <el-option label="已给单" value="ASSIGNED" />
          <el-option label="已完成" value="FINISHED" />
          <el-option label="已关闭" value="CLOSED" />
        </el-select>
        <el-select v-model="query.deliverType" placeholder="全部环节" clearable style="width: 140px" @change="reload">
          <el-option v-for="o in deliverTypes" :key="o.code" :label="o.name" :value="o.code" />
        </el-select>
        <el-input
          v-model="query.keyword"
          placeholder="搜索剧名 / 需求单号"
          clearable
          style="width: 220px"
          @keyup.enter="reload"
        />
        <el-button :icon="Search" @click="reload">查询</el-button>
      </div>

      <el-table :data="list" v-loading="loading" size="default">
        <el-table-column prop="title" label="项目" min-width="200">
          <template #default="{ row }">
            <div class="proj">
              <div class="name">{{ row.title }}</div>
              <div class="meta">
                <span class="mono">{{ row.demandNo }}</span>
                <!-- 外包模式标签（DEMA1）：按集成片 / 按素材 -->
                <el-tag
                  size="small"
                  effect="plain"
                  :type="row.outsourceMode === 'EPISODE' ? 'warning' : 'info'"
                >
                  {{ row.outsourceModeDesc || '按素材' }}
                </el-tag>
                <el-tag size="small" effect="plain">{{ row.deliverTypeDesc }}</el-tag>
                <!-- DEMA13：内容类型标签（图片 / 视频 / 镜头 / 文案） -->
                <el-tag size="small" effect="plain" type="success">{{ ctOf(row).label }}</el-tag>
                <span>{{ row.theme || '—' }} · {{ row.style || '不限画风' }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="量与验收" width="160">
          <template #default="{ row }">
            <template v-if="row.outsourceMode === 'EPISODE'">
              <div>{{ row.episodeCount || '—' }} 集 · 按集验收</div>
              <div class="tiny">一集一结算</div>
            </template>
            <template v-else>
              <div>{{ row.materialTotal || row.shotTotal }} {{ row.contentUnit || ctOf(row).unit }}</div>
              <div class="tiny">A{{ row.shotA }} / B{{ row.shotB }} / C{{ row.shotC }}</div>
            </template>
          </template>
        </el-table-column>

        <el-table-column label="预算" width="140">
          <template #default="{ row }">
            <span class="mono">{{ money(row.budgetMin, false) }} - {{ money(row.budgetMax) }}</span>
          </template>
        </el-table-column>

        <el-table-column label="申请" width="90" align="center">
          <template #default="{ row }">
            <!-- 待审申请红色角标：C 端提交报价后实时出现，审核后减少（B22） -->
            <span v-if="row.pendingApplyCount > 0" class="apply-badge" @click="goApply(row)">
              申请 {{ row.pendingApplyCount }}
            </span>
            <span v-else class="apply-zero">{{ row.applyCount || 0 }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="demandStatusType(row.status)">{{ row.statusDesc }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="290" align="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="$router.push(`/demand/detail/${row.id}`)">详情</el-button>

            <el-button
              v-if="['RECRUITING', 'ASSIGNED', 'FINISHED'].includes(row.status)"
              link
              type="primary"
              @click="goApply(row)"
            >
              看申请
            </el-button>

            <el-button v-if="row.orderId" link type="primary" @click="$router.push(`/order/detail/${row.orderId}`)">
                订单
              </el-button>

            <el-button
              v-if="['DRAFT', 'RECRUITING', 'REJECTED'].includes(row.status)"
              link
              type="primary"
              @click="$router.push(`/demand/create?id=${row.id}`)"
            >
              编辑
            </el-button>

            <!-- 一键复刻发布（OPT2）：复制字段新开草稿，标题加后缀，草稿态不直接发布 -->
            <el-button v-perm="'demand.publish'" link type="primary" @click="replicate(row)">复刻</el-button>

            <el-dropdown v-if="moreActions(row).length" trigger="click" @command="(c) => onCommand(c, row)">
              <el-button link type="primary" style="margin-left: 12px">更多</el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-for="a in moreActions(row)" :key="a.cmd" :command="a.cmd">
                    {{ a.label }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </el-table-column>

        <template #empty>还没有需求，点右上角「发布需求」开始</template>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="query.pageNum"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          @change="load"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import { getDemandPage, closeDemand, copyDemand, deleteDemand, getOptions, getApplyStat, replicateDemand } from '@/features/demand/api'
import { money, demandStatusType } from '@/utils/format'
import { contentTypeInfo, contentUnit } from '@/features/demand/contentType'

const router = useRouter()
const route = useRoute()

const loading = ref(false)
const list = ref([])
const total = ref(0)
const deliverTypes = ref([])
// 未处理申请总数（顶部角标）
const pendingTotal = ref(0)

const query = reactive({
  pageNum: 1,
  pageSize: 10,
  status: route.query.status || '',
  deliverType: '',
  keyword: ''
})

/** 素材单位后缀（DEMA1）：镜头 / 张 / 条，未配置按镜头兜底 —— DEMA13 起量词统一走内容类型 */
function unitSuffix(code) {
  return { SHOT: '镜', IMAGE: '张', VIDEO: '条' }[code] || '镜'
}

/** DEMA13：内容类型（图片/视频/镜头/文案），后端下发优先，缺字段按同一规则兜底 */
function ctOf(row) {
  return { ...contentTypeInfo(row), unit: row.contentUnit || contentUnit(row) }
}

function moreActions(row) {  const actions = []
  if (row.status === 'RECRUITING') actions.push({ cmd: 'close', label: '关闭需求' })
  if (['CLOSED', 'FINISHED'].includes(row.status)) actions.push({ cmd: 'copy', label: '复制为新需求' })
  if (['DRAFT', 'CLOSED'].includes(row.status)) actions.push({ cmd: 'delete', label: '删除' })
  return actions
}

function goApply(row) {
  router.push({ path: '/apply', query: { demandId: row.id } })
}

/**
 * 一键复刻发布（OPT2）：复制原需求全部字段新开一张草稿，标题加后缀，
 * 草稿不会直接对外，跳编辑页确认标题与关键字段后再发布。
 */
async function replicate(row) {
  let suffix = '（复刻）'
  try {
    const { value } = await ElMessageBox.prompt(
      `将复制「${row.title}」的全部字段（含分级配比、验收粒度、交付要求、一致性基准）新开一张草稿；草稿不会直接发布，可改完再发。`,
      '一键复刻发布',
      {
        confirmButtonText: '生成草稿',
        cancelButtonText: '取消',
        inputValue: suffix,
        inputPlaceholder: '标题后缀，例如（第二季）'
      }
    )
    suffix = (value || '').trim()
  } catch (e) {
    return
  }
  try {
    const id = await replicateDemand(row.id, suffix)
    ElMessage.success('已生成新草稿，确认标题后即可发布')
    router.push(`/demand/create?id=${id}`)
  } catch (e) {
    // 拦截器已提示
  }
}

async function onCommand(cmd, row) {
  if (cmd === 'close') {
    await ElMessageBox.confirm('关闭后未处理的申请会置为已过期，确定关闭？', '关闭需求', { type: 'warning' })
    await closeDemand(row.id)
    ElMessage.success('已关闭')
    load()
  } else if (cmd === 'copy') {
    const id = await copyDemand(row.id)
    ElMessage.success('已复制为新草稿')
    router.push(`/demand/create?id=${id}`)
  } else if (cmd === 'delete') {
    await ElMessageBox.confirm('删除后不可恢复，确定删除？', '删除需求', { type: 'warning' })
    await deleteDemand(row.id)
    ElMessage.success('已删除')
    load()
  }
}

async function load() {
  loading.value = true
  try {
    const data = await getDemandPage(query)
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
  loadBadge()
}

/** 顶部「待处理申请」角标：按企业全量实时统计，进页面/查询/分页都刷新 */
async function loadBadge() {
  try {
    const stat = await getApplyStat()
    pendingTotal.value = stat?.pending || 0
  } catch (err) {
    pendingTotal.value = 0
  }
}

function reload() {
  query.pageNum = 1
  load()
}

onMounted(async () => {
  const opts = await getOptions()
  deliverTypes.value = opts.deliverTypes || []
  load()
})
</script>

<style scoped lang="scss">
.title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.head-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 9px;
  border-radius: 11px;
  background: #fef0f0;
  color: #f56c6c;
  font-size: 12px;
  cursor: pointer;
  border: 1px solid #fbc4c4;

  b {
    font-size: 13px;
    font-weight: 700;
  }
}

// 列表行「申请 N」红色角标
.apply-badge {
  display: inline-block;
  min-width: 56px;
  padding: 2px 8px;
  border-radius: 10px;
  background: #f56c6c;
  color: #fff;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}

.apply-zero {
  font-size: 12px;
  color: #a0a6b8;
}

.proj {
  .name {
    font-size: 13.5px;
    margin-bottom: 3px;
  }

  .meta {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11.5px;
    color: #a0a6b8;
  }
}

.tiny {
  font-size: 11px;
  color: #a0a6b8;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}
</style>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">榜单与活动</div>
        <div class="sub">
          榜单启用 {{ options.enabledRankCount || 0 }} / 停用 {{ options.disabledRankCount || 0 }}｜活动已上线
          {{ options.onlineActivityCount || 0 }}，其中进行中 {{ options.runningActivityCount || 0 }}｜榜单只存规则，名次由 C 端按规则实时聚合
        </div>
      </div>
      <el-button :loading="loading" @click="reload">刷新</el-button>
    </div>

    <div class="page-card">
      <el-tabs v-model="tab" @tab-change="onTabChange">
        <!-- ===================== 榜单配置 ===================== -->
        <el-tab-pane label="榜单配置" name="rank">
          <el-form inline class="filter">
            <el-form-item label="榜单对象">
              <el-select v-model="rankQuery.rankType" placeholder="全部" clearable style="width: 140px" @change="searchRank(1)">
                <el-option v-for="o in options.rankTypes || []" :key="o.code" :label="o.label" :value="o.code" />
              </el-select>
            </el-form-item>
            <el-form-item label="状态">
              <el-select v-model="rankQuery.enabled" placeholder="全部" clearable style="width: 110px" @change="searchRank(1)">
                <el-option label="启用" :value="1" />
                <el-option label="停用" :value="0" />
              </el-select>
            </el-form-item>
            <el-form-item label="关键字">
              <el-input
                v-model="rankQuery.keyword"
                placeholder="榜单名称"
                clearable
                style="width: 200px"
                @keyup.enter="searchRank(1)"
                @clear="searchRank(1)"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="searchRank(1)">查询</el-button>
              <el-button @click="resetRank">重置</el-button>
              <el-button type="success" @click="openRankForm()">新增榜单</el-button>
            </el-form-item>
          </el-form>

          <el-table v-loading="rankLoading" :data="rankRows" border stripe>
            <el-table-column label="榜单" min-width="200">
              <template #default="{ row }">
                <div class="strong">{{ row.rankName }}</div>
                <div class="sub-text">{{ row.remark || '—' }}</div>
              </template>
            </el-table-column>
            <el-table-column prop="rankTypeText" label="对象" width="110" />
            <el-table-column prop="cycleText" label="周期" width="80" />
            <el-table-column label="取数口径" width="140">
              <template #default="{ row }">{{ row.metricText }}</template>
            </el-table-column>
            <el-table-column label="权重" width="80">
              <template #default="{ row }">{{ row.weight ?? 1 }}</template>
            </el-table-column>
            <el-table-column prop="topLimit" label="取数上限" width="90" />
            <el-table-column prop="sort" label="排序" width="70" />
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag :type="row.enabled === 1 ? 'success' : 'info'" effect="plain">
                  {{ row.enabled === 1 ? '启用' : '停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="更新时间" width="150">
              <template #default="{ row }">{{ datetime(row.updatedTime) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="190" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openRankForm(row)">编辑</el-button>
                <el-button link :type="row.enabled === 1 ? 'warning' : 'success'" @click="onToggleRank(row)">
                  {{ row.enabled === 1 ? '停用' : '启用' }}
                </el-button>
                <el-button link type="danger" @click="onDeleteRank(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination
              v-model:current-page="rankQuery.pageNum"
              v-model:page-size="rankQuery.pageSize"
              :total="rankTotal"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next, jumper"
              @current-change="loadRanks"
              @size-change="searchRank(1)"
            />
          </div>
        </el-tab-pane>

        <!-- ===================== 运营活动 ===================== -->
        <el-tab-pane label="运营活动" name="activity">
          <el-form inline class="filter">
            <el-form-item label="活动类型">
              <el-select v-model="activityQuery.activityType" placeholder="全部" clearable style="width: 140px" @change="searchActivity(1)">
                <el-option v-for="o in options.activityTypes || []" :key="o.code" :label="o.label" :value="o.code" />
              </el-select>
            </el-form-item>
            <el-form-item label="发布状态">
              <el-select v-model="activityQuery.status" placeholder="全部" clearable style="width: 120px" @change="searchActivity(1)">
                <el-option v-for="o in options.activityStatuses || []" :key="o.code" :label="o.label" :value="o.code" />
              </el-select>
            </el-form-item>
            <el-form-item label="关键字">
              <el-input
                v-model="activityQuery.keyword"
                placeholder="活动名称"
                clearable
                style="width: 200px"
                @keyup.enter="searchActivity(1)"
                @clear="searchActivity(1)"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="searchActivity(1)">查询</el-button>
              <el-button @click="resetActivity">重置</el-button>
              <el-button type="success" @click="openActivityForm()">新增活动</el-button>
            </el-form-item>
          </el-form>

          <el-table v-loading="activityLoading" :data="activityRows" border stripe>
            <el-table-column label="活动" min-width="200">
              <template #default="{ row }">
                <div class="strong">{{ row.activityName }}</div>
                <div class="sub-text">{{ row.rewardDesc || '—' }}</div>
              </template>
            </el-table-column>
            <el-table-column prop="activityTypeText" label="类型" width="100" />
            <el-table-column label="时间窗" min-width="200">
              <template #default="{ row }">
                <div class="sub-text">{{ datetime(row.startTime) }}</div>
                <div class="sub-text">→ {{ datetime(row.endTime) }}</div>
              </template>
            </el-table-column>
            <el-table-column label="当前阶段" width="110">
              <template #default="{ row }">
                <el-tag :type="PHASE_TAG[row.phase] || 'info'" effect="plain">{{ row.phaseText }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="发布状态" width="100">
              <template #default="{ row }">
                <el-tag :type="row.status === 'ONLINE' ? 'success' : 'info'">{{ row.statusText }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="sort" label="排序" width="70" />
            <el-table-column label="跳转" min-width="160">
              <template #default="{ row }">
                <a v-if="row.jumpUrl" class="link" :href="row.jumpUrl" target="_blank" rel="noopener">{{ row.jumpUrl }}</a>
                <span v-else class="sub-text">—</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="200" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openActivityForm(row)">编辑</el-button>
                <el-button link :type="row.status === 'ONLINE' ? 'warning' : 'success'" @click="onChangeActivityStatus(row)">
                  {{ row.status === 'ONLINE' ? '下线' : '上线' }}
                </el-button>
                <el-button link type="danger" :disabled="row.status === 'ONLINE'" @click="onDeleteActivity(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination
              v-model:current-page="activityQuery.pageNum"
              v-model:page-size="activityQuery.pageSize"
              :total="activityTotal"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next, jumper"
              @current-change="loadActivities"
              @size-change="searchActivity(1)"
            />
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- 榜单表单 -->
    <el-dialog v-model="rankDialog" :title="rankForm.id ? '编辑榜单' : '新增榜单'" width="560px">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="榜单只保存规则：名次由 C 端按「对象 + 周期 + 口径」实时聚合，改规则立即生效"
        class="mb"
      />
      <el-form :model="rankForm" label-width="96px">
        <el-form-item label="榜单名称" required>
          <el-input v-model="rankForm.rankName" maxlength="60" placeholder="如：本周创作者人气榜" />
        </el-form-item>
        <el-form-item label="榜单对象" required>
          <el-select v-model="rankForm.rankType" style="width: 100%">
            <el-option v-for="o in options.rankTypes || []" :key="o.code" :label="o.label" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="统计周期" required>
          <el-select v-model="rankForm.cycle" style="width: 100%">
            <el-option v-for="o in options.cycles || []" :key="o.code" :label="o.label" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="取数口径" required>
          <el-select v-model="rankForm.metric" style="width: 100%">
            <el-option v-for="o in options.metrics || []" :key="o.code" :label="o.label" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="权重">
          <el-input-number v-model="rankForm.weight" :min="0" :max="9.99" :step="0.5" :precision="2" style="width: 100%" />
          <div class="sub-text">仅综合榜排序用：1.00 = 标准权重，0 = 不参与综合分</div>
        </el-form-item>
        <el-form-item label="取数上限">
          <el-input-number v-model="rankForm.topLimit" :min="1" :max="100" style="width: 100%" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="rankForm.sort" :min="0" :max="9999" style="width: 100%" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="rankForm.enabled" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="rankForm.remark" type="textarea" :rows="2" maxlength="300" show-word-limit placeholder="运营口径说明（选填）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rankDialog = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitRank">保存</el-button>
      </template>
    </el-dialog>

    <!-- 活动表单 -->
    <el-dialog v-model="activityDialog" :title="activityForm.id ? '编辑活动' : '新增活动'" width="600px">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="新建活动默认「已下线」：配好时间窗再手动上线；未开始 / 进行中 / 已结束 由时间实时判定"
        class="mb"
      />
      <el-form :model="activityForm" label-width="96px">
        <el-form-item label="活动名称" required>
          <el-input v-model="activityForm.activityName" maxlength="120" placeholder="如：618 创作者激励" />
        </el-form-item>
        <el-form-item label="活动类型" required>
          <el-select v-model="activityForm.activityType" style="width: 100%">
            <el-option v-for="o in options.activityTypes || []" :key="o.code" :label="o.label" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="开始时间" required>
          <el-date-picker
            v-model="activityForm.startTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="选择开始时间"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="结束时间" required>
          <el-date-picker
            v-model="activityForm.endTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="选择结束时间"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="跳转地址">
          <el-input v-model="activityForm.jumpUrl" maxlength="500" placeholder="https://... 或以 / 开头的站内路径" />
        </el-form-item>
        <el-form-item label="奖励说明">
          <el-input v-model="activityForm.rewardDesc" type="textarea" :rows="2" maxlength="300" show-word-limit placeholder="展示给用户的活动规则（选填）" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="activityForm.sort" :min="0" :max="9999" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="activityForm.remark" type="textarea" :rows="2" maxlength="300" show-word-limit placeholder="内部说明，不展示给用户（选填）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="activityDialog = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitActivity">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  changeActivityStatus,
  deleteActivity,
  deleteRank,
  pageActivities,
  pageRanks,
  PHASE_TAG,
  rankOptions,
  saveActivity,
  saveRank,
  toggleRank
} from '@/features/rank/api'
import { datetime } from '@/utils/format'

const tab = ref('rank')
const loading = ref(false)
const submitting = ref(false)
const options = ref({ rankTypes: [], cycles: [], metrics: [], activityTypes: [], activityStatuses: [] })

/* ---------------- 榜单 ---------------- */
const rankRows = ref([])
const rankTotal = ref(0)
const rankLoading = ref(false)
const rankQuery = reactive({ keyword: '', rankType: '', enabled: null, pageNum: 1, pageSize: 10 })
const rankDialog = ref(false)
const rankForm = reactive({
  id: null, rankName: '', rankType: 'CREATOR', cycle: 'WEEK', metric: 'FINISHED_ORDERS',
  weight: 1, topLimit: 10, sort: 0, enabled: 1, remark: ''
})

/* ---------------- 活动 ---------------- */
const activityRows = ref([])
const activityTotal = ref(0)
const activityLoading = ref(false)
const activityQuery = reactive({ keyword: '', status: '', activityType: '', pageNum: 1, pageSize: 10 })
const activityDialog = ref(false)
const activityForm = reactive({
  id: null, activityName: '', activityType: 'BANNER', startTime: '', endTime: '',
  jumpUrl: '', rewardDesc: '', sort: 0, remark: ''
})

async function loadOptions() {
  try {
    options.value = (await rankOptions()) || options.value
  } catch (e) {
    // 字典拉不到不阻塞列表
  }
}

async function loadRanks() {
  rankLoading.value = true
  try {
    const res = await pageRanks({ ...rankQuery })
    rankRows.value = res.list || []
    rankTotal.value = res.total || 0
  } catch (e) {
    rankRows.value = []
    rankTotal.value = 0
  } finally {
    rankLoading.value = false
  }
}

function searchRank(pageNum = 1) {
  rankQuery.pageNum = pageNum
  loadRanks()
}

function resetRank() {
  rankQuery.keyword = ''
  rankQuery.rankType = ''
  rankQuery.enabled = null
  searchRank(1)
}

function openRankForm(row) {
  if (row) {
    Object.assign(rankForm, {
      id: row.id, rankName: row.rankName, rankType: row.rankType, cycle: row.cycle, metric: row.metric,
      weight: Number(row.weight ?? 1), topLimit: row.topLimit, sort: row.sort,
      enabled: row.enabled, remark: row.remark || ''
    })
  } else {
    Object.assign(rankForm, {
      id: null, rankName: '', rankType: 'CREATOR', cycle: 'WEEK', metric: 'FINISHED_ORDERS',
      weight: 1, topLimit: 10, sort: 0, enabled: 1, remark: ''
    })
  }
  rankDialog.value = true
}

async function submitRank() {
  if (!rankForm.rankName.trim()) return ElMessage.warning('请填写榜单名称')
  submitting.value = true
  try {
    await saveRank({ ...rankForm, rankName: rankForm.rankName.trim() })
    ElMessage.success('榜单已保存')
    rankDialog.value = false
    reload()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

async function onToggleRank(row) {
  const target = row.enabled === 1 ? 0 : 1
  try {
    await toggleRank({ id: row.id, enabled: target })
    ElMessage.success(target === 1 ? '已启用，C 端可见' : '已停用，C 端不再展示')
    reload()
  } catch (e) {
    // 拦截器已提示
  }
}

async function onDeleteRank(row) {
  try {
    await ElMessageBox.confirm(
      `删除榜单「${row.rankName}」？逻辑删除，历史规则可追溯；如需临时隐藏建议改为停用。`,
      '删除确认',
      { type: 'warning' }
    )
  } catch (e) {
    return
  }
  try {
    await deleteRank({ id: row.id })
    ElMessage.success('已删除')
    reload()
  } catch (e) {
    // 拦截器已提示
  }
}

async function loadActivities() {
  activityLoading.value = true
  try {
    const res = await pageActivities({ ...activityQuery })
    activityRows.value = res.list || []
    activityTotal.value = res.total || 0
  } catch (e) {
    activityRows.value = []
    activityTotal.value = 0
  } finally {
    activityLoading.value = false
  }
}

function searchActivity(pageNum = 1) {
  activityQuery.pageNum = pageNum
  loadActivities()
}

function resetActivity() {
  activityQuery.keyword = ''
  activityQuery.status = ''
  activityQuery.activityType = ''
  searchActivity(1)
}

function openActivityForm(row) {
  if (row) {
    Object.assign(activityForm, {
      id: row.id, activityName: row.activityName, activityType: row.activityType,
      startTime: row.startTime, endTime: row.endTime, jumpUrl: row.jumpUrl || '',
      rewardDesc: row.rewardDesc || '', sort: row.sort, remark: row.remark || ''
    })
  } else {
    Object.assign(activityForm, {
      id: null, activityName: '', activityType: 'BANNER', startTime: '', endTime: '',
      jumpUrl: '', rewardDesc: '', sort: 0, remark: ''
    })
  }
  activityDialog.value = true
}

async function submitActivity() {
  if (!activityForm.activityName.trim()) return ElMessage.warning('请填写活动名称')
  if (!activityForm.startTime || !activityForm.endTime) return ElMessage.warning('请选择活动开始与结束时间')
  if (activityForm.startTime >= activityForm.endTime) {
    return ElMessage.warning('结束时间必须晚于开始时间（否则前台一直显示「未开始」）')
  }
  submitting.value = true
  try {
    await saveActivity({ ...activityForm, activityName: activityForm.activityName.trim() })
    ElMessage.success('活动已保存')
    activityDialog.value = false
    reload()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

async function onChangeActivityStatus(row) {
  const target = row.status === 'ONLINE' ? 'OFFLINE' : 'ONLINE'
  try {
    await changeActivityStatus({ id: row.id, status: target })
    ElMessage.success(target === 'ONLINE' ? '已上线' : '已下线')
    reload()
  } catch (e) {
    // 拦截器已提示
  }
}

async function onDeleteActivity(row) {
  try {
    await ElMessageBox.confirm(`删除活动「${row.activityName}」？逻辑删除，删除后不可恢复。`, '删除确认', {
      type: 'warning'
    })
  } catch (e) {
    return
  }
  try {
    await deleteActivity({ id: row.id })
    ElMessage.success('已删除')
    reload()
  } catch (e) {
    // 拦截器已提示
  }
}

function onTabChange(name) {
  if (name === 'rank' && !rankRows.value.length) loadRanks()
  if (name === 'activity' && !activityRows.value.length) loadActivities()
}

function reload() {
  loading.value = true
  loadOptions()
  Promise.all([loadRanks(), loadActivities()]).finally(() => {
    loading.value = false
  })
}

onMounted(() => {
  loadOptions()
  loadRanks()
  loadActivities()
})
</script>

<style scoped>
.sub-text {
  font-size: 12px;
  color: #909399;
  line-height: 1.6;
}

.strong {
  font-weight: 600;
  color: #303133;
}

.link {
  color: #409eff;
  text-decoration: none;
  word-break: break-all;
}

.filter {
  margin: 12px 0 4px;
}

.pager {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
}

.mb {
  margin-bottom: 12px;
}
</style>

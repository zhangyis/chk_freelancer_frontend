<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">用户管理</div>
        <div class="sub">
          禁用/解禁即时生效（同时踢掉在线态）并写审计日志｜黑名单生效期内的账号只能到「用户 → 黑名单」解除
        </div>
      </div>
      <el-button :loading="loading" @click="load">刷新</el-button>
    </div>

    <div class="page-card">
      <el-tabs v-model="query.side" @tab-change="onSideChange">
        <el-tab-pane label="C 端创作者" name="C" />
        <el-tab-pane label="B 端企业" name="B" />
      </el-tabs>

      <el-form inline class="filter">
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            :placeholder="query.side === 'C' ? '手机号 / 昵称' : '企业名 / 信用代码 / 手机号'"
            clearable
            style="width: 260px"
            @keyup.enter="search(1)"
            @clear="search(1)"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 150px" @change="search(1)">
            <el-option
              v-for="o in statusOptions"
              :key="o.code"
              :label="o.label"
              :value="o.code"
            />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-table v-loading="loading" :data="rows" border stripe>
        <el-table-column prop="id" :label="query.side === 'C' ? '账号 ID' : '企业 ID'" width="185" class-name="mono" />
        <el-table-column label="名称" min-width="170" show-overflow-tooltip>
          <template #default="{ row }">
            <div>{{ row.name || '-' }}</div>
            <div class="sub-text mono">{{ row.mobile || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column v-if="query.side === 'C'" label="等级 / 信誉" width="140">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ row.levelText || '-' }}</el-tag>
            <span class="sub-text">信誉 {{ row.creditScore ?? '-' }} · 完成 {{ row.finishedOrders ?? 0 }} 单</span>
          </template>
        </el-table-column>
        <el-table-column v-else label="主体类型" width="100">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ row.entTypeText || '-' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="150">
          <template #default="{ row }">
            <el-tag :type="statusTag(row)" effect="plain">{{ row.statusText }}</el-tag>
            <div v-if="row.blacklisted" class="sub-text danger-text">
              黑名单中{{ row.blacklistEndTime ? `（至 ${datetime(row.blacklistEndTime)}）` : '（永久）' }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="注册 / 最近登录" width="170">
          <template #default="{ row }">
            <div>{{ datetime(row.registeredTime) }}</div>
            <div class="sub-text">登录 {{ datetime(row.lastLoginTime) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-button
              v-if="!row.blacklisted"
              link
              :type="isDisabled(row) ? 'success' : 'danger'"
              @click="toggleStatus(row)"
            >
              {{ isDisabled(row) ? '解禁' : '禁用' }}
            </el-button>
            <el-button v-else link type="warning" @click="goBlacklist">去黑名单</el-button>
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
    </div>

    <el-drawer v-model="drawer" :title="query.side === 'C' ? '创作者详情' : '企业详情'" size="600px">
      <div v-loading="detailLoading" class="drawer-body">
        <template v-if="detail.id">
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="ID">
              <span class="mono">{{ detail.id }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="登录手机号">{{ detail.mobile || '-' }}</el-descriptions-item>
            <el-descriptions-item label="名称">{{ detail.name || '-' }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="detailTag" effect="plain">{{ detail.statusText }}</el-tag>
              <el-tag v-if="detail.blacklisted" type="danger" effect="plain" class="ml">黑名单</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="注册时间">{{ datetime(detail.registeredTime) }}</el-descriptions-item>
            <el-descriptions-item label="最近登录">{{ datetime(detail.lastLoginTime) }}</el-descriptions-item>
          </el-descriptions>

          <div v-if="query.side === 'C'" class="block">
            <div class="block-title">创作者档案</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="昵称">{{ detail.nickname || '-' }}</el-descriptions-item>
              <el-descriptions-item label="等级">{{ detail.levelText || '-' }}</el-descriptions-item>
              <el-descriptions-item label="信誉分">{{ detail.creditScore ?? '-' }}</el-descriptions-item>
              <el-descriptions-item label="实名">{{ detail.realNameStatusText || '-' }}</el-descriptions-item>
              <el-descriptions-item label="完成单数">{{ detail.finishedOrders ?? 0 }}</el-descriptions-item>
              <el-descriptions-item label="日均产能">{{ detail.dailyCapacity ?? '-' }} 镜/天</el-descriptions-item>
              <el-descriptions-item label="一次通过率">{{ pct(detail.firstPassRate) }}</el-descriptions-item>
              <el-descriptions-item label="返工率">{{ pct(detail.reworkRate) }}</el-descriptions-item>
              <el-descriptions-item label="好评率">{{ pct(detail.goodReviewRate) }}</el-descriptions-item>
              <el-descriptions-item label="准时交付率">{{ pct(detail.onTimeRate) }}</el-descriptions-item>
              <el-descriptions-item label="擅长题材" :span="2">{{ detail.styleTags || '-' }}</el-descriptions-item>
              <el-descriptions-item label="简介" :span="2">{{ detail.intro || '-' }}</el-descriptions-item>
            </el-descriptions>
          </div>

          <div v-else class="block">
            <div class="block-title">企业档案</div>
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="企业名称">{{ detail.entName || '-' }}</el-descriptions-item>
              <el-descriptions-item label="简称">{{ detail.shortName || '-' }}</el-descriptions-item>
              <el-descriptions-item label="主体类型">{{ detail.entTypeText || '-' }}</el-descriptions-item>
              <el-descriptions-item label="信用代码">{{ detail.creditCode || '-' }}</el-descriptions-item>
              <el-descriptions-item label="联系人">{{ detail.contactName || '-' }}</el-descriptions-item>
              <el-descriptions-item label="联系电话">{{ detail.contactMobile || '-' }}</el-descriptions-item>
              <el-descriptions-item label="审核通过时间">{{ datetime(detail.verifyTime) }}</el-descriptions-item>
              <el-descriptions-item label="企业信用分">{{ detail.creditScore ?? '-' }}</el-descriptions-item>
            </el-descriptions>
          </div>

          <div class="block">
            <div class="block-title">黑名单历史</div>
            <el-table v-if="detail.blacklists && detail.blacklists.length" :data="detail.blacklists" border size="small">
              <el-table-column prop="reason" label="原因" min-width="160" show-overflow-tooltip />
              <el-table-column prop="statusText" label="状态" width="90" />
              <el-table-column label="期限" width="180">
                <template #default="{ row }">
                  <div>{{ datetime(row.startTime) }}</div>
                  <div class="sub-text">至 {{ row.endTime ? datetime(row.endTime) : '永久' }}</div>
                </template>
              </el-table-column>
              <el-table-column prop="operatorName" label="操作人" width="110" />
            </el-table>
            <div v-else class="sub-text">暂无黑名单记录</div>
          </div>
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  changeUserStatus,
  ENT_STATUS_TAG,
  pageUser,
  userDetail,
  userOptions
} from '@/features/user/api'
import { datetime } from '@/utils/format'

const router = useRouter()

const rows = ref([])
const total = ref(0)
const loading = ref(false)
const options = ref({ accountStatuses: [], enterpriseStatuses: [] })

const query = reactive({ side: 'C', keyword: '', status: '', pageNum: 1, pageSize: 10 })

const drawer = ref(false)
const detailLoading = ref(false)
const detail = ref({})

const statusOptions = computed(() =>
  query.side === 'C' ? options.value.accountStatuses || [] : options.value.enterpriseStatuses || []
)

const detailTag = computed(() => {
  const d = detail.value
  if (!d.statusCode) return 'info'
  return query.side === 'C' ? (String(d.statusCode) === '1' ? 'success' : 'info') : ENT_STATUS_TAG[d.statusCode] || 'info'
})

function statusTag(row) {
  return query.side === 'C' ? (String(row.statusCode) === '1' ? 'success' : 'info') : ENT_STATUS_TAG[row.statusCode] || 'info'
}

/** C 端看 status=0；B 端看 FROZEN，两种「禁用」语义统一成一个按钮 */
function isDisabled(row) {
  return query.side === 'C' ? String(row.statusCode) === '0' : row.statusCode === 'FROZEN'
}

function pct(value) {
  if (value === null || value === undefined || value === '') return '-'
  return `${Number(value).toFixed(1)}%`
}

async function load() {
  loading.value = true
  try {
    const res = await pageUser({ ...query })
    rows.value = res.list || []
    total.value = res.total || 0
  } catch (e) {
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

function onSideChange() {
  query.status = ''
  query.keyword = ''
  search(1)
}

function reset() {
  query.keyword = ''
  query.status = ''
  search(1)
}

async function loadOptions() {
  try {
    options.value = (await userOptions()) || options.value
  } catch (e) {
    // 选项拉不到时页面仍可用（状态列照常展示）
  }
}

async function openDetail(row) {
  drawer.value = true
  detailLoading.value = true
  detail.value = {}
  try {
    detail.value = (await userDetail(query.side, row.id)) || {}
  } catch (e) {
    ElMessage.error('详情加载失败')
  } finally {
    detailLoading.value = false
  }
}

async function toggleStatus(row) {
  const disabled = isDisabled(row)
  const action = disabled ? '解禁' : '禁用'
  const tip =
    query.side === 'C'
      ? disabled
        ? '解禁后该创作者可立即重新登录接单。'
        : '禁用后该创作者将无法登录（在线态同时失效），历史数据不删除。'
      : disabled
        ? '解禁后企业恢复为「已通过」，主账号可重新登录发布需求。'
        : '禁用会冻结企业并停用主账号登录，历史数据不删除。'
  let reason = ''
  try {
    const res = await ElMessageBox.prompt(`${tip}\n请填写${action}原因（会写审计日志）`, `${action}确认`, {
      type: 'warning',
      inputPlaceholder: '例如：多次恶意拖欠交付验收',
      inputValidator: (v) => (v && v.trim().length >= 2 ? true : '请至少填写 2 个字'),
      confirmButtonText: `确认${action}`
    })
    reason = res.value
  } catch (e) {
    return
  }
  try {
    await changeUserStatus({
      side: query.side,
      id: row.id,
      status: disabled ? 1 : 0,
      reason: reason.trim()
    })
    ElMessage.success(`已${action}`)
    load()
  } catch (e) {
    // 拦截器已提示
  }
}

function goBlacklist() {
  router.push('/user/black')
}

onMounted(async () => {
  await loadOptions()
  load()
})
</script>

<style scoped>
.sub-text {
  font-size: 12px;
  color: #909399;
  line-height: 1.4;
  display: block;
}

.danger-text {
  color: #f56c6c;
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

.ml {
  margin-left: 6px;
}

.filter {
  margin: 12px 0 4px;
}
</style>

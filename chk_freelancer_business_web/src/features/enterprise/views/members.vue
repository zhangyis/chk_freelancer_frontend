<template>
  <div class="page" v-loading="loading">
    <div class="page-header">
      <div>
        <div class="title">成员管理</div>
        <div class="sub">
          主账号拥有全部权限；其余成员按角色生效，资金动作（给单 / 付款）与需求发布分离
        </div>
      </div>
      <div class="header-actions">
        <el-button @click="refresh">刷新</el-button>
        <el-button type="primary" v-perm="'member.manage'" @click="openInvite">邀请成员</el-button>
      </div>
    </div>

    <div class="page-card">
      <div class="filters">
        <el-input
          v-model="query.keyword"
          placeholder="姓名 / 手机号"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <el-select v-model="query.roleCode" placeholder="全部角色" clearable style="width: 160px">
          <el-option v-for="r in roleOptions" :key="r.code" :label="r.name" :value="r.code" />
        </el-select>
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 140px">
          <el-option label="正常" :value="1" />
          <el-option label="已停用" :value="2" />
          <el-option label="已移除" :value="0" />
        </el-select>
        <el-button type="primary" plain @click="search">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
        <span class="tips">共 {{ page.total }} 名成员</span>
      </div>

      <el-table :data="members" size="default" row-key="id">
        <el-table-column prop="name" label="姓名" min-width="120">
          <template #default="{ row }">
            <span>{{ row.name }}</span>
            <el-tag v-if="row.self" size="small" type="info" effect="plain" class="ml6">我</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="mobile" label="手机号" width="140" />
        <el-table-column label="角色" width="160">
          <template #default="{ row }">
            <el-tag size="small" :type="row.owner ? 'danger' : 'primary'" effect="plain">
              {{ row.roleName }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="150">
          <template #default="{ row }">
            <el-tag size="small" :type="statusOf(row.status).tag">{{ statusOf(row.status).label }}</el-tag>
            <el-tag v-if="row.pending" size="small" type="warning" effect="plain" class="ml6">待激活</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="最近登录" width="150">
          <template #default="{ row }">
            <span v-if="row.lastLoginTime">{{ datetime(row.lastLoginTime) }}</span>
            <span v-else class="text-muted">从未登录</span>
          </template>
        </el-table-column>
        <el-table-column label="加入时间" width="150">
          <template #default="{ row }">{{ row.joinTime ? datetime(row.joinTime) : '—' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="230" align="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <template v-if="!row.owner && row.status !== 0">
              <el-button link type="primary" v-perm="'member.manage'" @click="openChangeRole(row)">改角色</el-button>
              <el-button
                v-if="row.status === 1"
                link
                type="warning"
                v-perm="'member.manage'"
                :disabled="row.self"
                @click="toggleStatus(row, 2)"
              >停用</el-button>
              <el-button
                v-else
                link
                type="success"
                v-perm="'member.manage'"
                @click="toggleStatus(row, 1)"
              >启用</el-button>
              <el-button link type="danger" v-perm="'member.manage'" :disabled="row.self" @click="remove(row)">
                移除
              </el-button>
            </template>
            <span v-else-if="row.owner" class="text-muted tiny">主账号</span>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="还没有成员，点击右上角「邀请成员」按手机号邀请" :image-size="70" />
        </template>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="page.pageNum"
          v-model:page-size="page.pageSize"
          :total="page.total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          background
          @current-change="loadMembers"
          @size-change="onSizeChange"
        />
      </div>
    </div>

    <!-- 操作记录（成员/角色变更审计） -->
    <div class="page-card">
      <div class="card-title-row">
        <span class="card-title">操作记录</span>
        <span class="sub-tip">谁、在什么时间、对谁做了什么，全部留痕</span>
      </div>
      <div class="filters">
        <el-input
          v-model="auditQuery.operatorName"
          placeholder="操作人"
          clearable
          style="width: 150px"
          @keyup.enter="searchAudit"
        />
        <el-select v-model="auditQuery.action" placeholder="全部动作" clearable style="width: 170px">
          <el-option v-for="a in ACTION_OPTIONS" :key="a.value" :label="a.label" :value="a.value" />
        </el-select>
        <el-select v-model="auditQuery.targetType" placeholder="全部对象" clearable style="width: 140px">
          <el-option v-for="t in TARGET_OPTIONS" :key="t.value" :label="t.label" :value="t.value" />
        </el-select>
        <el-date-picker
          v-model="auditQuery.range"
          type="datetimerange"
          range-separator="至"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
          value-format="YYYY-MM-DD HH:mm:ss"
          style="width: 340px"
        />
        <el-button type="primary" plain @click="searchAudit">查询</el-button>
        <el-button @click="resetAudit">重置</el-button>
      </div>

      <el-table :data="auditLogs" size="small" row-key="id">
        <el-table-column label="时间" width="160">
          <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
        </el-table-column>
        <el-table-column label="操作人" width="120">
          <template #default="{ row }">{{ row.operatorName || '—' }}</template>
        </el-table-column>
        <el-table-column label="动作" width="140">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="timelineType(row.action)">{{ row.actionDesc || row.action }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="对象" width="130">
          <template #default="{ row }">
            <span>{{ targetLabel(row.targetType) }}</span>
            <span v-if="row.targetId" class="text-muted tiny"> #{{ shortId(row.targetId) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="详情" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">
            <span>{{ row.remark || '—' }}</span>
            <span v-if="row.fromStatus || row.toStatus" class="log-flow">
              （{{ row.fromStatus || '—' }} → {{ row.toStatus || '—' }}）
            </span>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无操作记录" :image-size="60" />
        </template>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="auditPage.pageNum"
          v-model:page-size="auditPage.pageSize"
          :total="auditPage.total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          background
          small
          @current-change="loadAudit"
          @size-change="onAuditSizeChange"
        />
      </div>
    </div>

    <!-- 邀请成员 -->
    <el-dialog v-model="inviteVisible" title="邀请成员" width="460px">
      <el-form ref="inviteFormRef" :model="inviteForm" :rules="inviteRules" label-width="80px">
        <el-form-item label="姓名" prop="name">
          <el-input v-model="inviteForm.name" placeholder="成员姓名" maxlength="20" />
        </el-form-item>
        <el-form-item label="手机号" prop="mobile">
          <el-input v-model="inviteForm.mobile" placeholder="11 位手机号" maxlength="11" />
        </el-form-item>
        <el-form-item label="角色" prop="roleCode">
          <el-select v-model="inviteForm.roleCode" placeholder="请选择角色" style="width: 100%">
            <el-option v-for="r in roleOptions" :key="r.code" :label="r.name" :value="r.code">
              <span>{{ r.name }}</span>
              <span class="option-desc">{{ r.desc }}</span>
            </el-option>
          </el-select>
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon>
        <template #title>
          该手机号已有账号时直接绑定；没有账号则生成「待激活」成员，成员用该手机号验证码登录后自动建号并生效
        </template>
      </el-alert>
      <template #footer>
        <el-button @click="inviteVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitInvite">发送邀请</el-button>
      </template>
    </el-dialog>

    <!-- 改角色 -->
    <el-dialog v-model="roleVisible" :title="`修改 ${current.name || ''} 的角色`" width="420px">
      <el-form label-width="70px">
        <el-form-item label="角色" required>
          <el-select v-model="newRoleCode" style="width: 100%">
            <el-option v-for="r in roleOptions" :key="r.code" :label="r.name" :value="r.code">
              <span>{{ r.name }}</span>
              <span class="option-desc">{{ r.desc }}</span>
            </el-option>
          </el-select>
        </el-form-item>
      </el-form>
      <el-alert type="warning" :closable="false" show-icon>
        <template #title>改角色后该成员刷新页面即按新权限生效；已打开的接口权限也会立即变化</template>
      </el-alert>
      <template #footer>
        <el-button @click="roleVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitRole">保存</el-button>
      </template>
    </el-dialog>

    <!-- 成员详情 -->
    <el-drawer v-model="detailVisible" title="成员详情" size="420px">
      <el-descriptions :column="1" border size="small" v-if="detail.id">
        <el-descriptions-item label="姓名">{{ detail.name }}</el-descriptions-item>
        <el-descriptions-item label="手机号">{{ detail.mobile }}</el-descriptions-item>
        <el-descriptions-item label="角色">{{ detail.roleName }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag size="small" :type="statusOf(detail.status).tag">{{ statusOf(detail.status).label }}</el-tag>
          <el-tag v-if="detail.pending" size="small" type="warning" effect="plain" class="ml6">待激活</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="账号状态">{{ detail.accountStatusDesc || '未激活（未登录过）' }}</el-descriptions-item>
        <el-descriptions-item label="最近登录">
          {{ detail.lastLoginTime ? datetime(detail.lastLoginTime) : '从未登录' }}
        </el-descriptions-item>
        <el-descriptions-item label="邀请人">{{ detail.inviteByName || '—' }}</el-descriptions-item>
        <el-descriptions-item label="邀请时间">{{ datetime(detail.inviteTime) }}</el-descriptions-item>
        <el-descriptions-item label="加入时间">{{ datetime(detail.joinTime) }}</el-descriptions-item>
        <el-descriptions-item label="权限范围">{{ detail.remark || '—' }}</el-descriptions-item>
      </el-descriptions>
      <div class="perm-block">
        <div class="card-title">实际生效权限点（{{ (detail.perms || []).length }} 个）</div>
        <div class="perm-tags">
          <el-tag v-for="p in detail.perms" :key="p" size="small" effect="plain" class="perm-tag">{{ p }}</el-tag>
          <span v-if="!(detail.perms || []).length" class="text-muted">该角色暂无权限点</span>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  queryMembers, getMemberDetail, inviteMember, updateMemberRole,
  updateMemberStatus, removeMember, getRoleOptions, getAuditLogs
} from '@/features/enterprise/api'
import { datetime } from '@/utils/format'

const ACTION_OPTIONS = [
  { value: 'MEMBER_INVITE', label: '邀请成员' },
  { value: 'MEMBER_ROLE', label: '修改成员角色' },
  { value: 'MEMBER_ENABLE', label: '启用成员' },
  { value: 'MEMBER_DISABLE', label: '停用成员' },
  { value: 'MEMBER_REMOVE', label: '移除成员' },
  { value: 'ROLE_CREATE', label: '新建角色' },
  { value: 'ROLE_UPDATE', label: '修改角色权限' },
  { value: 'ROLE_DELETE', label: '删除角色' },
  { value: 'ROLE_COPY', label: '复制角色' }
]

const TARGET_OPTIONS = [
  { value: 'MEMBER', label: '成员' },
  { value: 'ROLE', label: '角色' },
  { value: 'ENTERPRISE', label: '企业' }
]

const loading = ref(false)
const saving = ref(false)
const members = ref([])
const roleOptions = ref([])
const auditLogs = ref([])

const query = reactive({ keyword: '', status: '', roleCode: '' })
const page = reactive({ pageNum: 1, pageSize: 10, total: 0 })

const auditQuery = reactive({ operatorName: '', action: '', targetType: '', range: [] })
const auditPage = reactive({ pageNum: 1, pageSize: 10, total: 0 })

const inviteVisible = ref(false)
const roleVisible = ref(false)
const detailVisible = ref(false)
const inviteFormRef = ref(null)
const inviteForm = reactive({ name: '', mobile: '', roleCode: '' })
const current = ref({})
const newRoleCode = ref('')
const detail = ref({})

const inviteRules = {
  name: [{ required: true, message: '请输入成员姓名', trigger: 'blur' }],
  mobile: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }
  ],
  roleCode: [{ required: true, message: '请选择角色', trigger: 'change' }]
}

const statusOf = (status) => ({
  1: { label: '正常', tag: 'success' },
  2: { label: '已停用', tag: 'warning' },
  0: { label: '已移除', tag: 'info' }
}[status] || { label: '—', tag: 'info' })

function timelineType(action) {
  if (!action) return 'info'
  if (action.startsWith('ROLE')) return 'primary'
  if (action === 'MEMBER_DISABLE' || action === 'MEMBER_REMOVE') return 'danger'
  return 'success'
}

function targetLabel(targetType) {
  const hit = TARGET_OPTIONS.find((t) => t.value === targetType)
  return hit ? hit.label : (targetType || '—')
}

function shortId(id) {
  const s = String(id || '')
  return s.length > 8 ? `…${s.slice(-6)}` : s
}

/**
 * 兼容两种后端返回：分页对象 { list, total } 或旧版直接返回数组。
 * 旧实现未分页时前端也能正常展示（本地按 total=list.length 兜底）。
 */
function normalizePage(res) {
  if (Array.isArray(res)) {
    return { list: res, total: res.length }
  }
  const list = res?.list || []
  const total = typeof res?.total === 'number' ? res.total : list.length
  return { list, total }
}

function memberPayload() {
  return {
    pageNum: page.pageNum,
    pageSize: page.pageSize,
    keyword: query.keyword || undefined,
    status: query.status === '' || query.status === null ? undefined : query.status,
    roleCode: query.roleCode || undefined
  }
}

async function loadMembers() {
  loading.value = true
  try {
    const { list, total } = normalizePage(await queryMembers(memberPayload()))
    members.value = list
    page.total = total
  } finally {
    loading.value = false
  }
}

async function loadAudit() {
  const [startTime, endTime] = auditQuery.range || []
  const payload = {
    pageNum: auditPage.pageNum,
    pageSize: auditPage.pageSize,
    operatorName: auditQuery.operatorName || undefined,
    action: auditQuery.action || undefined,
    targetType: auditQuery.targetType || undefined,
    startTime: startTime || undefined,
    endTime: endTime || undefined
  }
  const { list, total } = normalizePage(await getAuditLogs(payload))
  auditLogs.value = list
  auditPage.total = total
}

async function loadRoles() {
  try {
    roleOptions.value = (await getRoleOptions()) || []
  } catch (e) {
    roleOptions.value = []
  }
}

async function refresh() {
  page.pageNum = 1
  auditPage.pageNum = 1
  await Promise.all([loadMembers(), loadAudit()])
}

function search() {
  page.pageNum = 1
  loadMembers()
}

function onSizeChange() {
  page.pageNum = 1
  loadMembers()
}

function searchAudit() {
  auditPage.pageNum = 1
  loadAudit()
}

function onAuditSizeChange() {
  auditPage.pageNum = 1
  loadAudit()
}

function resetQuery() {
  query.keyword = ''
  query.status = ''
  query.roleCode = ''
  page.pageNum = 1
  loadMembers()
}

function resetAudit() {
  auditQuery.operatorName = ''
  auditQuery.action = ''
  auditQuery.targetType = ''
  auditQuery.range = []
  auditPage.pageNum = 1
  loadAudit()
}

function openInvite() {
  Object.assign(inviteForm, { name: '', mobile: '', roleCode: roleOptions.value[0]?.code || '' })
  inviteVisible.value = true
  inviteFormRef.value?.clearValidate()
}

async function submitInvite() {
  if (inviteFormRef.value) {
    try {
      await inviteFormRef.value.validate()
    } catch (e) {
      return
    }
  }
  saving.value = true
  try {
    const res = await inviteMember(inviteForm)
    inviteVisible.value = false
    await afterInvite(res)
    await Promise.all([loadMembers(), loadAudit()])
  } finally {
    saving.value = false
  }
}

/**
 * 邀请结果差异化提示：已绑定账号 / 未注册待激活，两种后续动作完全不同
 */
async function afterInvite(res) {
  if (!res || typeof res !== 'object') {
    ElMessage.success('已发送邀请')
    return
  }
  const who = res.mobileMasked || inviteForm.mobile
  const role = res.roleName || '所选角色'
  if (res.bound) {
    await ElMessageBox.alert(
      `${who} 已有企业账号，已直接加入本企业并设为「${role}」，对方刷新页面即可看到新权限。`,
      '邀请成功',
      { type: 'success', confirmButtonText: '知道了' }
    )
    return
  }
  await ElMessageBox.alert(
    `${who} 尚未注册企业账号，已登记为「待激活」成员（角色：${role}）。\n` +
      'TA 用该手机号验证码登录后会自动建号并立即生效，无需再次邀请。',
    '已登记，待对方登录激活',
    { type: 'warning', confirmButtonText: '知道了' }
  )
}

function openChangeRole(row) {
  current.value = row
  newRoleCode.value = row.roleCode
  roleVisible.value = true
}

async function submitRole() {
  if (!newRoleCode.value) {
    ElMessage.warning('请选择角色')
    return
  }
  if (newRoleCode.value === current.value.roleCode) {
    ElMessage.info('角色未变化')
    return
  }
  const target = roleOptions.value.find((r) => r.code === newRoleCode.value)
  await ElMessageBox.confirm(
    `确认把 ${current.value.name} 的角色从「${current.value.roleName}」改为「${target?.name || newRoleCode.value}」？` +
      '改完该成员立即按新权限生效。',
    '修改角色',
    { type: 'warning', confirmButtonText: '确认修改' }
  )
  saving.value = true
  try {
    await updateMemberRole(current.value.id, { roleCode: newRoleCode.value })
    ElMessage.success('已修改，该成员刷新后生效')
    roleVisible.value = false
    await Promise.all([loadMembers(), loadAudit()])
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row, status) {
  const label = status === 2 ? '停用' : '启用'
  const tip = status === 2
    ? `停用后该成员立即被踢下线，且无法再登录企业工作台。确认停用 ${row.name}？`
    : `启用后 ${row.name} 可重新登录企业工作台并按当前角色权限操作。确认启用？`
  await ElMessageBox.confirm(tip, `${label}成员`, { type: 'warning', confirmButtonText: `确认${label}` })
  await updateMemberStatus(row.id, status)
  ElMessage.success(`已${label}`)
  await Promise.all([loadMembers(), loadAudit()])
}

async function remove(row) {
  await ElMessageBox.confirm(
    `确认移除成员 ${row.name}？移除后立即踢下线，需重新邀请才能恢复。`,
    '移除成员',
    { type: 'warning', confirmButtonText: '确认移除' }
  )
  await removeMember(row.id)
  ElMessage.success('已移除')
  await Promise.all([loadMembers(), loadAudit()])
}

async function openDetail(row) {
  detail.value = {}
  detailVisible.value = true
  detail.value = await getMemberDetail(row.id)
}

onMounted(async () => {
  await loadRoles()
  await Promise.all([loadMembers(), loadAudit()])
})
</script>

<style scoped lang="scss">
.header-actions {
  display: flex;
  gap: 8px;
}

.filters {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  flex-wrap: wrap;

  .tips {
    margin-left: auto;
    font-size: 12px;
    color: #8d94a6;
  }
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.ml6 {
  margin-left: 6px;
}

.tiny {
  font-size: 11px;
}

.card-title-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 10px;

  .sub-tip {
    font-size: 11.5px;
    color: #9aa1b1;
  }
}

.card-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 10px;
}

.card-title-row .card-title {
  margin-bottom: 0;
}

.log-flow {
  color: #8d94a6;
}

.option-desc {
  float: right;
  font-size: 11px;
  color: #9aa1b1;
  margin-left: 12px;
}

.perm-block {
  margin-top: 16px;
}

.perm-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.perm-tag {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
</style>

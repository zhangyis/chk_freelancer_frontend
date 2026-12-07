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
        <el-button @click="load">刷新</el-button>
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
          @keyup.enter="load"
        />
        <el-select v-model="query.roleCode" placeholder="全部角色" clearable style="width: 160px">
          <el-option v-for="r in roleOptions" :key="r.code" :label="r.name" :value="r.code" />
        </el-select>
        <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 140px">
          <el-option label="正常" :value="1" />
          <el-option label="已停用" :value="2" />
          <el-option label="已移除" :value="0" />
        </el-select>
        <el-button type="primary" plain @click="load">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
        <span class="tips">共 {{ members.length }} 名成员</span>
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
    </div>

    <!-- 操作记录（成员/角色变更审计，B 端可查） -->
    <div class="page-card">
      <div class="card-title">操作记录</div>
      <el-timeline v-if="auditLogs.length" class="timeline">
        <el-timeline-item
          v-for="log in auditLogs"
          :key="log.id"
          :timestamp="datetime(log.createdTime)"
          :type="timelineType(log.action)"
        >
          <div class="log-title">{{ log.actionDesc }}</div>
          <div class="log-desc">
            {{ log.remark || '—' }}
            <span v-if="log.fromStatus || log.toStatus" class="log-flow">
              （{{ log.fromStatus || '—' }} → {{ log.toStatus || '—' }}）
            </span>
          </div>
          <div class="log-op">操作人：{{ log.operatorName || '—' }}</div>
        </el-timeline-item>
      </el-timeline>
      <el-empty v-else description="暂无操作记录" :image-size="60" />
    </div>

    <!-- 邀请成员 -->
    <el-dialog v-model="inviteVisible" title="邀请成员" width="460px">
      <el-form :model="inviteForm" label-width="80px">
        <el-form-item label="姓名" required>
          <el-input v-model="inviteForm.name" placeholder="成员姓名" maxlength="20" />
        </el-form-item>
        <el-form-item label="手机号" required>
          <el-input v-model="inviteForm.mobile" placeholder="11 位手机号" maxlength="11" />
        </el-form-item>
        <el-form-item label="角色" required>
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

const loading = ref(false)
const saving = ref(false)
const members = ref([])
const roleOptions = ref([])
const auditLogs = ref([])

const query = reactive({ keyword: '', status: '', roleCode: '' })

const inviteVisible = ref(false)
const roleVisible = ref(false)
const detailVisible = ref(false)
const inviteForm = reactive({ name: '', mobile: '', roleCode: '' })
const current = ref({})
const newRoleCode = ref('')
const detail = ref({})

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

async function load() {
  loading.value = true
  try {
    const payload = {
      keyword: query.keyword || undefined,
      status: query.status === '' || query.status === null ? undefined : query.status,
      roleCode: query.roleCode || undefined
    }
    const [list, logs] = await Promise.all([queryMembers(payload), getAuditLogs()])
    members.value = list || []
    auditLogs.value = logs || []
  } finally {
    loading.value = false
  }
}

async function loadRoles() {
  try {
    roleOptions.value = (await getRoleOptions()) || []
  } catch (e) {
    roleOptions.value = []
  }
}

function resetQuery() {
  query.keyword = ''
  query.status = ''
  query.roleCode = ''
  load()
}

function openInvite() {
  Object.assign(inviteForm, { name: '', mobile: '', roleCode: roleOptions.value[0]?.code || '' })
  inviteVisible.value = true
}

async function submitInvite() {
  if (!inviteForm.name || !/^1[3-9]\d{9}$/.test(inviteForm.mobile) || !inviteForm.roleCode) {
    ElMessage.warning('请填写姓名、正确手机号并选择角色')
    return
  }
  saving.value = true
  try {
    await inviteMember(inviteForm)
    ElMessage.success('已发送邀请')
    inviteVisible.value = false
    load()
  } finally {
    saving.value = false
  }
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
  saving.value = true
  try {
    await updateMemberRole(current.value.id, { roleCode: newRoleCode.value })
    ElMessage.success('已修改，该成员刷新后生效')
    roleVisible.value = false
    load()
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row, status) {
  const label = status === 2 ? '停用' : '启用'
  if (status === 2) {
    await ElMessageBox.confirm(
      `停用后该成员立即被踢下线，且无法再登录企业工作台。确认停用 ${row.name}？`,
      '停用成员',
      { type: 'warning' }
    )
  }
  await updateMemberStatus(row.id, status)
  ElMessage.success(`已${label}`)
  load()
}

async function remove(row) {
  await ElMessageBox.confirm(`确认移除成员 ${row.name}？移除后需重新邀请才能恢复。`, '移除成员', {
    type: 'warning'
  })
  await removeMember(row.id)
  ElMessage.success('已移除')
  load()
}

async function openDetail(row) {
  detail.value = {}
  detailVisible.value = true
  detail.value = await getMemberDetail(row.id)
}

onMounted(async () => {
  await loadRoles()
  await load()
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

.ml6 {
  margin-left: 6px;
}

.tiny {
  font-size: 11px;
}

.card-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 10px;
}

.timeline {
  padding-left: 4px;
  max-height: 360px;
  overflow-y: auto;
}

.log-title {
  font-size: 13px;
  font-weight: 500;
}

.log-desc {
  font-size: 12px;
  color: #6b7280;
  margin-top: 2px;
}

.log-flow {
  color: #8d94a6;
}

.log-op {
  font-size: 11px;
  color: #b6bccb;
  margin-top: 2px;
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

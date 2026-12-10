<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">角色与权限</div>
        <div class="sub">
          权限点以后端 AdminPerm 为准，角色可自定义；改角色会踢掉在用账号的在线态，重新登录即按新权限生效
        </div>
      </div>
    </div>

    <div class="page-card">
      <el-tabs v-model="tab" @tab-change="onTabChange">
        <el-tab-pane label="管理员账号" name="admin" />
        <el-tab-pane label="角色与权限点" name="role" />
      </el-tabs>

      <!-- ------------------------- 管理员账号 ------------------------- -->
      <template v-if="tab === 'admin'">
        <el-form inline class="filter">
          <el-form-item label="关键字">
            <el-input
              v-model="adminQuery.keyword"
              placeholder="手机号 / 姓名"
              clearable
              style="width: 200px"
              @keyup.enter="searchAdmin(1)"
              @clear="searchAdmin(1)"
            />
          </el-form-item>
          <el-form-item label="角色">
            <el-select v-model="adminQuery.roleCode" placeholder="全部" clearable style="width: 160px" @change="searchAdmin(1)">
              <el-option v-for="r in roles" :key="r.roleCode" :label="r.roleName" :value="r.roleCode" />
            </el-select>
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="adminQuery.status" placeholder="全部" clearable style="width: 120px" @change="searchAdmin(1)">
              <el-option label="正常" :value="1" />
              <el-option label="停用" :value="0" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="searchAdmin(1)">查询</el-button>
            <el-button @click="resetAdmin">重置</el-button>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" plain @click="openCreateAdmin">新增管理员</el-button>
          </el-form-item>
        </el-form>

        <el-table v-loading="adminLoading" :data="admins" border stripe>
          <el-table-column prop="id" label="账号 ID" width="180" class-name="mono" />
          <el-table-column label="姓名 / 手机号" min-width="170">
            <template #default="{ row }">
              <div>
                {{ row.name || '-' }}
                <el-tag v-if="row.self" size="small" effect="plain" type="success">本人</el-tag>
              </div>
              <div class="sub-text mono">{{ row.mobile || '-' }}</div>
            </template>
          </el-table-column>
          <el-table-column label="角色" width="150">
            <template #default="{ row }">
              <el-tag size="small" effect="plain">{{ row.roleName || row.roleCode }}</el-tag>
              <div class="sub-text mono">{{ row.roleCode }}</div>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'info'" effect="plain">
                {{ row.status === 1 ? '正常' : '停用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="最近登录" width="150">
            <template #default="{ row }">{{ datetime(row.lastLoginTime) }}</template>
          </el-table-column>
          <el-table-column label="创建时间" width="150">
            <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="230" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" :disabled="row.self" @click="openChangeRole(row)">改角色</el-button>
              <el-button link type="primary" @click="openResetPassword(row)">重置密码</el-button>
              <el-button
                link
                :type="row.status === 1 ? 'danger' : 'success'"
                :disabled="row.self"
                @click="toggleAdminStatus(row)"
              >
                {{ row.status === 1 ? '停用' : '启用' }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="pager">
          <el-pagination
            v-model:current-page="adminQuery.pageNum"
            v-model:page-size="adminQuery.pageSize"
            :total="adminTotal"
            :page-sizes="[10, 20, 50]"
            layout="total, sizes, prev, pager, next, jumper"
            @current-change="loadAdmins"
            @size-change="searchAdmin(1)"
          />
        </div>
      </template>

      <!-- ------------------------ 角色与权限点 ------------------------ -->
      <template v-else>
        <div class="filter">
          <el-button type="primary" plain @click="openCreateRole">新增角色</el-button>
          <span class="hint">内置角色 ADMIN 拥有全部权限点、不可删除；其他角色按勾选生效</span>
        </div>

        <el-table v-loading="roleLoading" :data="roles" border stripe>
          <el-table-column label="角色" min-width="170">
            <template #default="{ row }">
              <div>
                {{ row.roleName }}
                <el-tag v-if="row.builtin === 1" size="small" effect="plain" type="warning">内置</el-tag>
              </div>
              <div class="sub-text mono">{{ row.roleCode }}</div>
            </template>
          </el-table-column>
          <el-table-column label="权限点" min-width="260">
            <template #default="{ row }">
              <span v-if="!row.perms || !row.perms.length" class="sub-text">无业务权限（仅可登录）</span>
              <el-tag v-for="p in row.perms || []" :key="p" size="small" effect="plain" class="perm-tag">
                {{ permName(p) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="在用账号" width="110" align="center">
            <template #default="{ row }">
              <el-tag :type="row.accountCount > 0 ? 'primary' : 'info'" effect="plain">{{ row.accountCount || 0 }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'info'" effect="plain">
                {{ row.status === 1 ? '启用' : '停用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="remark" label="说明" min-width="180" show-overflow-tooltip />
          <el-table-column label="操作" width="150" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEditRole(row)">编辑</el-button>
              <el-button link type="danger" :disabled="row.builtin === 1" @click="removeRole(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </template>
    </div>

    <!-- 新增/编辑角色 -->
    <el-dialog v-model="roleDialog" :title="roleForm.id ? '编辑角色' : '新增角色'" width="720px">
      <el-form :model="roleForm" label-width="90px">
        <el-form-item label="角色编码">
          <el-input
            v-model="roleForm.roleCode"
            :disabled="!!roleForm.id && roleForm.builtin === 1"
            placeholder="大写字母开头，如 REVIEWER"
            style="width: 260px"
          />
          <span class="hint">编码创建后尽量不改：改编码会同步更新在用账号</span>
        </el-form-item>
        <el-form-item label="角色名称">
          <el-input v-model="roleForm.roleName" placeholder="如：审核专员" style="width: 260px" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="roleForm.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
          <span v-if="roleForm.roleCode === 'ADMIN'" class="hint">内置 ADMIN 必须保持启用</span>
        </el-form-item>
        <el-form-item label="权限点">
          <div class="perm-box">
            <div v-for="group in permGroups" :key="group.name" class="perm-group">
              <div class="group-head">
                <el-checkbox
                  :model-value="groupAllChecked(group)"
                  :indeterminate="groupIndeterminate(group)"
                  @change="(v) => toggleGroup(group, v)"
                >
                  {{ group.name }}
                </el-checkbox>
              </div>
              <div class="group-body">
                <el-checkbox
                  v-for="p in group.items"
                  :key="p.code"
                  v-model="roleForm.perms"
                  :label="p.code"
                >
                  {{ p.name }}
                </el-checkbox>
              </div>
            </div>
          </div>
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="roleForm.remark" type="textarea" :rows="2" maxlength="255" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="roleDialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitRole">保存</el-button>
      </template>
    </el-dialog>

    <!-- 新增管理员 -->
    <el-dialog v-model="adminDialog" title="新增管理员" width="480px">
      <el-form :model="adminForm" label-width="90px">
        <el-form-item label="登录手机号">
          <el-input v-model="adminForm.mobile" maxlength="11" placeholder="11 位手机号，登录用" />
        </el-form-item>
        <el-form-item label="姓名">
          <el-input v-model="adminForm.name" maxlength="50" />
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="adminForm.roleCode" placeholder="请选择角色" style="width: 100%">
            <el-option v-for="r in enabledRoles" :key="r.roleCode" :label="r.roleName" :value="r.roleCode" />
          </el-select>
        </el-form-item>
        <el-form-item label="初始密码">
          <el-input v-model="adminForm.password" type="password" show-password placeholder="6~32 位" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adminDialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitAdmin">创建</el-button>
      </template>
    </el-dialog>

    <!-- 改角色 -->
    <el-dialog v-model="changeRoleDialog" title="调整角色" width="420px">
      <el-form label-width="80px">
        <el-form-item label="账号">
          <span>{{ currentAdmin.name }}（{{ currentAdmin.mobile }}）</span>
        </el-form-item>
        <el-form-item label="新角色">
          <el-select v-model="newRoleCode" placeholder="请选择角色" style="width: 100%">
            <el-option v-for="r in enabledRoles" :key="r.roleCode" :label="r.roleName" :value="r.roleCode" />
          </el-select>
          <div class="sub-text">改角色后该账号会被踢下线，需要重新登录</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="changeRoleDialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitChangeRole">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  adminChangeRole,
  adminChangeStatus,
  adminCreate,
  adminPage,
  adminResetPassword,
  adminRoleOptions,
  deleteRole,
  permCatalog,
  roleList,
  saveRole
} from '@/features/system/api'
import { datetime } from '@/utils/format'

const tab = ref('admin')

/* ------------------------------ 角色状态 ------------------------------ */
const roles = ref([])
const permItems = ref([])
const roleLoading = ref(false)
const roleDialog = ref(false)
const saving = ref(false)
const roleForm = reactive({ id: null, roleCode: '', roleName: '', perms: [], remark: '', status: 1, builtin: 0 })

const enabledRoles = computed(() => roles.value.filter((r) => r.status === 1))

/** 权限点按分组聚合，勾选时整组切换 */
const permGroups = computed(() => {
  const map = new Map()
  permItems.value.forEach((p) => {
    if (!map.has(p.group)) map.set(p.group, { name: p.group, items: [] })
    map.get(p.group).items.push(p)
  })
  return Array.from(map.values())
})

const permNameMap = computed(() => {
  const map = {}
  permItems.value.forEach((p) => {
    map[p.code] = p.name
  })
  return map
})

const permName = (code) => permNameMap.value[code] || code

function groupAllChecked(group) {
  return group.items.every((p) => roleForm.perms.includes(p.code))
}

function groupIndeterminate(group) {
  const hit = group.items.filter((p) => roleForm.perms.includes(p.code)).length
  return hit > 0 && hit < group.items.length
}

function toggleGroup(group, checked) {
  const codes = group.items.map((p) => p.code)
  roleForm.perms = checked
    ? Array.from(new Set([...roleForm.perms, ...codes]))
    : roleForm.perms.filter((c) => !codes.includes(c))
}

async function loadRoles() {
  roleLoading.value = true
  try {
    roles.value = (await roleList()) || []
  } catch (e) {
    roles.value = []
  } finally {
    roleLoading.value = false
  }
}

async function loadPerms() {
  try {
    permItems.value = (await permCatalog()) || []
  } catch (e) {
    permItems.value = []
  }
}

function openCreateRole() {
  Object.assign(roleForm, { id: null, roleCode: '', roleName: '', perms: [], remark: '', status: 1, builtin: 0 })
  roleDialog.value = true
}

function openEditRole(row) {
  Object.assign(roleForm, {
    id: row.id,
    roleCode: row.roleCode,
    roleName: row.roleName,
    perms: [...(row.perms || [])],
    remark: row.remark || '',
    status: row.status,
    builtin: row.builtin || 0
  })
  roleDialog.value = true
}

async function submitRole() {
  if (!roleForm.roleCode.trim()) return ElMessage.warning('请填写角色编码')
  if (!/^[A-Z][A-Z0-9_]{1,31}$/.test(roleForm.roleCode.trim())) {
    return ElMessage.warning('角色编码需 2~32 位大写字母/数字/下划线，且以字母开头')
  }
  if (!roleForm.roleName.trim()) return ElMessage.warning('请填写角色名称')
  saving.value = true
  try {
    await saveRole({
      id: roleForm.id,
      roleCode: roleForm.roleCode.trim().toUpperCase(),
      roleName: roleForm.roleName.trim(),
      perms: roleForm.perms,
      remark: roleForm.remark,
      status: roleForm.status
    })
    ElMessage.success('角色已保存')
    roleDialog.value = false
    await loadRoles()
  } catch (e) {
    // 拦截器已提示
  } finally {
    saving.value = false
  }
}

async function removeRole(row) {
  try {
    await ElMessageBox.confirm(
      `确认删除角色「${row.roleName}」？仍有 ${row.accountCount || 0} 个账号在用时不允许删除。`,
      '删除角色',
      { type: 'warning', confirmButtonText: '确认删除' }
    )
  } catch (e) {
    return
  }
  try {
    await deleteRole(row.id)
    ElMessage.success('已删除')
    loadRoles()
  } catch (e) {
    // 拦截器已提示
  }
}

/* ---------------------------- 管理员账号状态 ---------------------------- */
const admins = ref([])
const adminTotal = ref(0)
const adminLoading = ref(false)
const adminQuery = reactive({ keyword: '', roleCode: '', status: null, pageNum: 1, pageSize: 10 })

const adminDialog = ref(false)
const adminForm = reactive({ mobile: '', name: '', roleCode: '', password: '' })

const changeRoleDialog = ref(false)
const currentAdmin = ref({})
const newRoleCode = ref('')

async function loadAdmins() {
  adminLoading.value = true
  try {
    const res = await adminPage({ ...adminQuery })
    admins.value = res.list || []
    adminTotal.value = res.total || 0
  } catch (e) {
    admins.value = []
    adminTotal.value = 0
  } finally {
    adminLoading.value = false
  }
}

function searchAdmin(pageNum = 1) {
  adminQuery.pageNum = pageNum
  loadAdmins()
}

function resetAdmin() {
  adminQuery.keyword = ''
  adminQuery.roleCode = ''
  adminQuery.status = null
  searchAdmin(1)
}

function openCreateAdmin() {
  Object.assign(adminForm, { mobile: '', name: '', roleCode: '', password: '' })
  adminDialog.value = true
}

async function submitAdmin() {
  if (!/^1[3-9]\d{9}$/.test(adminForm.mobile)) return ElMessage.warning('请填写正确的 11 位手机号')
  if (!adminForm.name.trim()) return ElMessage.warning('请填写姓名')
  if (!adminForm.roleCode) return ElMessage.warning('请选择角色')
  if (!adminForm.password || adminForm.password.length < 6) return ElMessage.warning('初始密码至少 6 位')
  saving.value = true
  try {
    await adminCreate({
      mobile: adminForm.mobile.trim(),
      name: adminForm.name.trim(),
      roleCode: adminForm.roleCode,
      password: adminForm.password
    })
    ElMessage.success('管理员已创建，请把账号密码线下告知本人')
    adminDialog.value = false
    loadAdmins()
    loadRoles()
  } catch (e) {
    // 拦截器已提示
  } finally {
    saving.value = false
  }
}

function openChangeRole(row) {
  currentAdmin.value = row
  newRoleCode.value = row.roleCode
  changeRoleDialog.value = true
}

async function submitChangeRole() {
  if (!newRoleCode.value) return ElMessage.warning('请选择角色')
  if (newRoleCode.value === currentAdmin.value.roleCode) {
    changeRoleDialog.value = false
    return
  }
  saving.value = true
  try {
    await adminChangeRole({ accountId: currentAdmin.value.id, roleCode: newRoleCode.value })
    ElMessage.success('角色已调整，该账号需重新登录')
    changeRoleDialog.value = false
    loadAdmins()
    loadRoles()
  } catch (e) {
    // 拦截器已提示
  } finally {
    saving.value = false
  }
}

async function openResetPassword(row) {
  let password = ''
  try {
    const res = await ElMessageBox.prompt(
      `为「${row.name || row.mobile}」设置新密码（6~32 位）。重置后该账号会被踢下线。`,
      '重置密码',
      {
        type: 'warning',
        inputType: 'password',
        inputValidator: (v) => (v && v.length >= 6 ? true : '密码至少 6 位'),
        confirmButtonText: '确认重置'
      }
    )
    password = res.value
  } catch (e) {
    return
  }
  try {
    await adminResetPassword({ accountId: row.id, password })
    ElMessage.success('密码已重置，请线下告知本人')
  } catch (e) {
    // 拦截器已提示
  }
}

async function toggleAdminStatus(row) {
  const disable = row.status === 1
  let reason = ''
  if (disable) {
    try {
      const res = await ElMessageBox.prompt('停用后该管理员立即被踢下线且无法登录。请填写原因：', '停用管理员', {
        type: 'warning',
        inputValidator: (v) => (v && v.trim().length >= 2 ? true : '请至少填写 2 个字'),
        confirmButtonText: '确认停用'
      })
      reason = res.value
    } catch (e) {
      return
    }
  } else {
    try {
      await ElMessageBox.confirm('确认启用该管理员？', '启用管理员', { type: 'warning' })
    } catch (e) {
      return
    }
  }
  try {
    await adminChangeStatus({ accountId: row.id, status: disable ? 0 : 1, reason })
    ElMessage.success(disable ? '已停用' : '已启用')
    loadAdmins()
  } catch (e) {
    // 拦截器已提示
  }
}

async function onTabChange(name) {
  if (name === 'role') {
    await loadRoles()
    if (!permItems.value.length) loadPerms()
  } else {
    loadAdmins()
  }
}

onMounted(async () => {
  await loadRoles()
  await loadPerms()
  loadAdmins()
})
</script>

<style scoped>
.sub-text {
  font-size: 12px;
  color: #909399;
  line-height: 1.4;
}

.hint {
  margin-left: 12px;
  font-size: 12px;
  color: #909399;
}

.perm-tag {
  margin: 0 6px 6px 0;
}

.perm-box {
  width: 100%;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  padding: 8px 12px;
  max-height: 320px;
  overflow: auto;
}

.perm-group {
  padding: 6px 0;
  border-bottom: 1px dashed var(--el-border-color-lighter);

  &:last-child {
    border-bottom: none;
  }
}

.group-head {
  font-weight: 600;
}

.group-body {
  padding-left: 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
}

.filter {
  margin: 12px 0 4px;
}
</style>

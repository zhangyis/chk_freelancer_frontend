<template>
  <div class="page" v-loading="loading">
    <div class="page-header">
      <div>
        <div class="title">角色权限</div>
        <div class="sub">
          权限点与菜单/按钮一一对应：勾选即授权。主账号恒为全部权限；内置模板不可删除，可复制后自定义
        </div>
      </div>
      <div class="header-actions">
        <el-button @click="load">刷新</el-button>
        <el-button type="primary" v-perm="'role.manage'" @click="openCreate">新建角色</el-button>
      </div>
    </div>

    <div class="page-card">
      <el-table :data="roles" size="default" row-key="code">
        <el-table-column label="角色" min-width="170">
          <template #default="{ row }">
            <span class="role-name">{{ row.name }}</span>
            <el-tag v-if="row.owner" size="small" type="danger" effect="plain" class="ml6">主账号</el-tag>
            <el-tag v-else-if="row.builtin" size="small" type="warning" effect="plain" class="ml6">内置模板</el-tag>
            <el-tag v-else size="small" type="success" effect="plain" class="ml6">自定义</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="code" label="角色编码" width="150">
          <template #default="{ row }"><span class="mono">{{ row.code }}</span></template>
        </el-table-column>
        <el-table-column label="权限点" width="100">
          <template #default="{ row }">{{ row.perms.length }} 个</template>
        </el-table-column>
        <el-table-column label="成员数" width="90">
          <template #default="{ row }">{{ row.memberCount }}</template>
        </el-table-column>
        <el-table-column prop="remark" label="说明" min-width="220" show-overflow-tooltip />
        <el-table-column label="操作" width="220" align="right">
          <template #default="{ row }">
            <el-button link type="primary" v-perm="'role.manage'" :disabled="!row.editable" @click="openEdit(row)">
              编辑权限
            </el-button>
            <el-button link type="primary" v-perm="'role.manage'" @click="openCopy(row)">复制</el-button>
            <el-button
              link
              type="danger"
              v-perm="'role.manage'"
              :disabled="!row.deletable"
              @click="remove(row)"
            >删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无角色" :image-size="70" />
        </template>
      </el-table>
      <div class="foot-tip">
        删除按钮置灰原因：内置模板不可删除；自定义角色仍有成员在用时需先改成员角色。
      </div>
    </div>

    <!-- 新建/编辑角色 -->
    <el-dialog
      v-model="editVisible"
      :title="form.id ? '编辑角色权限' : '新建角色'"
      width="640px"
      top="6vh"
    >
      <el-form :model="form" label-width="90px">
        <el-form-item label="角色名称" required>
          <el-input v-model="form.name" :disabled="form.builtin" maxlength="20" placeholder="如：剪辑组长" />
          <div v-if="form.builtin" class="form-tip">内置模板名称固定，复制后可自由命名</div>
        </el-form-item>
        <el-form-item label="角色说明">
          <el-input v-model="form.remark" maxlength="60" placeholder="一句话说明该角色能做什么" />
        </el-form-item>
        <el-form-item label="权限点">
          <div class="perm-panel">
            <div class="perm-toolbar">
              <el-button size="small" @click="checkAll(true)">全选</el-button>
              <el-button size="small" @click="checkAll(false)">清空</el-button>
              <span class="perm-count">已选 {{ checkedCount }} 个</span>
            </div>
            <el-tree
              ref="treeRef"
              :data="permTreeData"
              node-key="code"
              show-checkbox
              default-expand-all
              :props="{ label: 'name', children: 'children' }"
              class="perm-tree"
              @check="onCheck"
            >
              <template #default="{ data }">
                <span class="tree-node">
                  <span class="tree-label">{{ data.name }}</span>
                  <span v-if="data.code && !data.code.startsWith('group.')" class="tree-code">{{ data.code }}</span>
                  <span v-if="data.desc" class="tree-desc">{{ data.desc }}</span>
                </span>
              </template>
            </el-tree>
          </div>
        </el-form-item>
      </el-form>
      <el-alert v-if="form.id" type="warning" :closable="false" show-icon>
        <template #title>保存后该角色下所有成员立即按新权限生效（刷新页面即可看到菜单/按钮变化）</template>
      </el-alert>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>

    <!-- 复制角色 -->
    <el-dialog v-model="copyVisible" title="复制角色" width="420px">
      <el-form label-width="90px">
        <el-form-item label="来源角色">
          <el-input :model-value="copySource.name" disabled />
        </el-form-item>
        <el-form-item label="新角色名称" required>
          <el-input v-model="copyName" maxlength="20" placeholder="如：发布员（实习）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="copyVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitCopy">复制</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { queryRoles, saveRole, deleteRole, copyRole, getPermTree } from '@/features/enterprise/api'

const loading = ref(false)
const saving = ref(false)
const roles = ref([])
const permTreeData = ref([])
const treeRef = ref(null)

const editVisible = ref(false)
const copyVisible = ref(false)
const form = reactive({ id: null, name: '', remark: '', builtin: false, perms: [] })
const copySource = ref({})
const copyName = ref('')
const checkedCount = ref(0)

const leafCodes = computed(() => {
  const codes = []
  permTreeData.value.forEach((group) => {
    ;(group.children || []).forEach((point) => codes.push(point.code))
  })
  return codes
})

async function load() {
  loading.value = true
  try {
    roles.value = (await queryRoles()) || []
  } finally {
    loading.value = false
  }
}

async function loadTree() {
  if (permTreeData.value.length) return
  permTreeData.value = (await getPermTree()) || []
}

async function openCreate() {
  await loadTree()
  Object.assign(form, { id: null, name: '', remark: '', builtin: false, perms: [] })
  editVisible.value = true
  await nextTick()
  treeRef.value?.setCheckedKeys([])
  checkedCount.value = 0
}

async function openEdit(row) {
  await loadTree()
  Object.assign(form, { id: row.id, name: row.name, remark: row.remark || '', builtin: row.builtin, perms: row.perms || [] })
  editVisible.value = true
  await nextTick()
  treeRef.value?.setCheckedKeys(form.perms)
  checkedCount.value = form.perms.length
}

function onCheck() {
  checkedCount.value = treeRef.value ? treeRef.value.getCheckedNodes(true).length : 0
}

function checkAll(checked) {
  treeRef.value?.setCheckedKeys(checked ? leafCodes.value : [])
  checkedCount.value = checked ? leafCodes.value.length : 0
}

function currentPerms() {
  if (!treeRef.value) return []
  return treeRef.value.getCheckedNodes(true).map((node) => node.code)
}

async function submit() {
  if (!form.name) {
    ElMessage.warning('请输入角色名称')
    return
  }
  const perms = currentPerms()
  if (!perms.length) {
    ElMessage.warning('至少勾选一个权限点')
    return
  }
  saving.value = true
  try {
    await saveRole({ id: form.id, name: form.name, remark: form.remark, perms })
    ElMessage.success(form.id ? '已保存，成员刷新后生效' : '已创建')
    editVisible.value = false
    load()
  } finally {
    saving.value = false
  }
}

function openCopy(row) {
  copySource.value = row
  copyName.value = `${row.name}副本`
  copyVisible.value = true
}

async function submitCopy() {
  if (!copyName.value) {
    ElMessage.warning('请输入新角色名称')
    return
  }
  saving.value = true
  try {
    await copyRole({ id: copySource.value.id, name: copyName.value })
    ElMessage.success('已复制，可在列表里继续编辑权限')
    copyVisible.value = false
    load()
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  await ElMessageBox.confirm(`确认删除角色「${row.name}」？删除后不可恢复。`, '删除角色', { type: 'warning' })
  await deleteRole(row.id)
  ElMessage.success('已删除')
  load()
}

onMounted(load)
</script>

<style scoped lang="scss">
.header-actions {
  display: flex;
  gap: 8px;
}

.role-name {
  font-weight: 500;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #6b7280;
}

.ml6 {
  margin-left: 6px;
}

.foot-tip {
  margin-top: 10px;
  font-size: 11.5px;
  color: #9aa1b1;
}

.form-tip {
  font-size: 11.5px;
  color: #9aa1b1;
  margin-top: 2px;
}

.perm-panel {
  width: 100%;
  border: 1px solid #e7e8ee;
  border-radius: 8px;
  padding: 8px 10px;
  max-height: 420px;
  overflow-y: auto;
  background: #fbfbfd;
}

.perm-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px dashed #e7e8ee;
  margin-bottom: 6px;

  .perm-count {
    margin-left: auto;
    font-size: 12px;
    color: #6b7280;
  }
}

.perm-tree {
  background: transparent;

  :deep(.el-tree-node__content) {
    height: 30px;
  }
}

.tree-node {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
}

.tree-label {
  color: #1f2430;
}

.tree-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: #6c5ce7;
  background: #f1efff;
  border-radius: 4px;
  padding: 0 5px;
}

.tree-desc {
  font-size: 11px;
  color: #9aa1b1;
}
</style>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">数据字典</div>
        <div class="sub">一类字典一张表（题材 / 画风 / 平台 / 擅长标签 / 问题类型）· 业务端下拉全部走接口取数</div>
      </div>
      <el-button type="primary" @click="openCreate">新增字典项</el-button>
    </div>

    <div class="page-card">
      <el-tabs v-model="activeType" @tab-change="load">
        <el-tab-pane v-for="t in types" :key="t.value" :label="t.label" :name="t.value" />
      </el-tabs>

      <el-form inline class="filter">
        <el-form-item label="关键字">
          <el-input
            v-model="keyword"
            placeholder="码值 / 名称"
            clearable
            style="width: 220px"
            @keyup.enter="load"
            @clear="load"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="load">查询</el-button>
        </el-form-item>
      </el-form>

      <el-table v-loading="loading" :data="rows" border stripe>
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column prop="code" label="字典码" min-width="180" class-name="mono" />
        <el-table-column prop="name" label="显示名称" min-width="180" />
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag :type="row.enabled === 1 ? 'success' : 'info'" effect="plain">
              {{ row.enabled === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link :type="row.enabled === 1 ? 'warning' : 'success'" @click="toggle(row)">
              {{ row.enabled === 1 ? '停用' : '启用' }}
            </el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="dialog" :title="editing ? '编辑字典项' : '新增字典项'" width="480px">
      <el-form :model="form" label-width="90px">
        <el-form-item label="字典类型">
          <el-input :model-value="typeLabel(form.type)" disabled />
        </el-form-item>
        <el-form-item label="字典码">
          <el-input v-model="form.code" :disabled="editing" placeholder="与显示名称一致（兼容存量数据）" />
        </el-form-item>
        <el-form-item label="显示名称">
          <el-input v-model="form.name" placeholder="前端下拉展示文案" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" :max="9999" controls-position="right" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.enabled" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { dictList, createDict, updateDict, deleteDict, getCfgMeta } from '@/features/cfg/api'

const types = ref([])
const activeType = ref('THEME')
const keyword = ref('')
const rows = ref([])
const loading = ref(false)
const saving = ref(false)
const dialog = ref(false)
const editing = ref(false)
const form = ref({ type: 'THEME', id: null, code: '', name: '', sort: 0, enabled: 1 })

const typeLabel = (value) => types.value.find((t) => t.value === value)?.label || value

async function initMeta() {
  try {
    const meta = await getCfgMeta()
    types.value = meta?.dictTypes || []
    if (types.value.length) activeType.value = types.value[0].value
  } catch (e) {
    types.value = [
      { value: 'THEME', label: '题材' },
      { value: 'STYLE', label: '画风' },
      { value: 'PLATFORM', label: '投放平台' },
      { value: 'SKILL_TAG', label: '擅长标签' },
      { value: 'PROBLEM_TYPE', label: '问题类型' }
    ]
  }
}

async function load() {
  loading.value = true
  try {
    rows.value = (await dictList({ type: activeType.value, keyword: keyword.value })) || []
  } catch (e) {
    rows.value = []
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editing.value = false
  form.value = { type: activeType.value, id: null, code: '', name: '', sort: 0, enabled: 1 }
  dialog.value = true
}

function openEdit(row) {
  editing.value = true
  form.value = { type: row.type, id: row.id, code: row.code, name: row.name, sort: row.sort, enabled: row.enabled }
  dialog.value = true
}

async function submit() {
  if (!form.value.name) return ElMessage.warning('请填写显示名称')
  if (!editing.value && !form.value.code) return ElMessage.warning('请填写字典码')
  saving.value = true
  try {
    if (editing.value) {
      await updateDict({
        type: form.value.type,
        id: form.value.id,
        name: form.value.name,
        sort: form.value.sort,
        enabled: form.value.enabled
      })
    } else {
      await createDict({
        type: activeType.value,
        code: form.value.code,
        name: form.value.name,
        sort: form.value.sort,
        enabled: form.value.enabled
      })
    }
    ElMessage.success('已保存，字典缓存已刷新')
    dialog.value = false
    load()
  } finally {
    saving.value = false
  }
}

async function toggle(row) {
  await updateDict({ type: row.type, id: row.id, name: row.name, sort: row.sort, enabled: row.enabled === 1 ? 0 : 1 })
  ElMessage.success(row.enabled === 1 ? '已停用' : '已启用')
  load()
}

async function remove(row) {
  await ElMessageBox.confirm(
    `删除后存量业务数据里的「${row.name}」会变成无字典项的历史值，建议优先停用。确认删除？`,
    '删除字典项',
    { type: 'warning' }
  )
  await deleteDict({ type: row.type, id: row.id })
  ElMessage.success('已删除')
  load()
}

onMounted(async () => {
  await initMeta()
  load()
})
</script>

<style scoped>
.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
}
.title {
  font-size: 18px;
  font-weight: 600;
}
.sub {
  margin-top: 4px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.filter {
  margin: 12px 0 4px;
}
</style>

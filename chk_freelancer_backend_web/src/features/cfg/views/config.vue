<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">系统配置</div>
        <div class="sub">业务参数落库（cfg_pricing / cfg_trade_rule / cfg_upload_rule）· 保存后服务端立即刷新缓存</div>
      </div>
      <el-button type="primary" @click="openCreate">新增配置项</el-button>
    </div>

    <div class="page-card">
      <el-tabs v-model="activeTable" @tab-change="load">
        <el-tab-pane v-for="t in tables" :key="t.value" :label="t.label" :name="t.value" />
      </el-tabs>

      <el-form inline class="filter">
        <el-form-item label="关键字">
          <el-input
            v-model="keyword"
            placeholder="配置键 / 说明"
            clearable
            style="width: 240px"
            @keyup.enter="load"
            @clear="load"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="load">查询</el-button>
        </el-form-item>
      </el-form>

      <el-table v-loading="loading" :data="rows" border stripe>
        <el-table-column prop="configKey" label="配置键" min-width="230" class-name="mono" />
        <el-table-column prop="configValue" label="配置值" width="140" class-name="mono" />
        <el-table-column prop="remark" label="业务说明" min-width="260" show-overflow-tooltip />
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="dialog" :title="editing ? '编辑配置项' : '新增配置项'" width="520px">
      <el-form :model="form" label-width="90px">
        <el-form-item label="配置表">
          <el-input :model-value="tableLabel(form.table)" disabled />
        </el-form-item>
        <el-form-item label="配置键">
          <el-input v-model="form.configKey" :disabled="editing" placeholder="小写点分，如 price.audit.hours" />
        </el-form-item>
        <el-form-item label="配置值">
          <el-input v-model="form.configValue" placeholder="纯数字/小数/字符串" />
        </el-form-item>
        <el-form-item label="业务说明">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="这条配置管什么，改了有什么影响" />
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
import { configList, createConfig, updateConfig, deleteConfig, getCfgMeta } from '@/features/cfg/api'

const tables = ref([])
const activeTable = ref('PRICING')
const keyword = ref('')
const rows = ref([])
const loading = ref(false)
const saving = ref(false)
const dialog = ref(false)
const editing = ref(false)
const form = ref({ table: 'PRICING', configKey: '', configValue: '', remark: '' })

const tableLabel = (value) => tables.value.find((t) => t.value === value)?.label || value

async function initMeta() {
  try {
    const meta = await getCfgMeta()
    tables.value = meta?.configTables || []
    if (tables.value.length) activeTable.value = tables.value[0].value
  } catch (e) {
    tables.value = [
      { value: 'PRICING', label: '计价' },
      { value: 'TRADE_RULE', label: '交易规则' },
      { value: 'UPLOAD_RULE', label: '上传规则' }
    ]
  }
}

async function load() {
  loading.value = true
  try {
    rows.value = (await configList({ table: activeTable.value, keyword: keyword.value })) || []
  } catch (e) {
    rows.value = []
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editing.value = false
  form.value = { table: activeTable.value, configKey: '', configValue: '', remark: '' }
  dialog.value = true
}

function openEdit(row) {
  editing.value = true
  form.value = { table: row.table, configKey: row.configKey, configValue: row.configValue, remark: row.remark }
  dialog.value = true
}

async function submit() {
  const payload = { ...form.value, table: editing.value ? form.value.table : activeTable.value }
  if (!payload.configKey) return ElMessage.warning('请填写配置键')
  if (!payload.configValue) return ElMessage.warning('请填写配置值')
  saving.value = true
  try {
    if (editing.value) await updateConfig(payload)
    else await createConfig(payload)
    ElMessage.success('已保存，服务端缓存已刷新')
    dialog.value = false
    load()
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  await ElMessageBox.confirm(
    `删除后业务侧读取该键会失败，确认删除「${row.configKey}」？`,
    '删除配置项',
    { type: 'warning' }
  )
  await deleteConfig({ table: row.table, configKey: row.configKey })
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

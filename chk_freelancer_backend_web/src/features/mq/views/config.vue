<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">MQ 配置</div>
        <div class="sub">
          队列 / 交换机 / 绑定全部落 mq_config，服务启动按 service_name 查表声明 · 改表即可，无需发版
        </div>
      </div>
      <div>
        <el-button :loading="declaring" @click="doDeclare">重新声明本服务拓扑</el-button>
        <el-button type="primary" @click="openCreate">新增配置</el-button>
      </div>
    </div>

    <div class="page-card declare-card">
      <div class="declare-line">
        <span class="declare-label">本服务</span>
        <span class="mono">{{ declareStatus.serviceName || '-' }}</span>
        <el-tag v-if="declareStatus.available" :type="declareStatus.failed ? 'warning' : 'success'" size="small">
          成功 {{ declareStatus.declared || 0 }} / 共 {{ declareStatus.total || 0 }}
        </el-tag>
        <el-tag v-else type="info" size="small">{{ declareStatus.message || '未执行声明' }}</el-tag>
        <span v-if="declareStatus.finishedAt" class="declare-time">声明时间 {{ declareStatus.finishedAt }}</span>
      </div>
      <div v-if="declareStatus.errors && declareStatus.errors.length" class="declare-errors">
        <div v-for="(err, idx) in declareStatus.errors" :key="idx" class="mono">{{ err }}</div>
      </div>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="服务">
          <el-select v-model="query.serviceName" clearable placeholder="全部" style="width: 230px">
            <el-option v-for="s in services" :key="s.value" :label="s.label" :value="s.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="交换机">
          <el-select v-model="query.exchangeName" clearable placeholder="全部" style="width: 180px">
            <el-option v-for="e in exchanges" :key="e" :label="e" :value="e" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="队列 / 路由键 / 备注"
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

      <div class="table-wrap">
      <el-table v-loading="loading" :data="rows" border stripe>
        <el-table-column prop="serviceName" label="服务" width="190" class-name="mono" />
        <el-table-column label="交换机" min-width="180">
          <template #default="{ row }">
            <div class="mono">{{ row.exchangeName }}</div>
            <div class="cell-sub">{{ row.exchangeType }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="queueName" label="队列" min-width="180" class-name="mono" />
        <el-table-column prop="routingKey" label="路由键" min-width="140" class-name="mono" />
        <el-table-column label="死信" min-width="160">
          <template #default="{ row }">
            <span v-if="row.deadLetterExchange" class="mono">
              {{ row.deadLetterExchange }} / {{ row.deadLetterRoutingKey || '-' }}
            </span>
            <span v-else class="cell-sub">无</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" size="small">
              {{ row.enabled ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="说明" min-width="180" show-overflow-tooltip />
        <el-table-column label="操作" width="190" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="warning" @click="toggle(row)">{{ row.enabled ? '停用' : '启用' }}</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      </div>
    </div>

    <el-dialog v-model="dialog" :title="editing ? '编辑 MQ 配置' : '新增 MQ 配置'" width="640px">
      <el-form :model="form" label-width="110px">
        <el-form-item label="服务">
          <el-select v-model="form.serviceName" placeholder="spring.application.name" style="width: 100%">
            <el-option v-for="s in services" :key="s.value" :label="s.label" :value="s.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="服务类型">
          <el-select v-model="form.type" style="width: 100%">
            <el-option v-for="t in serviceTypes" :key="t.value" :label="t.label" :value="Number(t.value)" />
          </el-select>
        </el-form-item>
        <el-form-item label="交换机名">
          <el-input v-model="form.exchangeName" placeholder="如 fl.interaction" />
        </el-form-item>
        <el-form-item label="交换机类型">
          <el-select v-model="form.exchangeType" style="width: 100%">
            <el-option v-for="t in exchangeTypes" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="队列名">
          <el-input v-model="form.queueName" placeholder="如 q.interaction.persist" />
        </el-form-item>
        <el-form-item label="路由键">
          <el-input v-model="form.routingKey" placeholder="如 work.like" />
        </el-form-item>
        <el-form-item label="死信交换机">
          <el-input v-model="form.deadLetterExchange" placeholder="可空；如 fl.interaction" />
        </el-form-item>
        <el-form-item label="死信路由键">
          <el-input v-model="form.deadLetterRoutingKey" placeholder="可空；如 interaction.dead" />
        </el-form-item>
        <el-form-item label="队列参数">
          <el-input v-model="form.queueArguments" placeholder='可空；JSON 如 {"x-message-ttl":60000}' />
        </el-form-item>
        <el-form-item label="交换机参数">
          <el-input v-model="form.exchangeArguments" placeholder="可空；JSON 或 k=v;k=v" />
        </el-form-item>
        <el-form-item label="持久化">
          <el-switch v-model="form.queueDurable" active-text="队列持久" />
          <el-switch v-model="form.exchangeDurable" active-text="交换机持久" style="margin-left: 16px" />
        </el-form-item>
        <el-form-item label="自动删除">
          <el-switch v-model="form.queueAutoDelete" active-text="队列" />
          <el-switch v-model="form.exchangeAutoDelete" active-text="交换机" style="margin-left: 16px" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="这条队列管什么" />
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
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getMqMeta,
  configList,
  createConfig,
  updateConfig,
  toggleConfig,
  deleteConfig,
  declareTopology
} from '@/features/mq/api'

const services = ref([])
const serviceTypes = ref([])
const exchangeTypes = ref([])
const declareStatus = ref({})
const rows = ref([])
const loading = ref(false)
const saving = ref(false)
const declaring = ref(false)
const dialog = ref(false)
const editing = ref(false)
const query = ref({ serviceName: '', exchangeName: '', keyword: '' })
const form = ref(emptyForm())

const exchanges = computed(() => [...new Set(rows.value.map((r) => r.exchangeName))])

function emptyForm() {
  return {
    id: null,
    type: 1,
    serviceName: '',
    exchangeName: '',
    exchangeType: 'TOPIC',
    queueName: '',
    routingKey: '',
    deadLetterExchange: '',
    deadLetterRoutingKey: '',
    queueArguments: '',
    exchangeArguments: '',
    queueDurable: true,
    queueExclusive: false,
    queueAutoDelete: false,
    exchangeDurable: true,
    exchangeAutoDelete: false,
    enabled: true,
    remark: ''
  }
}

async function initMeta() {
  try {
    const meta = await getMqMeta()
    services.value = meta?.services || []
    serviceTypes.value = meta?.serviceTypes || []
    exchangeTypes.value = meta?.exchangeTypes || []
    declareStatus.value = meta?.declareStatus || {}
    if (!form.value.serviceName && services.value.length) form.value.serviceName = services.value[0].value
  } catch (e) {
    services.value = []
  }
}

async function load() {
  loading.value = true
  try {
    rows.value = (await configList(query.value)) || []
  } catch (e) {
    rows.value = []
  } finally {
    loading.value = false
  }
}

async function doDeclare() {
  declaring.value = true
  try {
    declareStatus.value = (await declareTopology()) || {}
    ElMessage.success(`声明完成：成功 ${declareStatus.value.declared || 0} / 共 ${declareStatus.value.total || 0}`)
  } finally {
    declaring.value = false
  }
}

function openCreate() {
  editing.value = false
  form.value = emptyForm()
  if (services.value.length) form.value.serviceName = services.value[0].value
  dialog.value = true
}

function openEdit(row) {
  editing.value = true
  form.value = { ...emptyForm(), ...row }
  dialog.value = true
}

async function submit() {
  const payload = { ...form.value }
  if (!payload.serviceName) return ElMessage.warning('请选择服务')
  if (!payload.exchangeName) return ElMessage.warning('请填写交换机名')
  if (!payload.queueName) return ElMessage.warning('请填写队列名')
  if (!payload.routingKey) return ElMessage.warning('请填写路由键')
  saving.value = true
  try {
    const tip = editing.value ? await updateConfig(payload) : await createConfig(payload)
    ElMessage.success(tip || '已保存')
    dialog.value = false
    await initMeta()
    load()
  } finally {
    saving.value = false
  }
}

async function toggle(row) {
  const next = !row.enabled
  await ElMessageBox.confirm(
    next
      ? `启用后「${row.serviceName}」启动时会声明该队列，确认启用？`
      : `停用后该行不再被声明；已声明的队列需在 RabbitMQ 管控台人工删除，确认停用「${row.queueName}」？`,
    next ? '启用 MQ 配置' : '停用 MQ 配置',
    { type: 'warning' }
  )
  const tip = await toggleConfig({ id: row.id, enabled: next })
  ElMessage.success(tip || '已更新')
  load()
}

async function remove(row) {
  await ElMessageBox.confirm(
    `删除配置行「${row.queueName} / ${row.routingKey}」？broker 上已声明的队列不会自动删除。`,
    '删除 MQ 配置',
    { type: 'warning' }
  )
  const tip = await deleteConfig({ id: row.id })
  ElMessage.success(tip || '已删除')
  load()
}

onMounted(async () => {
  await initMeta()
  load()
})
</script>

<style scoped>
.page {
  min-width: 0;
  max-width: 100%;
}
.table-wrap {
  width: 100%;
  overflow-x: auto;
}
.page-header {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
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
  margin: 4px 0;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
}
.declare-card {
  margin-bottom: 12px;
}
.declare-line {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}
.declare-label {
  color: var(--el-text-color-secondary);
}
.declare-time {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
.declare-errors {
  margin-top: 8px;
  padding: 8px 10px;
  background: var(--el-color-warning-light-9);
  border-radius: 4px;
  font-size: 12px;
  line-height: 1.6;
}
.cell-sub {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
</style>

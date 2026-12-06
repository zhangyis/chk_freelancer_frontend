<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">MQ 消息记录</div>
        <div class="sub">
          发送前写 mq_message（待消费）· 消费成功回填已消费 · 投递/消费失败可查原因并重发
        </div>
      </div>
      <div class="stat-line">
        <el-tag v-for="s in stats" :key="s.value" size="small" effect="plain" class="stat-tag">{{ s.label }}</el-tag>
        <el-button :loading="loading" @click="load">刷新</el-button>
      </div>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable placeholder="全部" style="width: 140px">
            <el-option v-for="s in statuses" :key="s.value" :label="s.label" :value="Number(s.value)" />
          </el-select>
        </el-form-item>
        <el-form-item label="业务类型">
          <el-select v-model="query.bizType" clearable placeholder="全部" style="width: 150px">
            <el-option v-for="b in bizTypes" :key="b.value" :label="b.label" :value="b.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="服务">
          <el-select v-model="query.serviceName" clearable placeholder="全部" style="width: 220px">
            <el-option v-for="s in services" :key="s.value" :label="s.label" :value="s.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="消息ID / 业务ID / 失败原因"
            clearable
            style="width: 240px"
            @keyup.enter="search()"
            @clear="search()"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search()">查询</el-button>
        </el-form-item>
      </el-form>

      <div class="table-wrap">
      <el-table v-loading="loading" :data="rows" border stripe>
        <el-table-column prop="messageId" label="消息ID" min-width="240" class-name="mono" show-overflow-tooltip />
        <el-table-column prop="bizType" label="业务" width="100" />
        <el-table-column prop="bizId" label="业务ID" width="130" class-name="mono" show-overflow-tooltip />
        <el-table-column label="交换机 / 路由键" min-width="200">
          <template #default="{ row }">
            <div class="mono">{{ row.exchangeName }}</div>
            <div class="cell-sub mono">{{ row.routingKey }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" size="small">{{ row.statusLabel }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="retryCount" label="重试" width="70" />
        <el-table-column prop="serviceName" label="发送方" width="190" class-name="mono" />
        <el-table-column prop="createdTime" label="创建时间" width="170" />
        <el-table-column prop="consumeTime" label="消费时间" width="170" />
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openPayload(row)">消息体</el-button>
            <el-button link type="warning" @click="resend(row)">重发</el-button>
          </template>
        </el-table-column>
      </el-table>
      </div>

      <div class="pager">
        <el-pagination
          v-model:current-page="query.pageNum"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="load"
          @size-change="search()"
        />
      </div>
    </div>

    <el-dialog v-model="payloadDialog" title="消息体 / 失败原因" width="720px">
      <el-descriptions :column="1" border size="small">
        <el-descriptions-item label="消息ID">
          <span class="mono">{{ current.messageId }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="状态">{{ current.statusLabel }}（retry={{ current.retryCount }}）</el-descriptions-item>
        <el-descriptions-item label="失败原因">{{ current.errorMsg || '-' }}</el-descriptions-item>
      </el-descriptions>
      <pre class="payload mono">{{ prettyPayload }}</pre>
      <template #footer>
        <el-button @click="payloadDialog = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getMqMeta, messagePage, messageStats, resendMessage } from '@/features/mq/api'

const services = ref([])
const statuses = ref([])
const bizTypes = ref([])
const stats = ref([])
const rows = ref([])
const total = ref(0)
const loading = ref(false)
const payloadDialog = ref(false)
const current = ref({})
const query = ref({ pageNum: 1, pageSize: 10, status: null, bizType: '', serviceName: '', keyword: '' })

const prettyPayload = computed(() => {
  if (!current.value.payload) return '-'
  try {
    return JSON.stringify(JSON.parse(current.value.payload), null, 2)
  } catch (e) {
    return current.value.payload
  }
})

function statusTagType(status) {
  if (status === 1) return 'success'
  if (status === 2) return 'danger'
  if (status === 3) return 'warning'
  return 'info'
}

async function initMeta() {
  try {
    const meta = await getMqMeta()
    services.value = meta?.services || []
    statuses.value = meta?.statuses || []
    bizTypes.value = meta?.bizTypes || []
  } catch (e) {
    services.value = []
  }
}

async function loadStats() {
  try {
    stats.value = (await messageStats()) || []
  } catch (e) {
    stats.value = []
  }
}

async function load() {
  loading.value = true
  try {
    const res = await messagePage(query.value)
    rows.value = res?.list || []
    total.value = res?.total || 0
  } catch (e) {
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search(pageNum = 1) {
  query.value.pageNum = pageNum
  load()
}

function openPayload(row) {
  current.value = row
  payloadDialog.value = true
}

async function resend(row) {
  await ElMessageBox.confirm(
    `按同一 message_id 重投一次「${row.messageId}」？状态将回到待消费，重试次数 +1。`,
    '重发消息',
    { type: 'warning' }
  )
  const res = await resendMessage({ messageId: row.messageId })
  if (res?.accepted) ElMessage.success('已重投，等待消费')
  else ElMessage.error(res?.error || '重投失败，请查看服务日志')
  load()
  loadStats()
}

onMounted(async () => {
  await initMeta()
  loadStats()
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
}
.stat-line {
  display: flex;
  align-items: center;
  gap: 8px;
}
.stat-tag {
  font-size: 12px;
}
.cell-sub {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
.payload {
  margin-top: 12px;
  max-height: 320px;
  overflow: auto;
  padding: 12px;
  background: var(--el-fill-color-light);
  border-radius: 4px;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>

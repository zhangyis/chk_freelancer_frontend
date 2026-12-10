<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">黑名单</div>
        <div class="sub">
          生效中 {{ options.activeCount || 0 }} 条 · 已解除 {{ options.releasedCount || 0 }} 条｜加入即停用对象（账号停用+档案封禁 /
          企业冻结），到期自动解除并恢复拉黑前状态
        </div>
      </div>
      <el-button type="primary" @click="openAdd">加入黑名单</el-button>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="对象类型">
          <el-select v-model="query.objectType" placeholder="全部" clearable style="width: 140px" @change="search(1)">
            <el-option v-for="o in options.objectTypes || []" :key="o.code" :label="o.label" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 130px" @change="search(1)">
            <el-option v-for="o in options.statuses || []" :key="o.code" :label="o.label" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="对象名称 / 手机号 / 原因"
            clearable
            style="width: 240px"
            @keyup.enter="search(1)"
            @clear="search(1)"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-table v-loading="loading" :data="rows" border stripe>
        <el-table-column prop="id" label="记录 ID" width="185" class-name="mono" />
        <el-table-column label="拉黑对象" min-width="200">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ row.objectTypeText }}</el-tag>
            <span class="obj-name">{{ row.objectName || '-' }}</span>
            <div class="sub-text mono">{{ row.objectId }} · {{ row.mobile || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="reason" label="原因" min-width="200" show-overflow-tooltip />
        <el-table-column label="期限" width="170">
          <template #default="{ row }">
            <div>{{ row.periodText }}</div>
            <div class="sub-text">
              {{ datetime(row.startTime) }} ~ {{ row.endTime ? datetime(row.endTime) : '永久' }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'danger' : 'info'" effect="plain">{{ row.statusText }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作人" width="130">
          <template #default="{ row }">
            <div>{{ row.operatorName || '-' }}</div>
            <div v-if="row.releaseTime" class="sub-text">
              解除 {{ datetime(row.releaseTime) }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-button v-if="row.status === 1" link type="success" @click="remove(row)">移除</el-button>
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

    <!-- 加入黑名单 -->
    <el-dialog v-model="addDialog" title="加入黑名单" width="560px" @closed="onAddClosed">
      <el-form :model="form" label-width="100px">
        <el-form-item label="对象类型">
          <el-radio-group v-model="form.objectType" @change="onTypeChange">
            <el-radio-button label="ACCOUNT">接单方账号</el-radio-button>
            <el-radio-button label="ENTERPRISE">需求方企业</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="查找对象">
          <el-input
            v-model="lookupKeyword"
            :placeholder="form.objectType === 'ACCOUNT' ? '输入手机号 / 昵称' : '输入企业名 / 联系电话 / 信用代码'"
            style="width: 300px"
            @keyup.enter="doLookup"
          />
          <el-button :loading="looking" @click="doLookup">搜索</el-button>
        </el-form-item>
        <el-form-item label="选择对象">
          <el-select v-model="form.objectId" placeholder="先搜索再选择" filterable style="width: 100%">
            <el-option
              v-for="o in candidates.filter((c) => c.objectType === form.objectType)"
              :key="`${o.objectType}-${o.objectId}`"
              :label="`${o.name}（${o.mobile || '-'}）· ${o.statusText}`"
              :value="o.objectId"
            />
          </el-select>
          <div class="sub-text">只显示与所选类型一致的对象；已被拉黑的不会重复出现（服务端二次校验）</div>
        </el-form-item>
        <el-form-item label="拉黑原因">
          <el-select v-model="reasonPreset" placeholder="选择常用原因" clearable style="width: 100%" @change="applyPreset">
            <el-option v-for="r in REASON_PRESETS" :key="r" :label="r" :value="r" />
          </el-select>
          <el-input
            v-model="form.reason"
            type="textarea"
            :rows="2"
            maxlength="500"
            show-word-limit
            placeholder="必填，会写审计日志并展示在详情里"
            style="margin-top: 8px"
          />
        </el-form-item>
        <el-form-item label="期限">
          <el-radio-group v-model="form.days">
            <el-radio-button :label="7">7 天</el-radio-button>
            <el-radio-button :label="30">30 天</el-radio-button>
            <el-radio-button :label="90">90 天</el-radio-button>
            <el-radio-button :label="0">永久</el-radio-button>
          </el-radio-group>
          <div class="sub-text">到期自动解除并恢复拉黑前状态；永久拉黑建议只在严重违规时使用</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addDialog = false">取消</el-button>
        <el-button type="danger" :loading="submitting" @click="submitAdd">确认拉黑</el-button>
      </template>
    </el-dialog>

    <!-- 详情 -->
    <el-drawer v-model="drawer" title="黑名单记录" size="560px">
      <div v-loading="detailLoading" class="drawer-body">
        <template v-if="record.id">
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="记录 ID"><span class="mono">{{ record.id }}</span></el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="record.status === 1 ? 'danger' : 'info'" effect="plain">{{ record.statusText }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="对象类型">{{ record.objectTypeText }}</el-descriptions-item>
            <el-descriptions-item label="对象 ID"><span class="mono">{{ record.objectId }}</span></el-descriptions-item>
            <el-descriptions-item label="对象名称">{{ record.objectName || '-' }}</el-descriptions-item>
            <el-descriptions-item label="手机号">{{ record.mobile || '-' }}</el-descriptions-item>
            <el-descriptions-item label="原因" :span="2">{{ record.reason }}</el-descriptions-item>
            <el-descriptions-item label="期限">{{ record.periodText }}</el-descriptions-item>
            <el-descriptions-item label="对象当前状态">{{ extra.objectCurrentStatus || '-' }}</el-descriptions-item>
            <el-descriptions-item label="开始时间">{{ datetime(record.startTime) }}</el-descriptions-item>
            <el-descriptions-item label="到期时间">{{ record.endTime ? datetime(record.endTime) : '永久' }}</el-descriptions-item>
            <el-descriptions-item label="操作人">{{ record.operatorName || '-' }}</el-descriptions-item>
            <el-descriptions-item label="解除信息">
              {{ record.releaseTime ? `${datetime(record.releaseTime)} · ${record.releaseBy || '-'}` : '-' }}
            </el-descriptions-item>
            <el-descriptions-item v-if="record.releaseReason" label="解除原因" :span="2">
              {{ record.releaseReason }}
            </el-descriptions-item>
          </el-descriptions>

          <div class="block">
            <div class="block-title">同一对象的其他记录</div>
            <el-table v-if="extra.history && extra.history.length" :data="extra.history" border size="small">
              <el-table-column prop="reason" label="原因" min-width="160" show-overflow-tooltip />
              <el-table-column prop="statusText" label="状态" width="90" />
              <el-table-column prop="periodText" label="期限" width="80" />
            </el-table>
            <div v-else class="sub-text">无历史记录</div>
          </div>
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addBlacklist,
  blacklistDetail,
  blacklistOptions,
  pageBlacklist,
  REASON_PRESETS,
  removeBlacklist
} from '@/features/blacklist/api'
import { lookupUser } from '@/features/user/api'
import { datetime } from '@/utils/format'

const rows = ref([])
const total = ref(0)
const loading = ref(false)
const options = ref({ objectTypes: [], statuses: [] })
const query = reactive({ objectType: '', status: '', keyword: '', pageNum: 1, pageSize: 10 })

const addDialog = ref(false)
const submitting = ref(false)
const looking = ref(false)
const lookupKeyword = ref('')
const candidates = ref([])
const reasonPreset = ref('')
const form = reactive({ objectType: 'ACCOUNT', objectId: null, reason: '', days: 30 })

const drawer = ref(false)
const detailLoading = ref(false)
const record = ref({})
const extra = ref({ history: [], objectCurrentStatus: '' })

async function load() {
  loading.value = true
  try {
    const res = await pageBlacklist({ ...query })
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

function reset() {
  query.objectType = ''
  query.status = ''
  query.keyword = ''
  search(1)
}

async function loadOptions() {
  try {
    options.value = (await blacklistOptions()) || options.value
  } catch (e) {
    // 选项拉不到不阻塞列表
  }
}

function openAdd() {
  form.objectType = 'ACCOUNT'
  form.objectId = null
  form.reason = ''
  form.days = 30
  reasonPreset.value = ''
  lookupKeyword.value = ''
  candidates.value = []
  addDialog.value = true
}

function onTypeChange() {
  form.objectId = null
}

function applyPreset(value) {
  if (value) form.reason = value === '其他（在原因中说明）' ? '' : value
}

async function doLookup() {
  if (!lookupKeyword.value.trim()) return ElMessage.warning('请输入手机号或名称')
  looking.value = true
  try {
    candidates.value = (await lookupUser(lookupKeyword.value.trim())) || []
    form.objectId = null
    if (!candidates.value.length) ElMessage.info('没有匹配的对象')
  } catch (e) {
    candidates.value = []
  } finally {
    looking.value = false
  }
}

async function submitAdd() {
  if (!form.objectId) return ElMessage.warning('请先搜索并选择拉黑对象')
  if (!form.reason.trim() || form.reason.trim().length < 2) return ElMessage.warning('请填写至少 2 个字的拉黑原因')
  const target = candidates.value.find((c) => c.objectType === form.objectType && c.objectId === form.objectId)
  const label = target ? target.name : `#${form.objectId}`
  try {
    await ElMessageBox.confirm(
      `确认将「${label}」加入黑名单（${form.days === 0 ? '永久' : form.days + ' 天'}）？` +
        '对象会被立即停用：账号无法登录、企业无法发布需求。',
      '确认拉黑',
      { type: 'warning', confirmButtonText: '确认拉黑' }
    )
  } catch (e) {
    return
  }
  submitting.value = true
  try {
    await addBlacklist({
      objectType: form.objectType,
      objectId: form.objectId,
      reason: form.reason.trim(),
      days: form.days
    })
    ElMessage.success('已加入黑名单并停用对象')
    addDialog.value = false
    load()
    loadOptions()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

function onAddClosed() {
  candidates.value = []
  lookupKeyword.value = ''
}

async function remove(row) {
  let reason = ''
  try {
    const res = await ElMessageBox.prompt(
      '移除后按拉黑前状态恢复（拉黑前就停用的，移除后仍是停用）。请填写解除原因：',
      '移除黑名单',
      {
        type: 'warning',
        inputPlaceholder: '例如：申诉通过，误判解除',
        inputValidator: (v) => (v && v.trim().length >= 2 ? true : '请至少填写 2 个字'),
        confirmButtonText: '确认移除'
      }
    )
    reason = res.value
  } catch (e) {
    return
  }
  try {
    await removeBlacklist({ id: row.id, reason: reason.trim() })
    ElMessage.success('已移除黑名单')
    load()
    loadOptions()
  } catch (e) {
    // 拦截器已提示
  }
}

async function openDetail(row) {
  drawer.value = true
  detailLoading.value = true
  record.value = {}
  extra.value = { history: [], objectCurrentStatus: '' }
  try {
    const res = (await blacklistDetail(row.id)) || {}
    record.value = res.record || {}
    extra.value = res
  } catch (e) {
    ElMessage.error('详情加载失败')
  } finally {
    detailLoading.value = false
  }
}

onMounted(() => {
  loadOptions()
  load()
})
</script>

<style scoped>
.sub-text {
  font-size: 12px;
  color: #909399;
  line-height: 1.4;
}

.obj-name {
  margin-left: 8px;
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

.filter {
  margin: 12px 0 4px;
}
</style>

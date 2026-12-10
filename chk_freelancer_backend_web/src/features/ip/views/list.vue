<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">IP 授权核验</div>
        <div class="sub">
          改编类需求共 {{ options.totalCount || 0 }} 条 · 已通过 {{ options.passedCount || 0 }} · 已驳回
          {{ options.rejectedCount || 0 }} · 未核验 {{ options.pendingCount || 0 }}｜无凭证
          <span class="warn">{{ options.noLicenseCount || 0 }}</span> 条需先补件
        </div>
      </div>
      <el-button :loading="loading" @click="reload">刷新</el-button>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="核验状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 140px" @change="search(1)">
            <el-option v-for="o in options.statuses || []" :key="o.code" :label="o.label" :value="o.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="需求单号 / 剧名 / 企业名"
            clearable
            style="width: 260px"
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
        <el-table-column label="需求" min-width="240">
          <template #default="{ row }">
            <div class="strong">{{ row.demandTitle || '-' }}</div>
            <div class="sub-text mono">{{ row.demandNo }}</div>
            <div class="sub-text">{{ row.enterpriseName || '企业信息缺失' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="题材 / 画风" width="170">
          <template #default="{ row }">
            <div>{{ row.theme || '-' }} · {{ row.style || '不限' }}</div>
            <div class="sub-text">参考：{{ row.referenceDrama || '-' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="IP 授权凭证" min-width="180">
          <template #default="{ row }">
            <a v-if="row.licenseUrl" class="link" :href="row.licenseUrl" target="_blank" rel="noopener">查看凭证</a>
            <el-tag v-else type="warning" effect="plain" size="small">未上传</el-tag>
            <div class="sub-text">
              {{ row.ipAuthorized === 1 ? '企业已勾选「已获授权」' : '未标记已获授权' }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="核验状态" width="150">
          <template #default="{ row }">
            <el-tag :type="statusTag(row.verifyStatus)" effect="plain">{{ row.verifyStatusText }}</el-tag>
            <div v-if="row.verifyTime" class="sub-text">
              {{ row.verifierName || '-' }} · {{ datetime(row.verifyTime) }}
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="核验意见" min-width="180" show-overflow-tooltip />
        <el-table-column label="需求状态" width="100">
          <template #default="{ row }">
            <span class="sub-text">{{ row.demandStatusText }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openVerify(row)">核验</el-button>
            <el-button link type="primary" @click="openLicense(row)">代登凭证</el-button>
            <el-button link @click="openDetail(row)">详情</el-button>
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

    <!-- 核验 -->
    <el-dialog v-model="verifyDialog" title="IP 授权核验" width="580px">
      <div class="dialog-target">
        <div class="strong">{{ form.demandTitle }}</div>
        <div class="sub-text mono">{{ form.demandNo }} · {{ form.enterpriseName || '-' }}</div>
      </div>
      <el-form :model="form" label-width="90px">
        <el-form-item label="凭证">
          <a v-if="form.licenseUrl" class="link" :href="form.licenseUrl" target="_blank" rel="noopener">
            打开凭证文件
          </a>
          <el-tag v-else type="warning" effect="plain" size="small">未上传，无法通过</el-tag>
        </el-form-item>
        <el-form-item label="核验结果">
          <el-radio-group v-model="form.result">
            <el-radio-button label="PASS">通过</el-radio-button>
            <el-radio-button label="REJECT">驳回</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.result === 'REJECT'" label="常用原因">
          <el-select v-model="rejectPreset" placeholder="选择后自动填入意见" clearable style="width: 100%" @change="applyPreset">
            <el-option v-for="p in REJECT_PRESETS" :key="p" :label="p" :value="p" />
          </el-select>
        </el-form-item>
        <el-form-item :label="form.result === 'PASS' ? '备注' : '驳回原因'">
          <el-input
            v-model="form.remark"
            type="textarea"
            :rows="3"
            maxlength="300"
            show-word-limit
            :placeholder="form.result === 'PASS' ? '选填，例如：授权书与剧名一致，覆盖改编权' : '必填，企业将据此补件'"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="verifyDialog = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitVerify">提交核验</el-button>
      </template>
    </el-dialog>

    <!-- 代登凭证 -->
    <el-dialog v-model="licenseDialog" title="代登 IP 授权凭证" width="560px">
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="企业线下补传时使用：填写凭证地址后，需求会被标记为「已获 IP 授权」，随后即可核验"
        class="mb"
      />
      <el-form :model="licenseForm" label-width="90px">
        <el-form-item label="需求">
          <span>{{ licenseForm.demandTitle }}（{{ licenseForm.demandNo }}）</span>
        </el-form-item>
        <el-form-item label="凭证地址">
          <el-input v-model="licenseForm.licenseUrl" placeholder="https://... 或 /upload/..." maxlength="500" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="licenseDialog = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitLicense">保存凭证</el-button>
      </template>
    </el-dialog>

    <!-- 详情 -->
    <el-drawer v-model="drawer" title="核验详情" size="520px">
      <div v-loading="detailLoading" class="drawer-body">
        <div class="strong">{{ detail.demand?.demandTitle || '-' }}</div>
        <div class="sub-text mono">{{ detail.demand?.demandNo }}</div>
        <div class="kv">
          <span>企业</span><b>{{ detail.demand?.enterpriseName || '-' }}</b>
          <span>题材 / 画风</span><b>{{ detail.demand?.theme || '-' }} / {{ detail.demand?.style || '不限' }}</b>
          <span>需求状态</span><b>{{ detail.demand?.demandStatusText || '-' }}</b>
          <span>凭证</span>
          <b>
            <a v-if="detail.demand?.licenseUrl" class="link" :href="detail.demand.licenseUrl" target="_blank" rel="noopener">
              查看凭证
            </a>
            <span v-else class="warn">未上传</span>
          </b>
          <span>当前状态</span><b>{{ detail.demand?.verifyStatusText || '-' }}</b>
        </div>
        <div class="block-title">核验历史</div>
        <el-empty v-if="!detail.history?.length" description="还没有核验记录" :image-size="60" />
        <el-timeline v-else>
          <el-timeline-item
            v-for="h in detail.history"
            :key="h.id"
            :timestamp="datetime(h.verifyTime)"
            :type="h.status === 'PASSED' ? 'success' : 'danger'"
          >
            <div class="strong">{{ h.statusText }} · {{ h.verifierName || '-' }}</div>
            <div class="sub-text">{{ h.remark || '（无意见）' }}</div>
          </el-timeline-item>
        </el-timeline>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  ipVerifyDetail,
  ipVerifyOptions,
  pageIpVerify,
  REJECT_PRESETS,
  saveIpLicense,
  verifyIp
} from '@/features/ip/api'
import { datetime } from '@/utils/format'

const rows = ref([])
const total = ref(0)
const loading = ref(false)
const submitting = ref(false)
const options = ref({ statuses: [] })
const query = reactive({ status: '', keyword: '', pageNum: 1, pageSize: 10 })

const verifyDialog = ref(false)
const rejectPreset = ref('')
const form = reactive({ demandId: null, demandNo: '', demandTitle: '', enterpriseName: '', licenseUrl: '', result: 'PASS', remark: '' })

const licenseDialog = ref(false)
const licenseForm = reactive({ demandId: null, demandNo: '', demandTitle: '', licenseUrl: '' })

const drawer = ref(false)
const detailLoading = ref(false)
const detail = ref({ demand: {}, history: [] })

function statusTag(status) {
  if (status === 'PASSED') return 'success'
  if (status === 'REJECTED') return 'danger'
  return 'info'
}

async function load() {
  loading.value = true
  try {
    const res = await pageIpVerify({ ...query })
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
  query.status = ''
  query.keyword = ''
  search(1)
}

async function loadOptions() {
  try {
    options.value = (await ipVerifyOptions()) || options.value
  } catch (e) {
    // 计数拉不到不阻塞列表
  }
}

function reload() {
  loadOptions()
  load()
}

function openVerify(row) {
  form.demandId = row.demandId
  form.demandNo = row.demandNo
  form.demandTitle = row.demandTitle
  form.enterpriseName = row.enterpriseName
  form.licenseUrl = row.licenseUrl
  form.result = row.licenseUrl ? 'PASS' : 'REJECT'
  form.remark = ''
  rejectPreset.value = ''
  verifyDialog.value = true
}

function applyPreset(value) {
  if (value) form.remark = value
}

async function submitVerify() {
  if (form.result === 'PASS' && !form.licenseUrl) {
    return ElMessage.warning('该需求没有凭证，不能核验通过；请驳回要求补件或先代登凭证')
  }
  if (form.result === 'REJECT' && !form.remark.trim()) {
    return ElMessage.warning('驳回必须填写原因')
  }
  submitting.value = true
  try {
    await verifyIp({ demandId: form.demandId, result: form.result, remark: form.remark.trim() })
    ElMessage.success(form.result === 'PASS' ? '已核验通过' : '已驳回，企业可据此补件')
    verifyDialog.value = false
    reload()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

function openLicense(row) {
  licenseForm.demandId = row.demandId
  licenseForm.demandNo = row.demandNo
  licenseForm.demandTitle = row.demandTitle
  licenseForm.licenseUrl = row.licenseUrl || ''
  licenseDialog.value = true
}

async function submitLicense() {
  const url = licenseForm.licenseUrl.trim()
  if (!url) return ElMessage.warning('请填写凭证地址')
  submitting.value = true
  try {
    await saveIpLicense({ demandId: licenseForm.demandId, licenseUrl: url })
    ElMessage.success('凭证已登记，可以核验了')
    licenseDialog.value = false
    reload()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

async function openDetail(row) {
  drawer.value = true
  detailLoading.value = true
  detail.value = { demand: {}, history: [] }
  try {
    detail.value = (await ipVerifyDetail(row.demandId)) || { demand: {}, history: [] }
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
  line-height: 1.5;
}

.strong {
  font-weight: 600;
  color: #303133;
}

.warn {
  color: #e6a23c;
  font-weight: 600;
}

.link {
  color: #409eff;
  text-decoration: none;
}

.filter {
  margin: 12px 0 4px;
}

.pager {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
}

.dialog-target {
  margin-bottom: 12px;
}

.mb {
  margin-bottom: 12px;
}

.drawer-body {
  padding: 0 4px 20px;
}

.kv {
  margin-top: 14px;
  display: grid;
  grid-template-columns: 80px 1fr;
  row-gap: 8px;
  font-size: 13px;

  span {
    color: #909399;
  }
}

.block-title {
  margin: 20px 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: #303133;
}
</style>

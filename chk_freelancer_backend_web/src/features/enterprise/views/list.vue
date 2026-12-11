<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">企业入驻</div>
        <div class="sub">
          运营线下核验资质后直接录入企业并初始化超管账号（可登录需求方 /business/），超管再自行添加人员与角色｜入驻即生效，不再有企业审核环节
        </div>
      </div>
      <div>
        <el-button :loading="loading" @click="load">刷新</el-button>
        <el-button type="primary" @click="openCreate">新增企业</el-button>
      </div>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="状态">
          <el-select v-model="query.status" placeholder="全部" clearable style="width: 160px" @change="search(1)">
            <el-option v-for="o in ENT_STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="企业名称 / 简称 / 信用代码 / 联系人 / 手机号"
            clearable
            style="width: 300px"
            @keyup.enter="search(1)"
            @clear="search(1)"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="search(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-result v-if="missed" icon="info" title="接口待实现">
        <template #sub-title>backend 9902 未响应 /api/backend/ops/enterprise/page，请确认服务已启动。</template>
      </el-result>

      <template v-else>
        <el-table v-loading="loading" :data="rows" border stripe>
          <el-table-column label="企业名称" min-width="220" show-overflow-tooltip>
            <template #default="{ row }">
              <div>{{ row.entName || '-' }}</div>
              <div v-if="row.shortName" class="sub-text">{{ row.shortName }}</div>
            </template>
          </el-table-column>
          <el-table-column label="类型" width="90">
            <template #default="{ row }">
              <el-tag size="small" effect="plain">{{ row.entTypeText || '-' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="统一社会信用代码" min-width="190" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="mono">{{ row.creditCode || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="联系人" width="170">
            <template #default="{ row }">
              <div>{{ row.contactName || '-' }}</div>
              <div class="sub-text">{{ row.contactMobile || '-' }}</div>
            </template>
          </el-table-column>
          <el-table-column label="超管手机" width="140">
            <template #default="{ row }">
              <span class="mono">{{ row.adminMobile || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="120">
            <template #default="{ row }">
              <el-tag :type="ENT_STATUS_TAG[row.status] || 'info'" effect="plain">
                {{ row.statusText || row.status || '-' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="入驻 / 创建时间" width="180">
            <template #default="{ row }">
              <div>{{ datetime(row.createdTime) }}</div>
              <div class="sub-text">生效 {{ datetime(row.verifyTime) }}</div>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="90" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="goDetail(row)">详情</el-button>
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
      </template>
    </div>

    <!-- 新增企业 -->
    <el-dialog v-model="createVisible" title="新增企业（初始化超管账号）" width="620px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px">
        <el-form-item label="企业名称" prop="entName">
          <el-input v-model="form.entName" maxlength="120" placeholder="与营业执照一致" />
        </el-form-item>
        <el-form-item label="主体类型" prop="entType">
          <el-radio-group v-model="form.entType">
            <el-radio v-for="o in ENT_TYPE_OPTIONS" :key="o.value" :label="o.value">{{ o.label }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="企业简称">
          <el-input v-model="form.shortName" maxlength="60" placeholder="选填，列表展示用" />
        </el-form-item>
        <el-form-item label="信用代码">
          <el-input v-model="form.creditCode" maxlength="40" placeholder="选填，统一社会信用代码" />
        </el-form-item>
        <el-form-item label="联系人">
          <el-input v-model="form.contactName" maxlength="50" placeholder="选填" />
        </el-form-item>
        <el-form-item label="联系电话" prop="contactMobile">
          <el-input v-model="form.contactMobile" maxlength="11" placeholder="选填，11 位手机号" />
        </el-form-item>
        <el-divider content-position="left">超管账号（企业主账号，拥有全部权限）</el-divider>
        <el-form-item label="超管姓名">
          <el-input v-model="form.adminName" maxlength="50" placeholder="选填，默认取联系人姓名" />
        </el-form-item>
        <el-form-item label="超管手机" prop="adminMobile">
          <el-input v-model="form.adminMobile" maxlength="11" placeholder="登录名，用于登录需求方 /business/" />
        </el-form-item>
        <el-form-item label="初始密码" prop="password">
          <div class="pwd-row">
            <el-input v-model="form.password" maxlength="32" show-password placeholder="6~32 位" />
            <el-button @click="fillRandomPassword">随机生成</el-button>
          </div>
        </el-form-item>
        <el-alert
          type="info"
          :closable="false"
          show-icon
          title="初始密码只在创建成功后显示一次，请当场记录并转交超管；平台不留明文，丢失只能走重置密码。"
        />
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="submitCreate">创建企业</el-button>
      </template>
    </el-dialog>

    <!-- 创建成功：仅此一次展示超管手机与初始密码 -->
    <el-dialog v-model="resultVisible" title="企业入驻成功" width="520px" :close-on-click-modal="false">
      <el-result :title="`${created.entName || ''} 已入驻`" sub-title="超管可直接用下方手机号与初始密码登录需求方 /business/">
        <template #extra>
          <el-descriptions :column="1" border size="small" class="result-desc">
            <el-descriptions-item label="超管手机号">
              <span class="mono strong">{{ created.adminMobile }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="初始密码">
              <span class="mono strong">{{ created.initPassword }}</span>
            </el-descriptions-item>
          </el-descriptions>
          <el-alert
            class="result-tip"
            type="warning"
            :closable="false"
            show-icon
            title="请立即记录：关闭本窗口后无法再次查看初始密码。"
          />
        </template>
      </el-result>
      <template #footer>
        <el-button @click="copyCredential">复制账号密码</el-button>
        <el-button type="primary" @click="resultVisible = false">我已记录</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  pageEnterprise,
  createEnterprise,
  ENT_STATUS_OPTIONS,
  ENT_STATUS_TAG,
  ENT_TYPE_OPTIONS
} from '../api'
import { datetime } from '@/utils/format'

const router = useRouter()
const query = reactive({ pageNum: 1, pageSize: 10, status: '', keyword: '' })
const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)

const createVisible = ref(false)
const creating = ref(false)
const formRef = ref(null)
const form = reactive({
  entName: '',
  entType: 'COMPANY',
  shortName: '',
  creditCode: '',
  contactName: '',
  contactMobile: '',
  adminName: '',
  adminMobile: '',
  password: ''
})

const resultVisible = ref(false)
const created = ref({})

const MOBILE_REGEX = /^1[3-9]\d{9}$/

const rules = {
  entName: [
    { required: true, message: '请输入企业名称', trigger: 'blur' },
    { max: 120, message: '企业名称最多 120 字', trigger: 'blur' }
  ],
  adminMobile: [
    { required: true, message: '请输入超管手机号', trigger: 'blur' },
    {
      validator: (rule, value, callback) =>
        !value || MOBILE_REGEX.test(String(value).trim()) ? callback() : callback(new Error('手机号格式不正确')),
      trigger: 'blur'
    }
  ],
  contactMobile: [
    {
      validator: (rule, value, callback) =>
        !value || MOBILE_REGEX.test(String(value).trim()) ? callback() : callback(new Error('手机号格式不正确')),
      trigger: 'blur'
    }
  ],
  password: [
    { required: true, message: '请输入初始密码', trigger: 'blur' },
    { min: 6, max: 32, message: '初始密码长度需 6~32 位', trigger: 'blur' }
  ]
}

async function load() {
  loading.value = true
  try {
    const data = await pageEnterprise({ ...query })
    rows.value = data?.list || data?.records || []
    total.value = data?.total || 0
    missed.value = false
  } catch (e) {
    if (e?.response?.status === 404) missed.value = true
  } finally {
    loading.value = false
  }
}

function search(page = 1) {
  query.pageNum = page
  load()
}

function reset() {
  query.status = ''
  query.keyword = ''
  search(1)
}

function goDetail(row) {
  router.push(`/audit/subject/detail/${row.id}`)
}

/**
 * 随机初始密码：去掉易混字符（0/O、1/l/I），12 位
 */
function fillRandomPassword() {
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const buf = new Uint32Array(12)
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(buf)
  } else {
    for (let i = 0; i < buf.length; i += 1) buf[i] = Math.floor(Math.random() * charset.length)
  }
  let pwd = ''
  for (let i = 0; i < buf.length; i += 1) pwd += charset[buf[i] % charset.length]
  form.password = pwd
}

function openCreate() {
  Object.assign(form, {
    entName: '',
    entType: 'COMPANY',
    shortName: '',
    creditCode: '',
    contactName: '',
    contactMobile: '',
    adminName: '',
    adminMobile: '',
    password: ''
  })
  fillRandomPassword()
  createVisible.value = true
}

async function submitCreate() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  creating.value = true
  try {
    const data = await createEnterprise({
      entName: String(form.entName).trim(),
      entType: form.entType,
      shortName: String(form.shortName || '').trim(),
      creditCode: String(form.creditCode || '').trim(),
      contactName: String(form.contactName || '').trim(),
      contactMobile: String(form.contactMobile || '').trim(),
      adminName: String(form.adminName || '').trim(),
      adminMobile: String(form.adminMobile).trim(),
      password: form.password
    })
    created.value = data || {}
    createVisible.value = false
    resultVisible.value = true
    load()
  } catch (e) {
    // 企业名重复 / 手机号已注册等 400 由 request 拦截器统一提示，弹窗保留便于运营直接改
  } finally {
    creating.value = false
  }
}

async function copyCredential() {
  const text = `超管手机号：${created.value.adminMobile}\n初始密码：${created.value.initPassword}`
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('已复制，请粘贴到安全渠道转交超管')
  } catch (e) {
    ElMessage.warning('复制失败，请手动记录')
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.filter {
  margin-bottom: 4px;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}

.sub-text {
  font-size: 12px;
  color: #909399;
  line-height: 1.4;
}

.pwd-row {
  display: flex;
  gap: 8px;
  width: 100%;
}

.result-desc {
  margin-top: 8px;
  text-align: left;
}

.result-tip {
  margin-top: 10px;
}

.strong {
  font-weight: 600;
  font-size: 15px;
}
</style>

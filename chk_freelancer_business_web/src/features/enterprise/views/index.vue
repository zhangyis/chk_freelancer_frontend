<template>
  <div class="page" v-loading="loading">
    <div class="page-header">
      <div>
        <div class="title">
          {{ ent.entName || '企业资料' }}
          <el-tag size="small" :type="statusType" style="margin-left: 8px">{{ ent.statusDesc }}</el-tag>
        </div>
        <div class="sub">主体审核通过后才能发布需求与对公付款</div>
      </div>
      <div>
        <el-button v-if="ent.status !== 'PENDING'" v-perm="'enterprise.edit'" @click="submitVerify">
          提交主体审核
        </el-button>
        <el-button type="primary" v-perm="'enterprise.edit'" @click="openEdit">编辑资料</el-button>
      </div>
    </div>

    <el-alert
      v-if="ent.status === 'REJECTED'"
      type="error"
      show-icon
      :closable="false"
      class="mb12"
      :title="`审核未通过：${ent.auditRemark || '请检查资料完整性后重新提交'}`"
    />

    <el-tabs v-model="tab" class="page-card">
      <el-tab-pane label="企业资料" name="profile">
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="主体类型">{{ ent.entType === 'PERSONAL' ? '个人' : '企业' }}</el-descriptions-item>
          <el-descriptions-item label="企业名称">{{ ent.entName }}</el-descriptions-item>
          <el-descriptions-item label="简称">{{ ent.shortName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="统一社会信用代码">{{ ent.creditCode || '—' }}</el-descriptions-item>
          <el-descriptions-item label="法定代表人">{{ ent.legalPerson || '—' }}</el-descriptions-item>
          <el-descriptions-item label="法人证件号">{{ ent.legalIdNoMasked || '—' }}</el-descriptions-item>
          <el-descriptions-item label="注册地址" :span="3">{{ ent.regAddress || '—' }}</el-descriptions-item>
          <el-descriptions-item label="经营范围" :span="3">{{ ent.businessScope || '—' }}</el-descriptions-item>
          <el-descriptions-item label="联系人">{{ ent.contactName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="联系电话">{{ ent.contactMobile || '—' }}</el-descriptions-item>
          <el-descriptions-item label="开户行">{{ ent.bankName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="对公账号">{{ ent.bankAccountMasked || '—' }}</el-descriptions-item>
          <el-descriptions-item label="能否开票">
            <el-tag size="small" :type="ent.canInvoice === 1 ? 'success' : 'info'">
              {{ ent.canInvoice === 1 ? '可开票' : '未开通' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="企业信用分">{{ ent.creditScore }}</el-descriptions-item>
          <el-descriptions-item label="通过时间">{{ datetime(ent.verifyTime) }}</el-descriptions-item>
        </el-descriptions>

        <div class="stat-row mt14">
          <div class="stat-card">
            <div class="label">需求数</div>
            <div class="value">{{ ent.demandCount || 0 }}</div>
          </div>
          <div class="stat-card">
            <div class="label">订单总数</div>
            <div class="value">{{ ent.totalOrders || 0 }}</div>
          </div>
          <div class="stat-card">
            <div class="label">进行中</div>
            <div class="value">{{ ent.ongoingOrders || 0 }}</div>
          </div>
          <div class="stat-card">
            <div class="label">成员数</div>
            <div class="value">{{ ent.memberCount || 0 }}</div>
          </div>
        </div>
      </el-tab-pane>

      <el-tab-pane label="成员与权限" name="members">
        <div class="tab-head">
          <span class="tip">主账号拥有全部权限；发布员、采购审批员、验收员三者分离，资金动作必须由审批员执行</span>
          <el-button type="primary" size="small" v-perm="'member.manage'" @click="memberVisible = true">
            添加成员
          </el-button>
        </div>
        <el-table :data="members" size="small">
          <el-table-column prop="name" label="姓名" width="120" />
          <el-table-column prop="mobile" label="手机号" width="140" />
          <el-table-column label="角色" width="150">
            <template #default="{ row }">
              <el-tag size="small" :type="row.owner ? 'danger' : 'primary'" effect="plain">
                {{ row.roleName }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="roleDesc" label="权限范围" />
          <el-table-column label="加入时间" width="150">
            <template #default="{ row }">{{ datetime(row.joinTime) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="140" align="right">
            <template #default="{ row }">
              <template v-if="!row.owner">
                <el-button link type="primary" v-perm="'member.manage'" @click="changeRole(row)">改角色</el-button>
                <el-button link type="danger" v-perm="'member.manage'" @click="remove(row)">移除</el-button>
              </template>
              <span v-else class="text-muted tiny">主账号</span>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <el-tab-pane label="审核流水" name="logs">
        <el-timeline>
          <el-timeline-item
            v-for="l in logs"
            :key="l.id"
            :timestamp="datetime(l.createdTime)"
            :type="l.action === 'PASS' ? 'success' : l.action === 'REJECT' ? 'danger' : 'info'"
          >
            <div class="log-title">{{ actionText(l.action) }}</div>
            <div class="log-desc">{{ l.fromStatus }} → {{ l.toStatus }} · {{ l.remark }}</div>
            <div class="log-op">{{ l.operatorName }}</div>
          </el-timeline-item>
        </el-timeline>
        <el-empty v-if="!logs.length" description="暂无记录" :image-size="60" />
      </el-tab-pane>
    </el-tabs>

    <!-- 编辑资料 -->
    <el-dialog v-model="editVisible" title="编辑企业资料" width="640px">
      <el-form :model="form" label-width="120px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="企业名称" required>
              <el-input v-model="form.entName" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="简称">
              <el-input v-model="form.shortName" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="信用代码">
              <el-input v-model="form.creditCode" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="法定代表人">
              <el-input v-model="form.legalPerson" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系人" required>
              <el-input v-model="form.contactName" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系电话">
              <el-input v-model="form.contactMobile" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="注册地址">
              <el-input v-model="form.regAddress" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="经营范围">
              <el-input v-model="form.businessScope" type="textarea" :rows="2" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="开户行">
              <el-input v-model="form.bankName" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="对公账号">
              <el-input v-model="form.bankAccount" />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="营业执照地址">
              <el-input v-model="form.licenseUrl" placeholder="文件地址" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <el-alert type="warning" :closable="false" show-icon>
        <template #title>修改信用代码或法人后，已通过的企业会重新进入审核中</template>
      </el-alert>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <!-- 添加成员 -->
    <el-dialog v-model="memberVisible" title="添加成员" width="440px">
      <el-form :model="memberForm" label-width="80px">
        <el-form-item label="姓名" required>
          <el-input v-model="memberForm.name" />
        </el-form-item>
        <el-form-item label="手机号" required>
          <el-input v-model="memberForm.mobile" maxlength="11" />
        </el-form-item>
        <el-form-item label="角色" required>
          <el-select v-model="memberForm.roleCode" style="width: 100%">
            <el-option label="需求发布员（发需求）" value="PUBLISHER" />
            <el-option label="采购审批员（给单付款）" value="APPROVER" />
            <el-option label="验收员（验收争议）" value="REVIEWER" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="memberVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveMember">添加</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getEnterprise, updateEnterprise, submitVerify as apiSubmitVerify,
  getVerifyLogs, getMembers, addMember, updateMemberRole, removeMember
} from '@/features/enterprise/api'
import { datetime } from '@/utils/format'

const loading = ref(false)
const saving = ref(false)
const tab = ref('profile')
const ent = ref({})
const members = ref([])
const logs = ref([])
const editVisible = ref(false)
const memberVisible = ref(false)

const form = reactive({})
const memberForm = reactive({ name: '', mobile: '', roleCode: 'PUBLISHER' })

const statusType = computed(() => {
  return { PASSED: 'success', PENDING: 'warning', REJECTED: 'danger', FROZEN: 'danger' }[ent.value.status] || 'info'
})

function actionText(a) {
  return { SUBMIT: '提交审核', PASS: '审核通过', REJECT: '审核驳回', FREEZE: '冻结', UPDATE: '资料变更' }[a] || a
}

async function load() {
  loading.value = true
  try {
    ent.value = await getEnterprise()
    members.value = await getMembers()
    logs.value = await getVerifyLogs()
  } finally {
    loading.value = false
  }
}

function openEdit() {
  Object.assign(form, {
    entName: ent.value.entName,
    shortName: ent.value.shortName,
    creditCode: ent.value.creditCode,
    legalPerson: ent.value.legalPerson,
    contactName: ent.value.contactName,
    contactMobile: ent.value.contactMobile,
    regAddress: ent.value.regAddress,
    businessScope: ent.value.businessScope,
    bankName: ent.value.bankName,
    bankAccount: '',
    licenseUrl: ''
  })
  editVisible.value = true
}

async function save() {
  saving.value = true
  try {
    await updateEnterprise(form)
    ElMessage.success('已保存')
    editVisible.value = false
    load()
  } finally {
    saving.value = false
  }
}

async function submitVerify() {
  await ElMessageBox.confirm('确认提交主体审核？审核期间不能发布需求。', '提交审核', { type: 'warning' })
  await apiSubmitVerify()
  ElMessage.success('已提交，等待平台审核')
  load()
}

async function saveMember() {
  saving.value = true
  try {
    await addMember(memberForm)
    ElMessage.success('已添加')
    memberVisible.value = false
    memberForm.name = ''
    memberForm.mobile = ''
    load()
  } finally {
    saving.value = false
  }
}

async function changeRole(row) {
  const { value } = await ElMessageBox.prompt('输入新角色：PUBLISHER / APPROVER / REVIEWER', `修改 ${row.name} 的角色`, {
    inputValue: row.roleCode,
    inputValidator: (v) => ['PUBLISHER', 'APPROVER', 'REVIEWER'].includes(v) || '角色不合法'
  })
  await updateMemberRole(row.id, { roleCode: value })
  ElMessage.success('已修改')
  load()
}

async function remove(row) {
  await ElMessageBox.confirm(`确定移除成员 ${row.name}？`, '移除成员', { type: 'warning' })
  await removeMember(row.id)
  ElMessage.success('已移除')
  load()
}

onMounted(load)
</script>

<style scoped lang="scss">
.mb12 {
  margin-bottom: 12px;
}

.mt14 {
  margin-top: 14px;
}

.tab-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;

  .tip {
    font-size: 11.5px;
    color: #8d94a6;
  }
}

.log-title {
  font-size: 13px;
  font-weight: 500;
}

.log-desc {
  font-size: 11.5px;
  color: #8d94a6;
  margin-top: 2px;
}

.log-op {
  font-size: 11px;
  color: #b6bccb;
  margin-top: 2px;
}

.tiny {
  font-size: 11px;
}
</style>

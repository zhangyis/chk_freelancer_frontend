<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">企业详情</div>
        <div class="sub">GET /api/backend/enterprise/{id} · 只读查看｜企业入驻已替原「主体认证审核」，本页不再提供审核通过/驳回</div>
      </div>
      <el-button @click="back">返回列表</el-button>
    </div>

    <el-result v-if="missed" icon="info" title="接口待实现">
      <template #sub-title>backend 9902 未响应详情接口，请确认服务已启动。</template>
    </el-result>

    <template v-else>
      <div class="page-card">
        <div class="sec-title">基本信息</div>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="企业名称">{{ detail.entName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="企业简称">{{ detail.shortName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="主体类型">{{ detail.entType || '-' }}</el-descriptions-item>
          <el-descriptions-item label="统一社会信用代码">
            <span class="mono">{{ detail.creditCode || '-' }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="法定代表人">{{ detail.legalPerson || '-' }}</el-descriptions-item>
          <el-descriptions-item label="成立日期">{{ detail.foundDate || '-' }}</el-descriptions-item>
          <el-descriptions-item label="注册地址" :span="2">{{ detail.regAddress || '-' }}</el-descriptions-item>
          <el-descriptions-item label="经营范围">{{ detail.businessScope || '-' }}</el-descriptions-item>
        </el-descriptions>
      </div>

      <div class="page-card">
        <div class="sec-title">入驻信息</div>
        <el-descriptions :column="3" border>
          <el-descriptions-item label="当前状态">
            <el-tag :type="ENT_STATUS_TAG[detail.status] || 'info'" effect="plain">
              {{ detail.statusDesc || detail.status || '-' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="备注">{{ detail.auditRemark || '-' }}</el-descriptions-item>
          <el-descriptions-item label="入驻 / 生效时间">{{ datetime(detail.verifyTime) }}</el-descriptions-item>
          <el-descriptions-item label="法人证件号（脱敏）">{{ maskIdCard(detail.legalIdNo) }}</el-descriptions-item>
          <el-descriptions-item label="联系人">{{ detail.contactName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="联系电话（脱敏）">{{ maskMobile(detail.contactMobile) }}</el-descriptions-item>
          <el-descriptions-item label="开户行">{{ detail.bankName || '-' }}</el-descriptions-item>
          <el-descriptions-item label="银行账户（脱敏）">{{ maskBankCard(detail.bankAccount) }}</el-descriptions-item>
          <el-descriptions-item label="信用分">{{ detail.creditScore ?? '-' }}</el-descriptions-item>
        </el-descriptions>

        <div v-if="detail.licenseUrl" class="qual">
          <div class="sec-title">资质材料</div>
          <el-link type="primary" :href="detail.licenseUrl" target="_blank">营业执照 / 资质文件</el-link>
        </div>
      </div>

      <div class="page-card">
        <div class="sec-title">历史审核记录（企业审核已停用，仅展示历史数据）</div>
        <el-table :data="detail.audits || []" border size="small">
          <el-table-column prop="action" label="动作" width="110" />
          <el-table-column label="状态流转" min-width="160">
            <template #default="{ row }">{{ row.fromStatus || '-' }} → {{ row.toStatus || '-' }}</template>
          </el-table-column>
          <el-table-column prop="remark" label="备注" min-width="200" show-overflow-tooltip />
          <el-table-column prop="operatorName" label="操作人" width="120" />
          <el-table-column label="时间" width="160">
            <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
          </el-table-column>
        </el-table>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { enterpriseDetail, ENT_STATUS_TAG } from '../api'
import { maskMobile, maskIdCard, maskBankCard } from '../mask'
import { datetime } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const detail = ref({})
const missed = ref(false)

async function load() {
  try {
    detail.value = (await enterpriseDetail(route.params.id)) || {}
    missed.value = false
  } catch (e) {
    if (e?.response?.status === 404) missed.value = true
  }
}

function back() {
  router.push('/audit/subject')
}

onMounted(load)
</script>

<style scoped lang="scss">
.page-card {
  margin-bottom: 14px;
}

.sec-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
}

.qual {
  margin-top: 16px;
}
</style>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">通知模板</div>
        <div class="sub">
          订单全生命周期 · 举报/申诉处置通知（cfg_notify_template）· 占位符如 {orderTitle} 会在发送时按业务变量替换；
          举报/申诉类模板由 sql/25-governance.sql 初始化，关掉开关即停止推送该类通知
        </div>
      </div>
      <el-button :loading="loading" @click="load">刷新</el-button>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="接收端">
          <el-select v-model="side" style="width: 140px" @change="() => {}">
            <el-option label="全部" value="" />
            <el-option label="接单方（C）" value="C" />
            <el-option label="需求方（B）" value="B" />
          </el-select>
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="category" style="width: 140px">
            <el-option label="全部" value="" />
            <el-option v-for="c in categoryOptions" :key="c.value" :label="c.label" :value="c.value" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-input v-model="keyword" placeholder="场景 / 类型码" clearable style="width: 220px" />
        </el-form-item>
      </el-form>

      <el-table v-loading="loading" :data="filtered" border stripe>
        <el-table-column prop="sceneName" label="场景" width="150" />
        <el-table-column prop="notifyType" label="类型码" width="200" class-name="mono" />
        <el-table-column label="接收端" width="110">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="row.receiverSide === 'B' ? 'warning' : 'success'">
              {{ row.receiverSideText }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="titleTpl" label="标题模板" min-width="200" show-overflow-tooltip />
        <el-table-column prop="contentTpl" label="正文模板" min-width="320" show-overflow-tooltip />
        <el-table-column label="开关" width="110">
          <template #default="{ row }">
            <el-switch
              :model-value="row.enabled === 1"
              @change="(val) => toggle(row, val)"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑文案</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="dialog" title="编辑通知模板" width="680px">
      <el-form :model="form" label-width="90px">
        <el-form-item label="场景">
          <el-input :model-value="form.sceneName" disabled />
        </el-form-item>
        <el-form-item label="类型码">
          <el-input :model-value="form.notifyType" disabled class="mono" />
        </el-form-item>
        <el-form-item label="标题">
          <el-input v-model="form.titleTpl" maxlength="120" show-word-limit />
        </el-form-item>
        <el-form-item label="正文">
          <el-input v-model="form.contentTpl" type="textarea" :rows="4" maxlength="500" show-word-limit />
        </el-form-item>
        <el-form-item label="可用变量">
          <div class="vars">{{ form.remark || '无' }}</div>
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabledBool" />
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
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { notifyTemplateList, notifyTemplateUpdate } from '@/features/cfg/api'

const rows = ref([])
const loading = ref(false)
const saving = ref(false)
const dialog = ref(false)
const side = ref('')
const category = ref('')
const keyword = ref('')

const categoryOptions = [
  { value: 'ORDER', label: '订单' },
  { value: 'INTERACTION', label: '互动' },
  { value: 'CONTENT', label: '内容' },
  { value: 'CREDIT', label: '信誉' },
  { value: 'REPORT', label: '举报' },
  { value: 'APPEAL', label: '申诉' },
  { value: 'ENTERPRISE', label: '企业成员' }
]

const form = ref({ notifyType: '', sceneName: '', titleTpl: '', contentTpl: '', remark: '', enabledBool: true })

const filtered = computed(() =>
  rows.value.filter((r) => {
    if (side.value && r.receiverSide !== side.value) return false
    if (category.value && r.category !== category.value) return false
    if (keyword.value) {
      const kw = keyword.value.trim().toLowerCase()
      if (!`${r.sceneName}${r.notifyType}`.toLowerCase().includes(kw)) return false
    }
    return true
  })
)

async function load() {
  loading.value = true
  try {
    rows.value = (await notifyTemplateList()) || []
  } catch (e) {
    rows.value = []
  } finally {
    loading.value = false
  }
}

function openEdit(row) {
  form.value = {
    notifyType: row.notifyType,
    sceneName: row.sceneName,
    titleTpl: row.titleTpl,
    contentTpl: row.contentTpl,
    remark: row.remark,
    enabledBool: row.enabled === 1
  }
  dialog.value = true
}

async function save(payload) {
  await notifyTemplateUpdate(payload)
  load()
}

async function submit() {
  if (!form.value.titleTpl) return ElMessage.warning('标题不能为空')
  if (!form.value.contentTpl) return ElMessage.warning('正文不能为空')
  saving.value = true
  try {
    await save({
      notifyType: form.value.notifyType,
      titleTpl: form.value.titleTpl,
      contentTpl: form.value.contentTpl,
      enabled: form.value.enabledBool ? 1 : 0
    })
    ElMessage.success('已保存，服务端缓存已刷新')
    dialog.value = false
  } finally {
    saving.value = false
  }
}

/** 一键开关：仍走 update，把现有文案原样回传，避免只改开关时把文案清空 */
async function toggle(row, val) {
  try {
    await save({
      notifyType: row.notifyType,
      titleTpl: row.titleTpl,
      contentTpl: row.contentTpl,
      enabled: val ? 1 : 0
    })
    ElMessage.success(val ? '已开启该类通知' : '已关闭该类通知')
  } catch (e) {
    load()
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.filter {
  margin-bottom: 12px;
}

.vars {
  font-size: 12px;
  color: #6b7280;
  line-height: 1.6;
}
</style>

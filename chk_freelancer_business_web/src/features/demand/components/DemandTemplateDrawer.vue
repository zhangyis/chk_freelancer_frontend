<template>
  <el-drawer v-model="visible" title="从模板发单" size="540px" :close-on-click-modal="false">
    <div class="tpl-toolbar">
      <el-select v-model="query.scope" placeholder="全部范围" clearable style="width: 120px" @change="reload">
        <el-option label="仅自己" value="PRIVATE" />
        <el-option label="企业共享" value="ENTERPRISE" />
      </el-select>
      <el-input
        v-model="query.keyword"
        placeholder="搜索模板名称"
        clearable
        class="grow"
        @keyup.enter="reload"
      />
      <el-button :icon="Search" @click="reload">查询</el-button>
    </div>

    <div v-loading="loading" class="tpl-list">
      <div v-for="t in list" :key="t.id" class="tpl-item">
        <div class="tpl-main">
          <div class="tpl-name">
            <span>{{ t.name }}</span>
            <el-tag size="small" :type="t.scope === 'ENTERPRISE' ? 'primary' : 'info'" effect="light">
              {{ t.scopeDesc }}
            </el-tag>
            <el-tag v-if="!t.ownedByMe" size="small" type="info" effect="plain">他人创建</el-tag>
          </div>
          <div class="tpl-meta">
            {{ t.deliverTypeDesc || '未设环节' }} · {{ t.shotTotal || 0 }} 镜 · 用过 {{ t.useCount }} 次
            <span v-if="t.lastUsedTime"> · {{ datetime(t.lastUsedTime) }}</span>
          </div>
        </div>
        <div class="tpl-actions">
          <el-button type="primary" size="small" @click="$emit('pick', t)">用这个模板</el-button>
          <el-button v-if="t.ownedByMe" text type="danger" size="small" @click="remove(t)">删除</el-button>
        </div>
      </div>
      <el-empty v-if="!loading && !list.length" description="还没有模板：先在发需求页填好表单，点「存为模板」" :image-size="72" />
    </div>

    <div class="tpl-pager">
      <el-pagination
        v-model:current-page="query.pageNum"
        v-model:page-size="query.pageSize"
        :total="total"
        :page-sizes="[10, 20]"
        layout="total, prev, pager, next"
        @change="load"
      />
    </div>
  </el-drawer>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { getTemplatePage, deleteTemplate } from '@/features/demand/api'
import { datetime } from '@/utils/format'

defineEmits(['pick'])

const visible = ref(false)
const loading = ref(false)
const list = ref([])
const total = ref(0)
const query = reactive({ pageNum: 1, pageSize: 10, scope: '', keyword: '' })

async function load() {
  loading.value = true
  try {
    const data = await getTemplatePage(query)
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}

function reload() {
  query.pageNum = 1
  load()
}

async function remove(t) {
  await ElMessageBox.confirm(`删除模板「${t.name}」后不可恢复，确定删除？`, '删除模板', { type: 'warning' })
  await deleteTemplate(t.id)
  ElMessage.success('已删除')
  load()
}

/** 打开抽屉时按当前筛选条件拉一次 */
function open() {
  visible.value = true
  reload()
}

defineExpose({ open })
</script>

<style scoped lang="scss">
.tpl-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.grow {
  flex: 1;
  min-width: 140px;
}

.tpl-list {
  min-height: 180px;
}

.tpl-item {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border: 1px solid #eef0f5;
  border-radius: 8px;
  margin-bottom: 8px;
  background: #fafbfe;
  flex-wrap: wrap;
}

.tpl-main {
  flex: 1;
  min-width: 200px;
}

.tpl-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
  color: #1f2430;
  margin-bottom: 3px;
}

.tpl-meta {
  font-size: 11.5px;
  color: #a0a6b8;
}

.tpl-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tpl-pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}
</style>

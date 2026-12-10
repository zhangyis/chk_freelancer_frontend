<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">画风词库</div>
        <div class="sub">
          共 {{ rows.length }} 个词条 · 启用 {{ enabledCount }} 个｜词条即 C 端发布页 / 订阅页的画风下拉，
          改完立即生效；已有需求/作品引用的画风只能停用、不能删除
        </div>
      </div>
      <div>
        <el-button :disabled="!dirtyCount" :loading="sorting" @click="saveSort">
          保存排序{{ dirtyCount ? `（${dirtyCount}）` : '' }}
        </el-button>
        <el-button type="primary" @click="openCreate">新增画风</el-button>
      </div>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="状态">
          <el-select v-model="query.enabled" placeholder="全部" clearable style="width: 130px" @change="load">
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="画风名称"
            clearable
            style="width: 220px"
            @keyup.enter="load"
            @clear="load"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="load">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <el-table v-loading="loading" :data="rows" border stripe>
        <el-table-column prop="name" label="画风名称" min-width="160">
          <template #default="{ row }">
            <span class="strong">{{ row.name }}</span>
            <div class="sub-text mono">code: {{ row.code }}</div>
          </template>
        </el-table-column>
        <el-table-column label="排序" width="150">
          <template #default="{ row }">
            <el-input-number v-model="row.sort" :min="0" :max="9999" :step="10" size="small" controls-position="right" />
          </template>
        </el-table-column>
        <el-table-column label="引用统计" width="180">
          <template #default="{ row }">
            <div>需求 {{ row.demandCount || 0 }} · 作品 {{ row.workCount || 0 }}</div>
            <div class="sub-text">{{ Number(row.refCount) > 0 ? '已被引用，停用前请确认' : '暂无引用，可安全删除' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="120">
          <template #default="{ row }">
            <el-switch
              :model-value="row.enabled === 1"
              :loading="togglingId === row.id"
              @change="(v) => onToggle(row, v)"
            />
            <div class="sub-text">{{ row.enabled === 1 ? '启用中' : '已停用' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="onDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && !rows.length" description="还没有画风词条" :image-size="80" />
    </div>

    <!-- 新增 / 编辑 -->
    <el-dialog v-model="dialog" :title="form.id ? '编辑画风' : '新增画风'" width="480px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="画风名称">
          <el-input v-model="form.name" maxlength="32" show-word-limit placeholder="例如：日系赛璐璐" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" :max="9999" :step="10" controls-position="right" />
          <span class="sub-text tip">越小越靠前</span>
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.enabled">
            <el-radio-button :label="1">启用</el-radio-button>
            <el-radio-button :label="0">停用</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-alert
          v-if="form.id"
          type="warning"
          :closable="false"
          show-icon
          title="改名会同步更新码值（code），C 端下拉立即跟着变；存量需求/作品里存的是旧名称文本，不受影响"
        />
      </el-form>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  deleteStyleWord,
  pageStyleWords,
  saveStyleWord,
  sortStyleWords,
  toggleStyleWord
} from '@/features/style/api'

const rows = ref([])
const loading = ref(false)
const submitting = ref(false)
const sorting = ref(false)
const togglingId = ref(null)
const query = reactive({ enabled: '', keyword: '' })

const dialog = ref(false)
const form = reactive({ id: null, name: '', sort: 100, enabled: 1 })

const enabledCount = computed(() => rows.value.filter((r) => r.enabled === 1).length)
const dirtyCount = computed(() => rows.value.filter((r) => r.sort !== r._originSort).length)

async function load() {
  loading.value = true
  try {
    const list = (await pageStyleWords({ keyword: query.keyword, enabled: query.enabled })) || []
    rows.value = list.map((r) => ({ ...r, _originSort: r.sort }))
  } catch (e) {
    rows.value = []
  } finally {
    loading.value = false
  }
}

function reset() {
  query.enabled = ''
  query.keyword = ''
  load()
}

function openCreate() {
  form.id = null
  form.name = ''
  form.sort = 100
  form.enabled = 1
  dialog.value = true
}

function openEdit(row) {
  form.id = row.id
  form.name = row.name
  form.sort = row.sort
  form.enabled = row.enabled
  dialog.value = true
}

async function submit() {
  const name = form.name.trim()
  if (!name) return ElMessage.warning('请填写画风名称')
  submitting.value = true
  try {
    await saveStyleWord({ id: form.id, name, sort: form.sort, enabled: form.enabled })
    ElMessage.success(form.id ? '已保存' : '已新增')
    dialog.value = false
    load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

async function onToggle(row, value) {
  const enabled = value ? 1 : 0
  let force = false
  if (!enabled && row.refCount > 0) {
    try {
      await ElMessageBox.confirm(
        `「${row.name}」已被 ${row.refCount} 处需求/作品引用。停用后新需求选不到它，存量数据不受影响。确认停用？`,
        '停用有引用的画风',
        { type: 'warning', confirmButtonText: '确认停用' }
      )
      force = true
    } catch (e) {
      return
    }
  }
  togglingId.value = row.id
  try {
    await toggleStyleWord({ id: row.id, enabled, force })
    ElMessage.success(enabled ? '已启用' : '已停用')
    load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    togglingId.value = null
  }
}

async function saveSort() {
  const items = rows.value.filter((r) => r.sort !== r._originSort).map((r) => ({ id: r.id, sort: r.sort }))
  if (!items.length) return ElMessage.info('排序没有变化')
  sorting.value = true
  try {
    await sortStyleWords({ items })
    ElMessage.success(`已保存 ${items.length} 条排序`)
    load()
  } catch (e) {
    // 拦截器已提示
  } finally {
    sorting.value = false
  }
}

async function onDelete(row) {
  if (row.refCount > 0) {
    return ElMessage.warning(`「${row.name}」已被 ${row.refCount} 处引用，不能删除；如需下架请改为停用`)
  }
  try {
    await ElMessageBox.confirm(`确认删除画风「${row.name}」？删除后 C 端下拉不再出现。`, '删除画风', {
      type: 'warning',
      confirmButtonText: '确认删除'
    })
  } catch (e) {
    return
  }
  try {
    await deleteStyleWord({ id: row.id })
    ElMessage.success('已删除')
    load()
  } catch (e) {
    // 拦截器已提示
  }
}

onMounted(load)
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

.filter {
  margin: 12px 0 8px;
}

.tip {
  margin-left: 10px;
}
</style>

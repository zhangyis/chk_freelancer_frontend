<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">消息中心</div>
        <div class="sub">订单全生命周期通知：交付待验收、创作者确认接单、验收倒计时等，按类型筛选查看</div>
      </div>
      <el-button :disabled="!unread" @click="readAll">全部已读</el-button>
    </div>

    <div class="page-card">
      <el-form inline class="filter">
        <el-form-item label="类型">
          <el-select v-model="category" style="width: 160px" @change="reload">
            <el-option v-for="c in categories" :key="c.value" :label="c.label" :value="c.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="只看未读">
          <el-switch v-model="onlyUnread" @change="reload" />
        </el-form-item>
        <el-form-item>
          <el-tag type="danger" effect="plain">未读 {{ unread }} 条</el-tag>
        </el-form-item>
      </el-form>

      <el-table v-loading="loading" :data="list" border stripe @row-click="openItem">
        <el-table-column label="状态" width="80">
          <template #default="{ row }">
            <el-tag v-if="!row.read" type="danger" size="small" effect="plain">未读</el-tag>
            <span v-else class="read-flag">已读</span>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="标题" min-width="200" show-overflow-tooltip />
        <el-table-column prop="content" label="内容" min-width="360" show-overflow-tooltip />
        <el-table-column prop="typeText" label="类型" width="140" />
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ row.createdTime || '—' }}</template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && !list.length" description="暂无通知" />

      <el-pagination
        v-if="total > pageSize"
        class="pager"
        layout="prev, pager, next, total"
        :total="total"
        :page-size="pageSize"
        :current-page="pageNum"
        @current-change="onPage"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getNotificationPage, getUnreadCount, readNotification } from '@/features/notification/api'

const router = useRouter()

const categories = [
  { value: '', label: '全部类型' },
  { value: 'ORDER', label: '订单' },
  { value: 'INTERACTION', label: '互动' },
  { value: 'CONTENT', label: '内容' },
  { value: 'CREDIT', label: '信誉' },
  { value: 'REPORT', label: '举报' },
  { value: 'APPEAL', label: '申诉' }
]

const category = ref('')
const onlyUnread = ref(false)
const list = ref([])
const total = ref(0)
const unread = ref(0)
const pageNum = ref(1)
const pageSize = 20
const loading = ref(false)
let timer = null

async function load() {
  loading.value = true
  try {
    const res = await getNotificationPage({
      pageNum: pageNum.value,
      pageSize,
      category: category.value || undefined,
      onlyUnread: onlyUnread.value || undefined
    })
    list.value = res?.list || []
    total.value = res?.total || 0
  } catch (e) {
    list.value = []
  } finally {
    loading.value = false
  }
}

async function loadUnread() {
  try {
    const res = await getUnreadCount()
    unread.value = res?.unreadCount || 0
  } catch (e) {
    unread.value = 0
  }
}

function reload() {
  pageNum.value = 1
  load()
}

function onPage(page) {
  pageNum.value = page
  load()
}

async function readAll() {
  await readNotification({ all: true })
  ElMessage.success('已全部标记为已读')
  reload()
  loadUnread()
}

/**
 * 点开一条通知：标记已读 + 跳到对应单据
 * 订单类直达订单详情，其余留在列表（报价类可去接单申请页）
 */
async function openItem(row) {
  if (!row.read) {
    try {
      await readNotification({ id: row.id })
      row.read = true
      loadUnread()
    } catch (e) {
      // 拦截器已提示
    }
  }
  if (row.refType === 'ORDER' && row.refId) {
    router.push(`/order/detail/${row.refId}`)
  } else if (row.refType === 'APPLY') {
    router.push('/apply')
  } else if (row.refType === 'DEMAND' && row.refId) {
    router.push(`/demand/detail/${row.refId}`)
  }
}

onMounted(() => {
  load()
  loadUnread()
  // 30 秒刷新未读数，保持与顶栏铃铛一致
  timer = setInterval(loadUnread, 30000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<style scoped lang="scss">
.filter {
  margin-bottom: 12px;
}

.read-flag {
  font-size: 12px;
  color: #9ca3af;
}

.pager {
  margin-top: 12px;
  justify-content: flex-end;
}

:deep(.el-table__row) {
  cursor: pointer;
}
</style>

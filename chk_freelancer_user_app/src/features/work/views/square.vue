<template>
  <!-- 单一根节点：外层用 v-show 控制「广场 / 我的」切换，fragment 根会让 v-show 失效 -->
  <div class="square-page">
    <!-- 详情子页：复用 U1/U2 详情（他人仅已通过审核的作品可看，可点赞/收藏/评论） -->
    <WorkDetail
      v-if="view === 'detail'"
      :work-id="viewingId"
      @back="backToList"
      @edit="onEditMine"
      @deleted="backToList"
    />

    <div v-else class="square">
      <div class="page-head">
        <div class="title">作品广场</div>
        <div class="sub">平台已通过审核的创作者作品，进详情可点赞、收藏、评论</div>
      </div>

      <div class="filters">
        <van-dropdown-menu active-color="#5b4be8">
          <van-dropdown-item v-model="query.workType" :options="typeOptions" @change="reload" />
          <van-dropdown-item v-model="query.sort" :options="sortOptions" @change="reload" />
        </van-dropdown-menu>
      </div>

      <!-- 四态：loading -->
      <div v-if="loading" class="empty-wrap">
        <div class="grid">
          <div v-for="n in 4" :key="n" class="card sq-card">
            <van-skeleton title :row="2" />
          </div>
        </div>
      </div>

      <!-- 四态：error -->
      <div v-else-if="error" class="empty-wrap">
        <van-empty image="error" description="加载失败，请重试">
          <van-button type="primary" size="small" round @click="reload">重新加载</van-button>
        </van-empty>
      </div>

      <!-- 四态：empty -->
      <div v-else-if="list.length === 0" class="empty-wrap">
        <van-empty image="search" :description="emptyText">
          <div class="hint">
            <p>广场只展示通过平台审核的作品；作品审核通过后会立即出现在这里。</p>
          </div>
        </van-empty>
      </div>

      <!-- 四态：normal：两列卡片瀑布 -->
      <div v-else class="list">
        <div class="grid">
          <div v-for="w in list" :key="w.id" class="card sq-card" @click="openDetail(w.id)">
            <div class="sq-cover">
              <img v-if="w.coverUrl" :src="w.coverUrl" alt="" loading="lazy" />
              <div v-else class="ph">
                <van-icon :name="iconOf(w.workType)" />
              </div>
              <span v-if="w.workType === 'VIDEO'" class="play-badge">
                <van-icon name="play" />
              </span>
              <span v-if="w.workType === 'VIDEO' && w.duration" class="dur">{{ w.duration }}s</span>
            </div>
            <div class="sq-title">{{ w.title }}</div>
            <div class="sq-author">
              <img v-if="w.authorAvatar" :src="w.authorAvatar" alt="" class="sq-avatar" />
              <van-icon v-else name="user-o" class="sq-avatar ph" />
              <span class="sq-name">{{ w.authorName || '创作者' }}</span>
              <span v-if="w.authorLevelText" class="sq-level" :class="'lv-' + (w.authorLevel || '').toLowerCase()">
                {{ w.authorLevelText }}
              </span>
            </div>
            <div class="sq-meta">
              <span><van-icon name="good-job-o" /> {{ w.likeCount || 0 }}</span>
              <span><van-icon name="star-o" /> {{ w.collectCount || 0 }}</span>
              <span><van-icon name="comment-o" /> {{ w.commentCount || 0 }}</span>
            </div>
          </div>
        </div>

        <div class="more">
          <van-button v-if="pageNum < pages" block plain type="primary" round :loading="loadingMore" @click="loadMore">
            加载更多
          </van-button>
          <div v-else class="no-more">— 已显示全部 —</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, onMounted } from 'vue'
import { getWorkSquare } from '@/features/work/api'
import WorkDetail from '@/features/work/views/detail.vue'

const emit = defineEmits(['edit-mine'])

/** 类型筛选（与后端 workType 对齐，空=全部） */
const typeOptions = [
  { text: '全部类型', value: '' },
  { text: '图片', value: 'IMAGE' },
  { text: '视频', value: 'VIDEO' },
  { text: '剧本', value: 'SCRIPT' }
]

/** 排序：最新 / 最热（最热权重由服务端排序口径决定） */
const sortOptions = [
  { text: '最新发布', value: 'latest' },
  { text: '最热', value: 'hot' }
]

const view = ref('list')
const viewingId = ref(null)

const query = reactive({ workType: '', sort: 'latest' })
const loading = ref(false)
const loadingMore = ref(false)
const error = ref(false)
const list = ref([])
const pageNum = ref(1)
const pageSize = 10
const total = ref(0)

const pages = computed(() => Math.ceil(total.value / pageSize))
const emptyText = computed(() =>
  query.workType ? '该类型下暂无公开作品' : '广场还没有公开作品，审核通过后会出现在这里'
)

function iconOf(type) {
  if (type === 'VIDEO') return 'video-o'
  if (type === 'SCRIPT') return 'notes-o'
  return 'photo-o'
}

async function load() {
  loading.value = true
  error.value = false
  try {
    const data = await getWorkSquare({
      pageNum: pageNum.value,
      pageSize,
      workType: query.workType || undefined,
      sort: query.sort
    })
    list.value = data?.list || []
    total.value = data?.total || 0
  } catch (e) {
    error.value = true
  } finally {
    loading.value = false
  }
}

function reload() {
  pageNum.value = 1
  load()
}

async function loadMore() {
  if (loadingMore.value || pageNum.value >= pages.value) return
  loadingMore.value = true
  try {
    const next = pageNum.value + 1
    const data = await getWorkSquare({
      pageNum: next,
      pageSize,
      workType: query.workType || undefined,
      sort: query.sort
    })
    list.value = list.value.concat(data?.list || [])
    pageNum.value = next
    total.value = data?.total || total.value
  } catch (e) {
    // 拦截器已提示
  } finally {
    loadingMore.value = false
  }
}

function openDetail(id) {
  viewingId.value = id
  view.value = 'detail'
}

function backToList() {
  view.value = 'list'
  viewingId.value = null
  reload()
}

/** 广场里点到自己的作品并点「编辑」：交给外层切到「我的」tab */
function onEditMine() {
  view.value = 'list'
  viewingId.value = null
  emit('edit-mine')
}

onMounted(load)
</script>

<style scoped lang="scss">
.filters {
  margin: 0 12px 10px;

  :deep(.van-dropdown-menu__bar) {
    border-radius: 10px;
    box-shadow: none;
    background: #fff;
  }
}

.list {
  padding-bottom: 20px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding: 0 12px;
}

.sq-card {
  margin: 0;
  padding: 8px;

  .sq-cover {
    position: relative;
    width: 100%;
    aspect-ratio: 4 / 3;
    border-radius: 8px;
    background: #f2f3f5;
    overflow: hidden;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .ph {
      width: 100%;
      height: 100%;
      display: grid;
      place-items: center;
      font-size: 26px;
      color: #c8c9cc;
    }

    .play-badge {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.45);
      color: #fff;
      display: grid;
      place-items: center;
      font-size: 13px;
    }

    .dur {
      position: absolute;
      right: 4px;
      bottom: 4px;
      font-size: 10px;
      color: #fff;
      background: rgba(0, 0, 0, 0.55);
      border-radius: 3px;
      padding: 0 4px;
    }
  }

  .sq-title {
    margin-top: 8px;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.4;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    min-height: 38px;
  }

  .sq-author {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-top: 6px;
    font-size: 11px;
    color: #646566;
    min-width: 0;

    .sq-avatar {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      object-fit: cover;
      flex-shrink: 0;

      &.ph {
        display: grid;
        place-items: center;
        background: #f2f3f5;
        color: #c8c9cc;
        font-size: 11px;
      }
    }

    .sq-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* O2：作者等级徽章（金牌金 / 白银银 / 青铜铜） */
    .sq-level {
      flex-shrink: 0;
      font-size: 9.5px;
      line-height: 1;
      padding: 2px 4px;
      border-radius: 4px;
      border: 0.5px solid currentColor;

      &.lv-gold {
        color: #b8860b;
        background: rgba(255, 215, 0, 0.14);
      }

      &.lv-silver {
        color: #6b7a8f;
        background: rgba(160, 174, 192, 0.16);
      }

      &.lv-bronze {
        color: #a9713f;
        background: rgba(205, 133, 63, 0.12);
      }
    }
  }

  .sq-meta {
    display: flex;
    gap: 10px;
    margin-top: 6px;
    font-size: 11px;
    color: #969799;

    span {
      display: inline-flex;
      align-items: center;
      gap: 2px;
    }
  }
}

.more {
  padding: 12px 16px 0;
}

.no-more {
  text-align: center;
  color: #c8c9cc;
  font-size: 11px;
  padding: 14px 0;
}

.hint {
  text-align: left;
  font-size: 12px;
  color: #969799;
  line-height: 1.8;
  margin-top: 10px;

  p {
    margin: 6px 0;
  }
}
</style>

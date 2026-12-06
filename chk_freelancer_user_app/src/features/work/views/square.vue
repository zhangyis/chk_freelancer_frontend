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
      <div class="sq-bar">
        <span class="sq-count">共 <b>{{ total }}</b> 件作品</span>
        <span class="sq-tip">已通过平台审核</span>
      </div>

      <div class="filters">
        <van-dropdown-menu active-color="#6a5cff">
          <van-dropdown-item v-model="query.workType" :options="typeOptions" @change="reload" />
          <van-dropdown-item v-model="query.sort" :options="sortOptions" @change="reload" />
        </van-dropdown-menu>
      </div>

      <!-- 四态：loading -->
      <div v-if="loading" class="grid">
        <div v-for="n in 4" :key="n" class="sk-card">
          <div class="sk-cover"></div>
          <i class="sk-line w80"></i>
          <i class="sk-line w50"></i>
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
          <div class="hint">广场只展示通过平台审核的作品；作品审核通过后会立即出现在这里。</div>
        </van-empty>
      </div>

      <!-- 四态：normal：小红书式双列卡片 -->
      <div v-else class="list">
        <div class="grid">
          <article
            v-for="(w, i) in list"
            :key="w.id"
            class="sq-card fl-press fl-rise"
            :style="{ animationDelay: Math.min(i, 8) * 35 + 'ms' }"
            @click="openDetail(w.id)"
          >
            <div class="sq-cover">
              <img v-if="w.coverUrl" :src="w.coverUrl" alt="" loading="lazy" />
              <div v-else class="ph">
                <van-icon :name="iconOf(w.workType)" />
              </div>

              <span v-if="w.workType === 'VIDEO'" class="type-badge">
                <van-icon name="play" />
                视频
              </span>
              <span v-if="w.workType === 'VIDEO' && w.duration" class="dur">{{ w.duration }}s</span>
            </div>

            <div class="sq-body">
              <h3 class="sq-title">{{ w.title }}</h3>

              <div class="sq-author">
                <span class="sq-avatar">
                  <i>{{ initialOf(w) }}</i>
                  <img v-if="w.authorAvatar" :src="w.authorAvatar" alt="" @error="hideAvatar" />
                </span>
                <span class="sq-name">{{ w.authorName || '创作者' }}</span>
                <span v-if="w.authorLevelText" class="sq-level" :class="'lv-' + (w.authorLevel || '').toLowerCase()">
                  {{ w.authorLevelText }}
                </span>
              </div>

              <div class="sq-meta">
                <span class="m">
                  <van-icon name="like-o" />
                  {{ w.likeCount || 0 }}
                </span>
                <span class="m">
                  <van-icon name="star-o" />
                  {{ w.collectCount || 0 }}
                </span>
                <span class="m comment">
                  <van-icon name="comment-o" />
                  {{ w.commentCount || 0 }}
                </span>
              </div>
            </div>
          </article>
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

const emit = defineEmits(['edit-mine', 'detail-change'])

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

/** 头像首字兜底：头像加载失败时露出来，避免破图 */
function initialOf(w) {
  return (w.authorName || '创').slice(0, 1)
}

function hideAvatar(e) {
  e.target.style.display = 'none'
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
  emit('detail-change', true)
}

function backToList() {
  view.value = 'list'
  viewingId.value = null
  emit('detail-change', false)
  reload()
}

/** 广场里点到自己的作品并点「编辑」：交给外层切到「我的」tab */
function onEditMine() {
  view.value = 'list'
  viewingId.value = null
  emit('detail-change', false)
  emit('edit-mine')
}

onMounted(load)
</script>

<style scoped lang="scss">
.square {
  padding-bottom: 8px;
}

.sq-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--fl-gutter) 8px;
  font-size: 11px;
  color: var(--fl-ink-3);

  b {
    color: var(--fl-ink);
    font-weight: 600;
  }

  .sq-tip {
    color: var(--fl-brand);
    background: var(--fl-soft);
    border-radius: 999px;
    padding: 2px 8px;
  }
}

.filters {
  margin: 0 var(--fl-gutter) 12px;

  :deep(.van-dropdown-menu__bar) {
    border-radius: var(--fl-r);
    box-shadow: var(--fl-shadow-sm);
    background: #fff;
  }
}

.list {
  padding-bottom: 20px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding: 0 var(--fl-gutter);
}

.sq-card {
  margin: 0;
  padding: 0;
  border-radius: var(--fl-r-lg);
  overflow: hidden;
  background: #fff;
  box-shadow: var(--fl-shadow-sm);

  .sq-cover {
    position: relative;
    width: 100%;
    aspect-ratio: 3 / 4;
    background: #f1f1f6;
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
      font-size: 28px;
      color: #c8c9d6;
      background: linear-gradient(150deg, #f7f6fd, #eef0f7);
    }

    .type-badge {
      position: absolute;
      left: 8px;
      top: 8px;
      display: inline-flex;
      align-items: center;
      gap: 3px;
      font-size: 10px;
      line-height: 1;
      padding: 4px 7px;
      border-radius: 999px;
      color: #fff;
      background: rgba(24, 24, 39, 0.42);
      backdrop-filter: blur(6px);
    }

    .dur {
      position: absolute;
      right: 8px;
      bottom: 8px;
      font-size: 10px;
      color: #fff;
      background: rgba(24, 24, 39, 0.5);
      border-radius: 6px;
      padding: 1px 6px;
      backdrop-filter: blur(4px);
    }
  }

  .sq-body {
    padding: 9px 10px 10px;
  }

  .sq-title {
    margin: 0;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.42;
    letter-spacing: -0.1px;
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
    gap: 5px;
    margin-top: 7px;
    font-size: 11px;
    color: var(--fl-ink-2);
    min-width: 0;

    .sq-avatar {
      position: relative;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      overflow: hidden;
      flex-shrink: 0;
      background: #f1f1f6;

      i {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font-style: normal;
        font-size: 9px;
        color: #8f8fa6;
      }

      img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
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
      font-size: 9px;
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
    align-items: center;
    gap: 10px;
    margin-top: 7px;
    font-size: 10.5px;
    color: var(--fl-ink-3);

    .m {
      display: inline-flex;
      align-items: center;
      gap: 2px;

      .van-icon {
        font-size: 13px;
      }
    }

    .comment {
      margin-left: auto;
    }
  }
}

.more {
  padding: 14px var(--fl-gutter) 0;
}

.no-more {
  text-align: center;
  color: #b9b9c7;
  font-size: 11px;
  padding: 16px 0;
}

.hint {
  text-align: center;
  font-size: 12px;
  color: var(--fl-ink-3);
  line-height: 1.8;
  margin-top: 8px;
}

/* 骨架屏：与真实卡片同结构（封面 + 两行文案） */
.sk-card {
  border-radius: var(--fl-r-lg);
  background: #fff;
  padding-bottom: 12px;
  overflow: hidden;
  box-shadow: var(--fl-shadow-sm);

  .sk-cover {
    width: 100%;
    aspect-ratio: 3 / 4;
    background: linear-gradient(120deg, #f1f1f6 20%, #fafafe 40%, #f1f1f6 60%);
    background-size: 300% 100%;
    animation: sk-shine 1.4s ease infinite;
  }

  .sk-line {
    display: block;
    height: 10px;
    border-radius: 5px;
    margin: 9px 10px 0;
    background: #f1f1f6;

    &.w80 {
      width: 78%;
    }

    &.w50 {
      width: 48%;
    }
  }
}

@keyframes sk-shine {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}
</style>

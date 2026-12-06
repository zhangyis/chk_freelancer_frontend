<template>
  <!-- 单一根节点：外层「广场 / 我的」用 v-show 切换，fragment 根会让 v-show 失效 -->
  <div class="works-page">
    <!-- 编辑/发布子页：保存后回列表并刷新 -->
    <WorkEditor v-if="view === 'editor'" :work-id="editingId" @back="backToList" @saved="onSaved" />

    <!-- 详情子页 -->
    <WorkDetail
      v-else-if="view === 'detail'"
      :work-id="viewingId"
      @back="backToList"
      @edit="openEditor"
      @deleted="backToList"
    />

    <div v-else class="works">
      <div class="tools-row">
        <span class="tools-tip">作品集是需求方筛选你的第一依据 · 视频 ≤ 60 秒</span>
        <van-button class="publish-btn" type="primary" size="small" round icon="plus" @click="openEditor()">
          发布
        </van-button>
      </div>

      <!-- O1：外层已有「广场 / 我的」分段器，这里不再 sticky，避免两层吸顶重叠 -->
      <van-tabs v-model:active="tab" @change="reload">
        <van-tab title="全部" />
        <van-tab title="图片" />
        <van-tab title="视频" />
        <van-tab title="剧本" />
      </van-tabs>

      <!-- 四态：loading -->
      <div v-if="loading" class="sk-list">
        <div v-for="n in 3" :key="n" class="sk-card">
          <div class="sk-cover"></div>
          <div class="sk-body">
            <i class="sk-line w70"></i>
            <i class="sk-line w40"></i>
            <i class="sk-line w90"></i>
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
          <van-button type="primary" size="small" round @click="openEditor()">上传第一个作品</van-button>
          <div class="hint">
            <p>发布须知</p>
            <ul>
              <li>视频 ≤60 秒、≤200MB，支持 mp4 / mov</li>
              <li>图片最多 9 张，支持 jpg / png / webp</li>
              <li>剧本类直接填写剧本文案</li>
            </ul>
          </div>
        </van-empty>
      </div>

      <!-- 四态：normal -->
      <div v-else class="list">
        <article
          v-for="(w, i) in list"
          :key="w.id"
          class="card work-card fl-press fl-rise"
          :style="{ animationDelay: Math.min(i, 6) * 35 + 'ms' }"
          @click="openDetail(w.id)"
        >
          <div class="wc-main">
            <div class="wc-cover">
              <img v-if="w.coverUrl" :src="w.coverUrl" alt="" loading="lazy" />
              <van-icon v-else :name="iconOf(w.workType)" class="ph" />
              <!-- U8：视频有封面时给播放角标；没封面给出提示，避免看起来像图片作品 -->
              <span v-if="w.workType === 'VIDEO' && w.coverUrl" class="play-badge">
                <van-icon name="play" />
              </span>
              <span v-else-if="w.workType === 'VIDEO'" class="ph-tip">无封面</span>
              <span v-if="w.workType === 'VIDEO' && w.duration" class="dur">{{ w.duration }}s</span>
            </div>

            <div class="wc-info">
              <div class="wc-head">
                <h3 class="wc-title">{{ w.title }}</h3>
                <span class="wc-status" :class="statusClass(w.status)">{{ w.statusText }}</span>
              </div>

              <!-- O1：审核通过的作品已在作品广场公开展示，这里明确告知作者 -->
              <div v-if="w.status === 'PASSED'" class="wc-square-tip">
                <van-icon name="shop-o" /> 已在广场展示
              </div>

              <div class="wc-tags">
                <span class="pill brand">{{ w.workTypeText }}</span>
                <span v-if="w.theme" class="pill">{{ w.theme }}</span>
                <span v-if="w.style" class="pill">{{ w.style }}</span>
                <span v-if="w.shotLevel" class="pill">{{ w.shotLevel }} 级</span>
              </div>

              <div class="wc-meta">
                <span v-if="w.assetCount">{{ w.assetCount }} 个素材</span>
                <span>{{ w.viewCount || 0 }} 浏览</span>
                <span>{{ w.likeCount || 0 }} 赞</span>
                <span>{{ w.collectCount || 0 }} 藏</span>
                <span class="wc-date">{{ datetime(w.createdTime) }}</span>
              </div>
            </div>
          </div>

          <div v-if="w.status === 'REJECTED' && w.auditRemark" class="wc-reject">
            驳回原因：{{ w.auditRemark }}
          </div>

          <div class="wc-actions" @click.stop>
            <van-button size="mini" plain type="primary" round @click="openDetail(w.id)">查看</van-button>
            <van-button size="mini" plain round @click="openEditor(w.id)">编辑</van-button>
            <van-button size="mini" plain type="danger" round @click="remove(w)">删除</van-button>
          </div>
        </article>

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
import { computed, onMounted, ref } from 'vue'
import { showConfirmDialog, showSuccessToast } from 'vant'
import { deleteWork, getWorkPage } from '@/features/work/api'
import { datetime } from '@/shared/format'
import WorkEditor from '@/features/work/views/editor.vue'
import WorkDetail from '@/features/work/views/detail.vue'

/** 与后端 workType 对齐 */
const TAB_TYPE = ['', 'IMAGE', 'VIDEO', 'SCRIPT']

/** 进入详情/编辑器时通知外层隐藏标题头（避免两层标题叠加） */
const emit = defineEmits(['detail-change'])

const view = ref('list')
const editingId = ref(null)
const viewingId = ref(null)

const tab = ref(0)
const loading = ref(false)
const loadingMore = ref(false)
const error = ref(false)
const list = ref([])
const pageNum = ref(1)
const pageSize = 10
const total = ref(0)

const pages = computed(() => Math.ceil(total.value / pageSize))
const emptyText = computed(() => (tab.value === 0 ? '还没有作品，先传一个' : '该类型下暂无作品'))

function iconOf(type) {
  if (type === 'VIDEO') return 'video-o'
  if (type === 'SCRIPT') return 'notes-o'
  return 'photo-o'
}

function statusClass(status) {
  return {
    PENDING: 'st-pending',
    PASSED: 'st-passed',
    REJECTED: 'st-rejected',
    OFF: 'st-off'
  }[status] || ''
}

function buildParams() {
  const p = { pageNum: pageNum.value, pageSize }
  const type = TAB_TYPE[tab.value]
  if (type) p.workType = type
  return p
}

async function load() {
  loading.value = true
  error.value = false
  try {
    const data = await getWorkPage(buildParams())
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
    const data = await getWorkPage({ ...buildParams(), pageNum: next })
    list.value = list.value.concat(data?.list || [])
    pageNum.value = next
    total.value = data?.total || total.value
  } catch (e) {
    // 拦截器已提示
  } finally {
    loadingMore.value = false
  }
}

function openEditor(id = null) {
  editingId.value = id
  view.value = 'editor'
  emit('detail-change', true)
}

function openDetail(id) {
  viewingId.value = id
  view.value = 'detail'
  emit('detail-change', true)
}

function backToList() {
  view.value = 'list'
  editingId.value = null
  viewingId.value = null
  emit('detail-change', false)
  reload()
}

function onSaved() {
  showSuccessToast('已提交审核')
  backToList()
}

async function remove(w) {
  try {
    await showConfirmDialog({
      title: '删除作品',
      message: `确定删除「${w.title}」？删除后不可恢复。`,
      confirmButtonText: '删除',
      confirmButtonColor: '#ff4d5e'
    })
  } catch (e) {
    return
  }
  try {
    await deleteWork(w.id)
    showSuccessToast('已删除')
    reload()
  } catch (e) {
    // 拦截器已提示
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.tools-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px var(--fl-gutter) 10px;

  .tools-tip {
    flex: 1;
    min-width: 0;
    font-size: 11px;
    color: var(--fl-ink-3);
    line-height: 1.5;
  }

  .publish-btn {
    flex-shrink: 0;
    padding: 0 14px;
    height: 30px;
    font-size: 12.5px;
  }
}

.list {
  padding: 12px 0 20px;
}

.work-card {
  padding: 14px;

  .wc-main {
    display: flex;
    gap: 12px;
  }

  .wc-cover {
    position: relative;
    width: 96px;
    height: 76px;
    border-radius: 12px;
    background: #f1f1f6;
    display: grid;
    place-items: center;
    overflow: hidden;
    flex-shrink: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .ph {
      font-size: 24px;
      color: #c8c9d6;
    }

    .ph-tip {
      position: absolute;
      left: 4px;
      bottom: 4px;
      font-size: 9px;
      color: #fff;
      background: rgba(24, 24, 39, 0.55);
      border-radius: 4px;
      padding: 0 4px;
    }

    .play-badge {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: rgba(24, 24, 39, 0.42);
      backdrop-filter: blur(6px);
      color: #fff;
      display: grid;
      place-items: center;
      font-size: 12px;
    }

    .dur {
      position: absolute;
      right: 4px;
      bottom: 4px;
      font-size: 9px;
      color: #fff;
      background: rgba(24, 24, 39, 0.55);
      border-radius: 4px;
      padding: 0 4px;
    }
  }

  .wc-info {
    flex: 1;
    min-width: 0;
  }

  .wc-head {
    display: flex;
    gap: 8px;
    align-items: flex-start;
  }

  .wc-title {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.42;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .wc-status {
    flex-shrink: 0;
    font-size: 10.5px;
    line-height: 1.5;
    border-radius: 999px;
    padding: 2px 8px;
    background: #f3f3f8;
    color: var(--fl-ink-3);

    &.st-pending {
      background: #fff5e6;
      color: #c47a12;
    }

    &.st-passed {
      background: #e9f8f0;
      color: #0e9f5b;
    }

    &.st-rejected {
      background: #fff0f1;
      color: var(--fl-danger);
    }

    &.st-off {
      background: #f3f3f8;
      color: var(--fl-ink-3);
    }
  }

  .wc-tags {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
    margin-top: 7px;
  }

  .wc-square-tip {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-top: 6px;
    font-size: 10.5px;
    color: #0e9f5b;
    background: #e9f8f0;
    border-radius: 999px;
    padding: 2px 8px;
  }

  .wc-meta {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 10.5px;
    color: var(--fl-ink-3);
    margin-top: 8px;

    .wc-date {
      color: #b9b9c7;
    }
  }

  .wc-reject {
    margin-top: 10px;
    font-size: 11.5px;
    color: var(--fl-danger);
    line-height: 1.6;
    background: #fff5f6;
    border-radius: 10px;
    padding: 8px 10px;
  }

  .wc-actions {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--fl-line);
  }
}

.more {
  padding: 6px var(--fl-gutter) 0;
}

.no-more {
  text-align: center;
  color: #b9b9c7;
  font-size: 11px;
  padding: 16px 0;
}

.hint {
  text-align: left;
  font-size: 12px;
  color: var(--fl-ink-3);
  line-height: 1.9;
  margin-top: 10px;

  ul {
    padding-left: 18px;
    margin: 6px 0;
  }
}

/* 骨架屏：横排封面 + 文案行，和真实卡片同结构 */
.sk-list {
  padding-top: 12px;
}

.sk-card {
  display: flex;
  gap: 12px;
  margin: 0 var(--fl-gutter) 12px;
  padding: 14px;
  border-radius: var(--fl-r);
  background: #fff;
  box-shadow: var(--fl-shadow-sm);

  .sk-cover {
    width: 96px;
    height: 76px;
    border-radius: 12px;
    flex-shrink: 0;
    background: #f1f1f6;
  }

  .sk-body {
    flex: 1;
    padding-top: 2px;
  }

  .sk-line {
    display: block;
    height: 11px;
    border-radius: 6px;
    background: #f1f1f6;

    & + .sk-line {
      margin-top: 9px;
    }

    &.w70 {
      width: 70%;
    }

    &.w40 {
      width: 40%;
    }

    &.w90 {
      width: 90%;
    }
  }
}
</style>

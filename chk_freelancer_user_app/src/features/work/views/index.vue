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
    <div class="page-head">
      <div class="head-row">
        <div class="head-text">
          <div class="title">我的作品</div>
          <div class="sub">作品集是企业筛选你的第一依据，视频 ≤60 秒</div>
        </div>
        <van-button type="primary" size="small" round icon="plus" @click="openEditor()">发布</van-button>
      </div>
    </div>

    <!-- O1：外层已有「广场 / 我的」吸顶 tab，这里不再 sticky，避免两层吸顶重叠 -->
    <van-tabs v-model:active="tab" @change="reload">
      <van-tab title="全部" />
      <van-tab title="图片" />
      <van-tab title="视频" />
      <van-tab title="剧本" />
    </van-tabs>

    <!-- 四态：loading -->
    <div v-if="loading" class="empty-wrap">
      <van-skeleton title :row="3" v-for="n in 3" :key="n" class="sk" />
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
          <p>发布须知：</p>
          <ul>
            <li>视频 ≤60 秒、≤200MB，支持 mp4 / mov</li>
            <li>图片最多 9 张，支持 jpg / png / webp</li>
            <li>剧本类直接填写剧本文案</li>
            <li>提交后进入平台审核，通过后才对企业可见</li>
          </ul>
        </div>
      </van-empty>
    </div>

    <!-- 四态：normal -->
    <div v-else class="list">
      <div v-for="w in list" :key="w.id" class="card work-card" @click="openDetail(w.id)">
        <div class="wc-main">
          <div class="wc-cover">
            <img v-if="w.coverUrl" :src="w.coverUrl" alt="" />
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
              <div class="wc-title">{{ w.title }}</div>
              <span class="wc-status" :class="statusClass(w.status)">{{ w.statusText }}</span>
            </div>
            <!-- O1：审核通过的作品已在作品广场公开展示，这里明确告知作者 -->
            <div v-if="w.status === 'PASSED'" class="wc-square-tip">
              <van-icon name="shop-o" /> 已在广场展示
            </div>
            <div class="wc-tags">
              <span class="tag">{{ w.workTypeText }}</span>
              <span v-if="w.theme" class="tag">{{ w.theme }}</span>
              <span v-if="w.style" class="tag">{{ w.style }}</span>
              <span v-if="w.shotLevel" class="tag">{{ w.shotLevel }} 级</span>
            </div>
            <div class="wc-meta">
              <span v-if="w.assetCount">{{ w.assetCount }} 个素材</span>
              <span>{{ w.viewCount || 0 }} 次浏览</span>
              <span>{{ w.likeCount || 0 }} 赞</span>
              <span>{{ w.collectCount || 0 }} 藏</span>
              <span>{{ w.commentCount || 0 }} 评</span>
              <span>{{ datetime(w.createdTime) }}</span>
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
import { computed, onMounted, ref } from 'vue'
import { showConfirmDialog, showSuccessToast } from 'vant'
import { deleteWork, getWorkPage } from '@/features/work/api'
import { datetime } from '@/shared/format'
import WorkEditor from '@/features/work/views/editor.vue'
import WorkDetail from '@/features/work/views/detail.vue'

/** 与后端 workType 对齐 */
const TAB_TYPE = ['', 'IMAGE', 'VIDEO', 'SCRIPT']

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
}

function openDetail(id) {
  viewingId.value = id
  view.value = 'detail'
}

function backToList() {
  view.value = 'list'
  editingId.value = null
  viewingId.value = null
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
      confirmButtonColor: '#ee0a24'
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
.head-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;

  .head-text {
    flex: 1;
    min-width: 0;
  }
}

.list {
  padding: 12px 0 20px;
}

.work-card {
  .wc-main {
    display: flex;
    gap: 10px;
  }

  .wc-cover {
    position: relative;
    width: 92px;
    height: 70px;
    border-radius: 8px;
    background: #f2f3f5;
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
      color: #c8c9cc;
    }

    .ph-tip {
      position: absolute;
      bottom: 4px;
      left: 4px;
      font-size: 10px;
      color: #969799;
      background: rgba(255, 255, 255, 0.85);
      border-radius: 3px;
      padding: 0 4px;
    }

    .play-badge {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.45);
      color: #fff;
      display: grid;
      place-items: center;
      font-size: 12px;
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
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.4;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .wc-status {
    flex-shrink: 0;
    font-size: 11px;
    border-radius: 3px;
    padding: 1px 6px;
    background: #f2f3f5;
    color: #646566;

    &.st-pending {
      background: #fff7e8;
      color: #ff8f1f;
    }

    &.st-passed {
      background: #e8f7ee;
      color: #07c160;
    }

    &.st-rejected {
      background: #ffece8;
      color: #ee0a24;
    }

    &.st-off {
      background: #f2f3f5;
      color: #969799;
    }
  }

  .wc-tags {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
    margin-top: 6px;
    .tag {
      font-size: 10.5px;
      color: #5b4be8;
      background: #f0edff;
      border-radius: 3px;
      padding: 1px 6px;
    }
  }

  .wc-square-tip {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-top: 6px;
    font-size: 10.5px;
    color: #07c160;
    background: #e8f7ee;
    border-radius: 3px;
    padding: 1px 6px;
  }

  .wc-meta {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    font-size: 11px;
    color: #969799;
    margin-top: 6px;
  }

  .wc-reject {
    margin-top: 8px;
    font-size: 11.5px;
    color: #ee0a24;
    line-height: 1.6;
  }

  .wc-actions {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid #f2f3f5;
  }
}

.more {
  padding: 8px 16px 0;
}

.no-more {
  text-align: center;
  color: #c8c9cc;
  font-size: 11px;
  padding: 14px 0;
}

.sk {
  margin-bottom: 12px;
}

.hint {
  text-align: left;
  font-size: 12px;
  color: #969799;
  line-height: 1.9;
  margin-top: 10px;

  ul {
    padding-left: 18px;
    margin: 6px 0;
  }
}
</style>

<template>
  <div class="detail">
    <van-nav-bar title="作品详情" left-arrow @click-left="$emit('back')">
      <template v-if="data.mine" #right>
        <span class="edit" @click="$emit('edit', data.id)">编辑</span>
      </template>
      <template v-else-if="data.id" #right>
        <span class="report-link" @click="showReport = true">举报</span>
      </template>
    </van-nav-bar>

    <div v-if="loading" class="empty-wrap">
      <van-skeleton title :row="6" />
    </div>

    <div v-else-if="error" class="empty-wrap">
      <van-empty image="error" description="作品不存在或加载失败">
        <van-button type="primary" size="small" round @click="load">重新加载</van-button>
      </van-empty>
    </div>

    <template v-else>
      <!-- 视频：有封面则作为 poster（U8），无封面时播放器黑屏，下方给一行提示 -->
      <div v-if="data.workType === 'VIDEO' && videoAsset" class="media">
        <video :src="videoAsset.url"
               :poster="videoAsset.coverUrl || data.coverUrl || undefined"
               controls playsinline class="player" />
        <div v-if="!videoAsset.coverUrl && !data.coverUrl" class="no-cover-tip">
          该视频暂无封面，可直接播放观看
        </div>
      </div>

      <!-- 图片：轮播，点击看大图 -->
      <div v-else-if="data.workType === 'IMAGE' && images.length" class="media">
        <van-swipe :loop="images.length > 1" indicator-color="#fff" class="swipe">
          <van-swipe-item v-for="(img, i) in images" :key="img.id || i">
            <img :src="img.url" alt="" class="swipe-img" @click="preview(i)" />
          </van-swipe-item>
        </van-swipe>
        <div class="swipe-count">{{ images.length }} 张</div>
      </div>

      <!-- 剧本：正文 -->
      <div v-if="data.workType === 'SCRIPT'" class="card script-card">
        <div class="script-title">剧本文案</div>
        <pre class="script-body">{{ data.content || '（暂无正文）' }}</pre>
      </div>

      <div class="card">
        <div class="d-head">
          <div class="d-title">{{ data.title }}</div>
          <span class="d-status" :class="statusClass(data.status)">{{ data.statusText }}</span>
        </div>

        <div class="d-tags">
          <span class="tag">{{ data.workTypeText }}</span>
          <span v-if="data.theme" class="tag">{{ data.theme }}</span>
          <span v-if="data.style" class="tag">{{ data.style }}</span>
          <span v-if="data.shotLevel" class="tag">{{ data.shotLevel }} 级</span>
          <span v-if="data.duration" class="tag">{{ data.duration }} 秒</span>
        </div>

        <div v-if="data.description" class="d-desc">{{ data.description }}</div>

        <!-- O1：广场进来看他人作品时展示作者 -->
        <div v-if="!data.mine && data.authorName" class="d-author">
          <img v-if="data.authorAvatar" :src="data.authorAvatar" alt="" class="d-avatar" />
          <van-icon v-else name="user-o" class="d-avatar ph" />
          <span class="d-name">{{ data.authorName }}</span>
          <span v-if="data.authorLevelText" class="d-level" :class="'lv-' + (data.authorLevel || '').toLowerCase()">
            {{ data.authorLevelText }}
          </span>
        </div>

        <div v-if="data.status === 'REJECTED' && data.auditRemark" class="d-reject">
          驳回原因：{{ data.auditRemark }}
        </div>

        <div class="d-meta">
          <span>{{ data.viewCount || 0 }} 次浏览</span>
          <span>创建于 {{ datetime(data.createdTime) }}</span>
        </div>
        <div class="d-meta">
          <span>更新于 {{ datetime(data.updatedTime) }}</span>
        </div>

        <div v-if="data.status === 'PENDING'" class="d-notice">
          作品正在审核中，通过后会出现在企业可见的作品集里。
        </div>

        <!-- O1：作者侧明确告知已上广场 -->
        <div v-if="data.mine && data.status === 'PASSED'" class="d-notice d-pass">
          作品已通过审核，已在作品广场公开展示，其他用户可点赞、收藏、评论。
        </div>
      </div>

      <!-- U2 互动：点赞 / 收藏 / 评论（作者本人只读计数，不可自赞） -->
      <WorkInteraction
        v-if="data.id"
        :work-id="data.id"
        :mine="!!data.mine"
        :can-interact="!!data.canInteract"
        :liked="!!data.liked"
        :collected="!!data.collected"
        :like-count="data.likeCount || 0"
        :collect-count="data.collectCount || 0"
        :comment-count="data.commentCount || 0"
      />

      <div v-if="data.mine" class="footer">
        <van-button block round plain type="danger" :loading="removing" @click="remove">删除作品</van-button>
      </div>
    </template>

    <!-- U3 举报：他人作品可举报，作者本人不显示入口 -->
    <ReportDialog v-model:show="showReport" target-type="WORK" :target-id="data.id" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { showConfirmDialog, showImagePreview, showSuccessToast } from 'vant'
import { deleteWork, getWorkDetail } from '@/features/work/api'
import WorkInteraction from '@/features/work/components/work-interaction.vue'
import ReportDialog from '@/features/report/components/report-dialog.vue'
import { datetime } from '@/shared/format'

const props = defineProps({
  workId: { type: [Number, String], required: true }
})
const emit = defineEmits(['back', 'edit', 'deleted'])

const loading = ref(false)
const removing = ref(false)
const error = ref(false)
const data = ref({})
const showReport = ref(false)

const images = computed(() =>
  (data.value.assets || []).filter((a) => a.assetType === 'IMAGE' && a.url)
)
const videoAsset = computed(() => (data.value.assets || []).find((a) => a.assetType === 'VIDEO'))

function statusClass(status) {
  return {
    PENDING: 'st-pending',
    PASSED: 'st-passed',
    REJECTED: 'st-rejected',
    OFF: 'st-off'
  }[status] || ''
}

function preview(index) {
  showImagePreview({
    images: images.value.map((a) => a.url),
    startPosition: index,
    closeable: true
  })
}

async function load() {
  loading.value = true
  error.value = false
  try {
    data.value = (await getWorkDetail(props.workId)) || {}
  } catch (e) {
    error.value = true
  } finally {
    loading.value = false
  }
}

async function remove() {
  try {
    await showConfirmDialog({
      title: '删除作品',
      message: `确定删除「${data.value.title}」？删除后不可恢复。`,
      confirmButtonText: '删除',
      confirmButtonColor: '#ee0a24'
    })
  } catch (e) {
    return
  }
  removing.value = true
  try {
    await deleteWork(data.value.id)
    showSuccessToast('已删除')
    emit('deleted')
  } catch (e) {
    // 拦截器已提示
  } finally {
    removing.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.edit {
  font-size: 14px;
  color: #5b4be8;
}

.report-link {
  font-size: 14px;
  color: #969799;
}

.media {
  position: relative;
  background: #000;

  .player {
    width: 100%;
    max-height: 60vh;
    display: block;
    background: #000;
  }

  .no-cover-tip {
    position: absolute;
    left: 10px;
    bottom: 8px;
    padding: 2px 8px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.14);
    color: #fff;
    font-size: 11px;
    pointer-events: none;
  }

  .swipe {
    width: 100%;
    height: 260px;
  }

  .swipe-img {
    width: 100%;
    height: 260px;
    object-fit: contain;
    background: #000;
  }

  .swipe-count {
    position: absolute;
    right: 10px;
    bottom: 10px;
    font-size: 11px;
    color: #fff;
    background: rgba(0, 0, 0, 0.5);
    border-radius: 10px;
    padding: 1px 8px;
  }
}

.detail .card:first-of-type {
  margin-top: 10px;
}

.script-card {
  .script-title {
    font-size: 13px;
    font-weight: 600;
    margin-bottom: 8px;
  }

  .script-body {
    margin: 0;
    white-space: pre-wrap;
    word-break: break-word;
    font-family: inherit;
    font-size: 13px;
    line-height: 1.9;
    color: #323233;
  }
}

.d-head {
  display: flex;
  gap: 8px;
  align-items: flex-start;
}

.d-title {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
}

.d-status {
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

.d-tags {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin-top: 8px;

  .tag {
    font-size: 10.5px;
    color: #5b4be8;
    background: #f0edff;
    border-radius: 3px;
    padding: 1px 6px;
  }
}

.d-desc {
  margin-top: 10px;
  font-size: 13px;
  line-height: 1.8;
  color: #646566;
  white-space: pre-wrap;
}

.d-author {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  font-size: 12px;
  color: #646566;

  .d-avatar {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    object-fit: cover;

    &.ph {
      display: grid;
      place-items: center;
      background: #f2f3f5;
      color: #c8c9cc;
      font-size: 12px;
    }
  }

  .d-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* O2：作者等级徽章（与广场同口径） */
  .d-level {
    flex-shrink: 0;
    font-size: 10px;
    line-height: 1;
    padding: 2px 5px;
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

.d-reject {
  margin-top: 10px;
  font-size: 12px;
  color: #ee0a24;
  line-height: 1.7;
}

.d-meta {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 11px;
  color: #969799;
  margin-top: 8px;
}

.d-notice {
  margin-top: 10px;
  font-size: 11.5px;
  color: #ff8f1f;
  background: #fff7e8;
  border-radius: 6px;
  padding: 8px 10px;
  line-height: 1.6;

  &.d-pass {
    color: #07c160;
    background: #e8f7ee;
  }
}

.footer {
  padding: 6px 16px calc(20px + env(safe-area-inset-bottom, 0px));
}
</style>

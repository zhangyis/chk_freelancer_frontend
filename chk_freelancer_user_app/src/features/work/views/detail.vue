<template>
  <div class="detail">
    <van-nav-bar title="作品详情" left-arrow @click-left="$emit('back')">
      <template #right>
        <div class="nav-right">
          <!-- O15：分享入口常驻；编辑/举报按身份二选一，避免右上角堆三个按钮 -->
          <span v-if="data.id" class="share-btn" @click="shareOpen = true">
            <van-icon name="share-o" />
          </span>
          <span v-if="data.mine" class="edit" @click="$emit('edit', data.id)">编辑</span>
          <span v-else-if="data.id" class="report-link" @click="showReport = true">举报</span>
        </div>
      </template>
    </van-nav-bar>

    <div v-if="loading" class="sk-wrap">
      <div class="sk-media"></div>
      <div class="sk-card">
        <i class="sk-line w70"></i>
        <i class="sk-line w40"></i>
        <i class="sk-line w90"></i>
        <i class="sk-line w60"></i>
      </div>
    </div>

    <div v-else-if="error" class="empty-wrap">
      <van-empty image="error" description="作品不存在或加载失败">
        <van-button type="primary" size="small" round @click="load">重新加载</van-button>
      </van-empty>
    </div>

    <template v-else>
      <!-- 视频：有封面则作为 poster（U8），无封面时播放器黑屏，下方给一行提示 -->
      <div v-if="data.workType === 'VIDEO' && videoAsset" class="media video-media">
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
        <div class="swipe-count">
          <van-icon name="photo-o" />
          {{ images.length }} 张
        </div>
      </div>

      <!-- 剧本：正文 -->
      <div v-if="data.workType === 'SCRIPT'" class="card script-card">
        <div class="script-title">剧本文案</div>
        <pre class="script-body">{{ data.content || '（暂无正文）' }}</pre>
      </div>

      <div class="card info-card">
        <div class="d-head">
          <h1 class="d-title">{{ data.title }}</h1>
          <span class="d-status" :class="statusClass(data.status)">{{ data.statusText }}</span>
        </div>

        <div class="d-tags">
          <span class="pill brand">{{ data.workTypeText }}</span>
          <span v-if="data.theme" class="pill">{{ data.theme }}</span>
          <span v-if="data.style" class="pill">{{ data.style }}</span>
          <span v-if="data.shotLevel" class="pill">{{ data.shotLevel }} 级</span>
          <span v-if="data.duration" class="pill">{{ data.duration }} 秒</span>
        </div>

        <!-- O1：广场进来看他人作品时展示作者 -->
        <div v-if="!data.mine && data.authorName" class="d-author">
          <span class="d-avatar">
            <i>{{ (data.authorName || '创').slice(0, 1) }}</i>
            <img v-if="data.authorAvatar" :src="data.authorAvatar" alt="" @error="hideAvatar" />
          </span>
          <div class="d-author-text">
            <span class="d-name">{{ data.authorName }}</span>
            <span class="d-author-sub">创作者</span>
          </div>
          <span v-if="data.authorLevelText" class="d-level" :class="'lv-' + (data.authorLevel || '').toLowerCase()">
            {{ data.authorLevelText }}
          </span>
        </div>

        <div v-if="data.description" class="d-desc">{{ data.description }}</div>

        <div v-if="data.status === 'REJECTED' && data.auditRemark" class="d-reject">
          驳回原因：{{ data.auditRemark }}
        </div>

        <div class="d-metas">
          <span><van-icon name="eye-o" /> {{ data.viewCount || 0 }} 次浏览</span>
          <span><van-icon name="clock-o" /> {{ datetime(data.createdTime) }}</span>
        </div>

        <div v-if="data.status === 'PENDING'" class="d-notice">
          作品正在审核中，通过后会出现在企业可见的作品集里。
        </div>

        <!-- O1：作者侧明确告知已上广场 -->
        <div v-if="data.mine && data.status === 'PASSED'" class="d-notice d-pass">
          <van-icon name="passed" />
          <span>已通过审核，正在作品广场公开展示，其他用户可点赞、收藏、评论。</span>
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

    <!-- O15：分享弹层（复制链接 + 二维码） -->
    <ShareSheet v-model="shareOpen" type="work" :id="data.id" :title="data.title" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { showConfirmDialog, showImagePreview, showSuccessToast } from 'vant'
import { deleteWork, getWorkDetail } from '@/features/work/api'
import WorkInteraction from '@/features/work/components/work-interaction.vue'
import ReportDialog from '@/features/report/components/report-dialog.vue'
import ShareSheet from '@/features/share/components/share-sheet.vue'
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
const shareOpen = ref(false)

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

/** 头像加载失败时隐藏图片，露出首字底色，避免破图 */
function hideAvatar(e) {
  e.target.style.display = 'none'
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
      confirmButtonColor: '#ff4d5e'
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
.detail {
  min-height: 100vh;
  padding-bottom: calc(28px + env(safe-area-inset-bottom, 0px));
}

.edit {
  font-size: 14px;
  color: var(--fl-brand);
  font-weight: 500;
}

/* O15：右上角「分享 + 编辑/举报」，375 宽下也不挤压标题 */
.nav-right {
  display: flex;
  align-items: center;
  gap: 12px;

  .share-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: #f4f4f8;
    color: var(--fl-ink-2);
    font-size: 15px;
  }
}

.report-link {
  font-size: 13px;
  color: var(--fl-ink-3);
}

/* ---------------------------------------------------------------- 媒体 */
.media {
  position: relative;
  margin: 0 var(--fl-gutter);
  border-radius: var(--fl-r-lg);
  overflow: hidden;
  background: #0d0d14;
  box-shadow: 0 12px 28px rgba(24, 24, 39, 0.14);

  .player {
    width: 100%;
    max-height: 62vh;
    display: block;
    background: #000;
  }

  .swipe,
  .swipe-img {
    width: 100%;
    aspect-ratio: 4 / 3;
    height: auto;
    display: block;
  }

  .swipe-img {
    object-fit: cover;
  }

  .swipe-count {
    position: absolute;
    right: 10px;
    bottom: 10px;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 10.5px;
    color: #fff;
    background: rgba(24, 24, 39, 0.45);
    border-radius: 999px;
    padding: 3px 9px;
    backdrop-filter: blur(6px);
  }

  .no-cover-tip {
    position: absolute;
    left: 10px;
    bottom: 10px;
    padding: 3px 9px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.16);
    color: #fff;
    font-size: 10.5px;
    pointer-events: none;
    backdrop-filter: blur(6px);
  }
}

.video-media {
  background: #000;
}

.script-card {
  margin-top: 12px;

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
    color: var(--fl-ink-2);
  }
}

/* ---------------------------------------------------------------- 信息卡 */
.info-card {
  margin-top: 12px;
}

.d-head {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.d-title {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.36;
  letter-spacing: -0.4px;
}

.d-status {
  flex-shrink: 0;
  font-size: 10.5px;
  line-height: 1.6;
  border-radius: 999px;
  padding: 2px 9px;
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

.d-tags {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin-top: 10px;
}

.d-desc {
  margin-top: 12px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--fl-ink-2);
  white-space: pre-wrap;
}

.d-author {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--fl-soft-2);

  .d-avatar {
    position: relative;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;
    background: #ececf3;

    i {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      font-style: normal;
      font-size: 13px;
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

  .d-author-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;

    .d-name {
      font-size: 13px;
      font-weight: 600;
      color: var(--fl-ink);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .d-author-sub {
      font-size: 10.5px;
      color: var(--fl-ink-3);
      margin-top: 1px;
    }
  }

  /* O2：作者等级徽章（与广场同口径） */
  .d-level {
    flex-shrink: 0;
    font-size: 10px;
    line-height: 1.5;
    padding: 2px 7px;
    border-radius: 999px;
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
  margin-top: 12px;
  font-size: 12px;
  color: var(--fl-danger);
  line-height: 1.7;
  background: #fff5f6;
  border-radius: 10px;
  padding: 9px 11px;
}

.d-metas {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  font-size: 10.5px;
  color: var(--fl-ink-3);
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--fl-line);

  span {
    display: inline-flex;
    align-items: center;
    gap: 3px;

    .van-icon {
      font-size: 12px;
    }
  }
}

.d-notice {
  display: flex;
  gap: 5px;
  align-items: flex-start;
  margin-top: 12px;
  font-size: 11.5px;
  color: #c47a12;
  background: #fff8eb;
  border-radius: 10px;
  padding: 9px 11px;
  line-height: 1.65;

  &.d-pass {
    color: #0e9f5b;
    background: #e9f8f0;
  }
}

.footer {
  padding: 4px var(--fl-gutter) 0;

  :deep(.van-button--plain.van-button--danger) {
    border-color: #ffd9dd;
    color: var(--fl-danger);
    background: #fff;
    font-size: 13px;
  }
}

/* ---------------------------------------------------------------- 骨架屏 */
.sk-wrap {
  padding-top: 12px;
}

.sk-media {
  margin: 0 var(--fl-gutter) 12px;
  aspect-ratio: 4 / 3;
  border-radius: var(--fl-r-lg);
  background: linear-gradient(120deg, #ececf3 20%, #f8f8fc 40%, #ececf3 60%);
  background-size: 300% 100%;
  animation: sk-shine 1.4s ease infinite;
}

.sk-card {
  margin: 0 var(--fl-gutter);
  padding: 16px;
  border-radius: var(--fl-r);
  background: #fff;

  .sk-line {
    display: block;
    height: 12px;
    border-radius: 6px;
    background: #f1f1f6;

    & + .sk-line {
      margin-top: 11px;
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

    &.w60 {
      width: 60%;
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

<template>
  <div class="sp">
    <!-- 顶部：品牌 + 分享。分享按钮固定宽度，375/390/430 下都不会挤压标题 -->
    <header class="sp-head">
      <span class="sp-brand">辰漫坊</span>
      <button v-if="d" type="button" class="sp-share" @click="shareOpen = true">
        <van-icon name="share-o" />
        <span>分享</span>
      </button>
    </header>

    <div v-if="loading" class="sp-skel">
      <div class="sk-media"></div>
      <div class="sk-card">
        <i class="sk-line w70"></i>
        <i class="sk-line w40"></i>
        <i class="sk-line w90"></i>
      </div>
    </div>

    <div v-else-if="error" class="sp-fail">
      <van-empty image="error" :description="errMsg">
        <van-button type="primary" size="small" round @click="goHome">打开辰漫坊看更多作品</van-button>
      </van-empty>
    </div>

    <template v-else>
      <!-- 封面 / 视频：微信内可直接看，无需登录 -->
      <div v-if="video" class="sp-media">
        <video :src="video.url" :poster="video.coverUrl || d.coverUrl || undefined" controls playsinline class="sp-player" />
      </div>
      <div v-else-if="cover" class="sp-media">
        <img :src="cover" alt="" class="sp-cover" />
      </div>

      <section class="sp-card">
        <h1 class="sp-title">{{ d.title }}</h1>

        <div class="sp-tags">
          <span class="pill brand">{{ d.workTypeText }}</span>
          <span v-if="d.theme" class="pill">{{ d.theme }}</span>
          <span v-if="d.style" class="pill">{{ d.style }}</span>
          <span v-if="d.shotLevel" class="pill">{{ d.shotLevel }} 级</span>
        </div>

        <div class="sp-stats">
          <span><van-icon name="like-o" /> {{ d.likeCount || 0 }}</span>
          <span><van-icon name="star-o" /> {{ d.collectCount || 0 }}</span>
          <span><van-icon name="comment-o" /> {{ d.commentCount || 0 }}</span>
          <span class="muted"><van-icon name="eye-o" /> {{ d.viewCount || 0 }}</span>
        </div>

        <p v-if="d.description" class="sp-desc">{{ d.description }}</p>

        <!-- 作者行：点进作者主页（同样是免登录可看的分享页） -->
        <div v-if="d.authorId" class="sp-author" @click="goAuthor">
          <span class="sp-avatar">
            <i>{{ (d.authorName || '创').slice(0, 1) }}</i>
            <img v-if="d.authorAvatar" :src="d.authorAvatar" alt="" @error="hideAvatar" />
          </span>
          <div class="sp-author-text">
            <span class="sp-name">{{ d.authorName || '创作者' }}</span>
            <span class="sp-sub">创作者 · 作品广场</span>
          </div>
          <span v-if="d.authorLevelText" class="sp-level" :class="'lv-' + (d.authorLevel || '').toLowerCase()">
            {{ d.authorLevelText }}
          </span>
          <van-icon name="arrow" class="sp-arrow" />
        </div>

        <p class="sp-foot">来自辰漫坊 · {{ datetime(d.createdTime) }}</p>
      </section>

      <AppCta />
      <ShareSheet v-model="shareOpen" type="work" :id="workId" :title="d.title" />
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getWorkShare } from '@/features/share/api'
import ShareSheet from '@/features/share/components/share-sheet.vue'
import AppCta from '@/features/share/components/app-cta.vue'
import { datetime } from '@/shared/format'
import { setShareMeta } from '@/shared/share'

const route = useRoute()
const router = useRouter()

const workId = route.params.id
const loading = ref(true)
const error = ref(false)
const errMsg = ref('作品不存在或已下架')
const d = ref(null)
const shareOpen = ref(false)

const cover = computed(() => d.value?.coverUrl || firstImage.value || '')
const firstImage = computed(() => (d.value?.assets || []).find((a) => a.assetType === 'IMAGE' && a.url)?.url || '')
const video = computed(() => (d.value?.assets || []).find((a) => a.assetType === 'VIDEO' && a.url) || null)

function hideAvatar(e) {
  e.target.style.display = 'none'
}

function goAuthor() {
  if (d.value?.authorId) router.push(`/share/author/${d.value.authorId}`)
}

function goHome() {
  router.replace('/hall')
}

async function load() {
  loading.value = true
  error.value = false
  try {
    const res = await getWorkShare(workId)
    if (!res) {
      error.value = true
      return
    }
    d.value = res
    // 微信/浏览器分享卡与标签页标题按当前作品动态设置
    setShareMeta(
      `${res.title} · 辰漫坊`,
      res.description || `${res.authorName || '创作者'}的${res.workTypeText || '作品'}，来自辰漫坊作品广场`
    )
  } catch (e) {
    error.value = true
    errMsg.value = e?.message && e.message.length < 30 ? e.message : '作品不存在或已下架'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.sp {
  min-height: 100vh;
  /* 底部 CTA + 全局 tabbar 预留区，保证内容不被遮挡 */
  padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px));
  background: var(--fl-bg);
}

.sp-head {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px var(--fl-gutter);
  background: rgba(244, 244, 248, 0.92);
  backdrop-filter: saturate(180%) blur(12px);

  .sp-brand {
    font-size: 15px;
    font-weight: 700;
    letter-spacing: -0.3px;
    color: var(--fl-ink);
  }

  .sp-share {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 28px;
    padding: 0 12px;
    border: 0;
    border-radius: 999px;
    background: #fff;
    color: var(--fl-brand);
    font-size: 12.5px;
    font-weight: 600;
    box-shadow: var(--fl-shadow-sm);
  }
}

.sp-media {
  margin: 0 var(--fl-gutter) 12px;
  border-radius: var(--fl-r-lg);
  overflow: hidden;
  background: #0d0d14;
  box-shadow: 0 12px 28px rgba(24, 24, 39, 0.14);

  .sp-cover {
    display: block;
    width: 100%;
    max-height: 64vh;
    object-fit: cover;
  }

  .sp-player {
    display: block;
    width: 100%;
    max-height: 62vh;
    background: #000;
  }
}

.sp-card {
  margin: 0 var(--fl-gutter) 14px;
  padding: 16px;
  border-radius: var(--fl-r-lg);
  background: #fff;
  box-shadow: var(--fl-shadow-sm);
}

.sp-title {
  margin: 0;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.36;
  letter-spacing: -0.4px;
  word-break: break-word;
}

.sp-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 10px;

  .pill {
    padding: 2px 9px;
    border-radius: 999px;
    background: #f4f4f8;
    color: var(--fl-ink-2);
    font-size: 10.5px;
    line-height: 1.7;

    &.brand {
      background: var(--fl-soft);
      color: var(--fl-brand);
      font-weight: 500;
    }
  }
}

.sp-stats {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 12px;
  font-size: 12.5px;
  color: var(--fl-ink-2);

  .van-icon {
    margin-right: 2px;
    font-size: 14px;
  }

  .muted {
    color: var(--fl-ink-3);
  }
}

.sp-desc {
  margin: 12px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--fl-ink-2);
  white-space: pre-wrap;
  word-break: break-word;
}

.sp-author {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
  padding: 12px;
  border-radius: 14px;
  background: #f8f8fc;

  .sp-avatar {
    position: relative;
    flex-shrink: 0;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    overflow: hidden;
    background: var(--fl-grad-cta);
    display: grid;
    place-items: center;

    i {
      font-style: normal;
      font-size: 15px;
      font-weight: 600;
      color: #fff;
    }

    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .sp-author-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;

    .sp-name {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--fl-ink);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .sp-sub {
      font-size: 10.5px;
      color: var(--fl-ink-3);
      margin-top: 1px;
    }
  }

  .sp-level {
    flex-shrink: 0;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 10px;
    background: #f0ecff;
    color: var(--fl-brand);
  }

  .sp-arrow {
    flex-shrink: 0;
    color: var(--fl-ink-3);
    font-size: 12px;
  }
}

.sp-foot {
  margin: 14px 0 0;
  font-size: 10.5px;
  color: #b9b9c7;
  text-align: center;
}

.sp-fail {
  padding-top: 40px;
}

/* 骨架屏：分享页是首屏直出的公开页，弱网（微信 4G）下必须先给结构，不能白屏 */
.sp-skel {
  padding: 0 var(--fl-gutter);

  .sk-media {
    height: 210px;
    border-radius: var(--fl-r-lg);
    background: linear-gradient(100deg, #eee 25%, #f6f6f9 37%, #eee 63%);
    background-size: 400% 100%;
    animation: sk-load 1.4s ease infinite;
  }

  .sk-card {
    margin-top: 12px;
    padding: 16px;
    border-radius: var(--fl-r-lg);
    background: #fff;
  }

  .sk-line {
    display: block;
    height: 12px;
    margin-bottom: 10px;
    border-radius: 6px;
    background: #f1f1f6;

    &.w70 { width: 70%; }
    &.w40 { width: 40%; }
    &.w90 { width: 90%; }
  }
}

@keyframes sk-load {
  0% { background-position: 100% 50%; }
  100% { background-position: 0 50%; }
}
</style>

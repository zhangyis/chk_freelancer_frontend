<template>
  <div class="sp">
    <header class="sp-head">
      <span class="sp-brand">创作者主页</span>
      <button v-if="d" type="button" class="sp-share" @click="shareOpen = true">
        <van-icon name="share-o" />
        <span>分享</span>
      </button>
    </header>

    <div v-if="loading" class="sp-skel">
      <div class="sk-card">
        <i class="sk-line w40"></i>
        <i class="sk-line w70"></i>
      </div>
    </div>

    <div v-else-if="error" class="sp-fail">
      <van-empty image="error" :description="errMsg">
        <van-button type="primary" size="small" round @click="goHome">打开辰汇客</van-button>
      </van-empty>
    </div>

    <template v-else>
      <section class="sp-hero">
        <span class="sp-avatar">
          <i>{{ (d.authorName || '创').slice(0, 1) }}</i>
          <img v-if="d.authorAvatar" :src="d.authorAvatar" alt="" @error="hideAvatar" />
        </span>
        <h1 class="sp-name">{{ d.authorName || '创作者' }}</h1>
        <div class="sp-badges">
          <span v-if="d.authorLevelText" class="lv" :class="'lv-' + (d.authorLevel || '').toLowerCase()">
            {{ d.authorLevelText }}
          </span>
          <span class="wk">{{ d.workCount || 0 }} 件作品</span>
        </div>
      </section>

      <div v-if="works.length" class="sp-grid">
        <div v-for="w in works" :key="w.id" class="sp-item" @click="goWork(w.id)">
          <div class="it-cover">
            <img v-if="w.coverUrl" :src="w.coverUrl" alt="" loading="lazy" />
            <div v-else class="it-ph"><van-icon name="picture" /></div>
            <span v-if="w.workType === 'VIDEO'" class="it-badge"><van-icon name="play" /> 视频</span>
          </div>
          <p class="it-title">{{ w.title }}</p>
          <p class="it-meta">
            <van-icon name="like-o" /> {{ w.likeCount || 0 }}
            <span class="dot">·</span>
            <van-icon name="star-o" /> {{ w.collectCount || 0 }}
          </p>
        </div>
      </div>

      <div v-else class="sp-empty">
        <van-empty description="这位创作者还没有公开展示的作品" />
      </div>

      <AppCta />
      <ShareSheet v-model="shareOpen" type="author" :id="authorId" :title="d.authorName" />
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getAuthorShare } from '@/features/share/api'
import ShareSheet from '@/features/share/components/share-sheet.vue'
import AppCta from '@/features/share/components/app-cta.vue'
import { setShareMeta } from '@/shared/share'

const route = useRoute()
const router = useRouter()

const authorId = route.params.id
const loading = ref(true)
const error = ref(false)
const errMsg = ref('作者不存在或已注销')
const d = ref(null)
const shareOpen = ref(false)

const works = computed(() => d.value?.works || [])

function hideAvatar(e) {
  e.target.style.display = 'none'
}

function goWork(id) {
  router.push(`/share/work/${id}`)
}

function goHome() {
  router.replace('/hall')
}

async function load() {
  loading.value = true
  error.value = false
  try {
    const res = await getAuthorShare(authorId)
    if (!res) {
      error.value = true
      return
    }
    d.value = res
    setShareMeta(
      `${res.authorName || '创作者'}的主页 · 辰汇客`,
      `${res.authorName || '创作者'}在辰汇客发布了 ${res.workCount || 0} 件作品，来看看`
    )
  } catch (e) {
    error.value = true
    errMsg.value = e?.message && e.message.length < 30 ? e.message : '作者不存在或已注销'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.sp {
  min-height: 100vh;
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

.sp-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 18px var(--fl-gutter) 20px;

  .sp-avatar {
    position: relative;
    width: 68px;
    height: 68px;
    border-radius: 50%;
    overflow: hidden;
    background: var(--fl-grad-cta);
    display: grid;
    place-items: center;
    box-shadow: 0 10px 24px rgba(106, 92, 255, 0.24);

    i {
      font-style: normal;
      font-size: 26px;
      font-weight: 700;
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

  .sp-name {
    margin: 10px 0 0;
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.3px;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sp-badges {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 6px;

    .lv {
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 10.5px;
      background: #f0ecff;
      color: var(--fl-brand);
    }

    .wk {
      font-size: 11px;
      color: var(--fl-ink-3);
    }
  }
}

/* 双列作品网格：与广场同一套卡片语言，375 宽下也不会挤成三行标题 */
.sp-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding: 0 var(--fl-gutter);
}

.sp-item {
  min-width: 0;
  border-radius: 14px;
  overflow: hidden;
  background: #fff;
  box-shadow: var(--fl-shadow-sm);

  .it-cover {
    position: relative;
    aspect-ratio: 4 / 3;
    background: #f2f2f7;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .it-ph {
      width: 100%;
      height: 100%;
      display: grid;
      place-items: center;
      color: #c9c9d6;
      font-size: 24px;
    }

    .it-badge {
      position: absolute;
      left: 6px;
      top: 6px;
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 1px 7px;
      border-radius: 999px;
      background: rgba(13, 13, 20, 0.62);
      color: #fff;
      font-size: 9.5px;
    }
  }

  .it-title {
    margin: 8px 9px 0;
    font-size: 12.5px;
    font-weight: 500;
    line-height: 1.4;
    color: var(--fl-ink);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .it-meta {
    display: flex;
    align-items: center;
    gap: 3px;
    margin: 6px 9px 10px;
    font-size: 10.5px;
    color: var(--fl-ink-3);

    .dot {
      margin: 0 2px;
    }
  }
}

.sp-empty {
  padding-top: 10px;
}

.sp-fail {
  padding-top: 40px;
}

.sp-skel {
  padding: 0 var(--fl-gutter);

  .sk-card {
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

    &.w40 { width: 40%; }
    &.w70 { width: 70%; }
  }
}
</style>

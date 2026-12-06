<template>
  <div class="interaction">
    <!-- 互动动作栏：点赞 / 收藏 / 评论 -->
    <div class="actions">
      <button class="act like" :class="{ active: state.liked }" :disabled="!canInteract || busy.like" @click="toggle('like')">
        <van-icon :name="state.liked ? 'like' : 'like-o'" />
        <span class="num">{{ state.likeCount }}</span>
      </button>
      <button class="act collect" :class="{ active: state.collected }" :disabled="!canInteract || busy.collect" @click="toggle('collect')">
        <van-icon :name="state.collected ? 'star' : 'star-o'" />
        <span class="num">{{ state.collectCount }}</span>
      </button>
      <button class="act" @click="scrollToComment">
        <van-icon name="comment-o" />
        <span class="num">{{ state.commentCount }}</span>
      </button>
      <span v-if="!canInteract" class="forbid">{{ mine ? '作者不能给自己的作品点赞' : '作品通过审核后开放互动' }}</span>
    </div>

    <!-- 评论区 -->
    <div ref="commentBox" class="comments">
      <div class="c-head">
        <span class="c-title">评论</span>
        <span class="c-count">{{ state.commentCount }}</span>
      </div>

      <!-- 四态：loading -->
      <div v-if="commentLoading" class="c-state">
        <van-skeleton title :row="2" />
      </div>

      <!-- 四态：error -->
      <div v-else-if="commentError" class="c-state">
        <span class="c-tip">评论加载失败</span>
        <van-button size="mini" round plain type="primary" @click="loadComments(true)">重试</van-button>
      </div>

      <!-- 四态：empty -->
      <div v-else-if="comments.length === 0" class="c-state c-empty">
        <van-icon name="chat-o" />
        <span class="c-tip">还没有评论{{ canInteract ? '，来说两句' : '' }}</span>
      </div>

      <!-- 四态：normal -->
      <div v-else class="c-list">
        <div v-for="c in comments" :key="c.id" class="c-item">
          <img v-if="c.avatar" :src="c.avatar" alt="" class="c-avatar" />
          <div v-else class="c-avatar ph"><van-icon name="user-o" /></div>
          <div class="c-main">
            <div class="c-meta">
              <span class="c-name">{{ c.nickname || '创作者' }}</span>
              <span class="c-time">{{ datetime(c.createdTime) }}</span>
            </div>
            <div class="c-text">
              <span v-if="c.parentId" class="c-reply-tag">回复</span>{{ c.content }}
            </div>
            <div class="c-ops">
              <span v-if="canInteract" class="c-op" @click="startReply(c)">回复</span>
              <span v-if="c.mine" class="c-op danger" @click="removeComment(c)">删除</span>
            </div>
          </div>
        </div>
        <div v-if="hasMore" class="c-more">
          <van-button size="mini" plain round type="primary" :loading="loadingMore" @click="loadMore">加载更多评论</van-button>
        </div>
      </div>

      <!-- 发表评论 -->
      <div v-if="canInteract" class="editor">
        <div v-if="replyTo" class="reply-tip">
          回复 {{ replyTo.nickname || '创作者' }}
          <span class="cancel" @click="replyTo = null">取消</span>
        </div>
        <van-field
          v-model="draft"
          type="textarea"
          rows="2"
          autosize
          :maxlength="maxChars || undefined"
          :placeholder="replyTo ? '写下你的回复…' : '说点什么…'"
          show-word-limit
          class="c-input"
        />
        <div class="editor-foot">
          <van-button size="small" type="primary" round :loading="sending" :disabled="!draft.trim()" @click="submit">
            发送
          </van-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { showConfirmDialog, showSuccessToast } from 'vant'
import {
  addWorkComment,
  deleteWorkComment,
  getWorkCommentPage,
  getWorkOptions,
  toggleWorkCollect,
  toggleWorkLike
} from '@/features/work/api'
import { datetime } from '@/shared/format'

const props = defineProps({
  workId: { type: [Number, String], required: true },
  mine: { type: Boolean, default: false },
  canInteract: { type: Boolean, default: false },
  liked: { type: Boolean, default: false },
  collected: { type: Boolean, default: false },
  likeCount: { type: Number, default: 0 },
  collectCount: { type: Number, default: 0 },
  commentCount: { type: Number, default: 0 }
})

const state = reactive({
  liked: props.liked,
  collected: props.collected,
  likeCount: props.likeCount,
  collectCount: props.collectCount,
  commentCount: props.commentCount
})
const busy = reactive({ like: false, collect: false })

const commentBox = ref(null)
const comments = ref([])
const commentLoading = ref(false)
const commentError = ref(false)
const loadingMore = ref(false)
const pageNum = ref(1)
const hasMore = ref(false)
const pageSize = 10

const draft = ref('')
const sending = ref(false)
const replyTo = ref(null)
const maxChars = ref(0)

/** 评论字数上限由服务端配置下发，前端不写死 */
async function loadOptions() {
  try {
    const data = await getWorkOptions()
    maxChars.value = data?.commentMaxChars || 0
  } catch (e) {
    // 选项拉取失败不阻塞阅读，输入框仅退化为不限制长度（后端仍会校验）
  }
}

async function toggle(kind) {
  if (!props.canInteract || busy[kind]) return
  busy[kind] = true
  try {
    const fn = kind === 'like' ? toggleWorkLike : toggleWorkCollect
    const data = await fn(props.workId)
    state.liked = !!data?.liked
    state.collected = !!data?.collected
    state.likeCount = data?.likeCount || 0
    state.collectCount = data?.collectCount || 0
    state.commentCount = data?.commentCount || 0
  } catch (e) {
    // 拦截器已提示
  } finally {
    busy[kind] = false
  }
}

function scrollToComment() {
  commentBox.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function loadComments(reset = false) {
  if (reset) {
    pageNum.value = 1
    commentLoading.value = true
  }
  commentError.value = false
  try {
    const data = await getWorkCommentPage({ workId: props.workId, pageNum: pageNum.value, pageSize })
    const list = data?.list || []
    comments.value = reset ? list : comments.value.concat(list)
    const total = data?.total || 0
    hasMore.value = comments.value.length < total
  } catch (e) {
    commentError.value = true
  } finally {
    commentLoading.value = false
    loadingMore.value = false
  }
}

async function loadMore() {
  if (loadingMore.value) return
  loadingMore.value = true
  pageNum.value += 1
  await loadComments(false)
}

function startReply(comment) {
  replyTo.value = comment
  draft.value = ''
}

async function submit() {
  const content = draft.value.trim()
  if (!content || sending.value) return
  sending.value = true
  try {
    const payload = { workId: props.workId, content }
    if (replyTo.value) payload.parentId = replyTo.value.id
    await addWorkComment(payload)
    draft.value = ''
    replyTo.value = null
    showSuccessToast('评论已发布')
    await loadComments(true)
    state.commentCount += 1
  } catch (e) {
    // 拦截器已提示（敏感词/超长等由后端返回）
  } finally {
    sending.value = false
  }
}

async function removeComment(comment) {
  try {
    await showConfirmDialog({
      title: '删除评论',
      message: '确定删除这条评论？',
      confirmButtonText: '删除',
      confirmButtonColor: '#ff4d5e'
    })
  } catch (e) {
    return
  }
  try {
    await deleteWorkComment(comment.id)
    showSuccessToast('已删除')
    await loadComments(true)
    state.commentCount = Math.max(0, state.commentCount - 1)
  } catch (e) {
    // 拦截器已提示
  }
}

onMounted(() => {
  loadOptions()
  loadComments(true)
})
</script>

<style scoped lang="scss">
.interaction {
  margin-top: 12px;
}

/* 互动栏：三枚胶囊按钮均匀铺开，点赞用珊瑚红、收藏用品牌紫 */
.actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 var(--fl-gutter);
  padding: 10px;
  background: #fff;
  border-radius: var(--fl-r);
  box-shadow: var(--fl-shadow-sm);

  .act {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    border: 0;
    background: #f7f7fb;
    border-radius: 999px;
    padding: 9px 0;
    color: var(--fl-ink-2);
    font-size: 13px;
    transition: background 0.18s ease, color 0.18s ease;

    .van-icon {
      font-size: 17px;
    }

    .num {
      font-size: 12.5px;
      font-variant-numeric: tabular-nums;
    }

    &:disabled {
      color: #c3c3d1;
    }

    &:active:not(:disabled) {
      background: #f0eeff;
    }

    &.like.active {
      color: #ff4d5e;
      background: #fff0f1;
      font-weight: 600;
    }

    &.collect.active {
      color: var(--fl-brand);
      background: var(--fl-soft);
      font-weight: 600;
    }
  }

  .forbid {
    flex-basis: 100%;
    margin: 0;
    text-align: center;
    font-size: 10px;
    color: var(--fl-ink-3);
    line-height: 1.5;
  }
}

.comments {
  margin: 12px var(--fl-gutter) 0;
  padding: 16px;
  background: #fff;
  border-radius: var(--fl-r);
  box-shadow: var(--fl-shadow-sm);

  .c-head {
    display: flex;
    align-items: baseline;
    gap: 6px;

    .c-title {
      font-size: 15px;
      font-weight: 600;
      letter-spacing: -0.2px;
    }

    .c-count {
      font-size: 11.5px;
      color: var(--fl-ink-3);
      font-variant-numeric: tabular-nums;
    }
  }

  .c-state {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: center;
    padding: 20px 0;
    font-size: 12px;
    color: var(--fl-ink-3);

    :deep(.van-skeleton) {
      margin: 0;
      padding: 0;
      box-shadow: none;
      flex: 1;
    }

    &.c-empty {
      flex-direction: column;
      gap: 6px;

      .van-icon {
        font-size: 26px;
        color: #d5d5e0;
      }
    }
  }

  .c-list {
    margin-top: 6px;
  }

  .c-item {
    display: flex;
    gap: 10px;
    padding: 13px 0;
    border-top: 1px solid var(--fl-line);

    &:first-child {
      border-top: 0;
    }
  }

  .c-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    object-fit: cover;
    flex-shrink: 0;

    &.ph {
      display: grid;
      place-items: center;
      background: #f1f1f6;
      color: #b9b9c9;
    }
  }

  .c-main {
    flex: 1;
    min-width: 0;
  }

  .c-meta {
    display: flex;
    gap: 8px;
    align-items: baseline;
    font-size: 10.5px;
    color: var(--fl-ink-3);

    .c-name {
      font-size: 12px;
      color: var(--fl-ink);
      font-weight: 500;
    }
  }

  .c-text {
    margin-top: 4px;
    font-size: 13px;
    line-height: 1.7;
    color: var(--fl-ink);
    word-break: break-word;
    white-space: pre-wrap;
  }

  .c-reply-tag {
    font-size: 10px;
    color: var(--fl-brand);
    background: var(--fl-soft);
    border-radius: 4px;
    padding: 0 4px;
    margin-right: 4px;
  }

  .c-ops {
    display: flex;
    gap: 14px;
    margin-top: 5px;

    .c-op {
      font-size: 11px;
      color: var(--fl-ink-3);

      &.danger {
        color: var(--fl-danger);
      }
    }
  }

  .c-more {
    text-align: center;
    padding: 8px 0;
  }

  .editor {
    margin-top: 12px;
    border-top: 1px solid var(--fl-line);
    padding-top: 12px;

    .c-input {
      padding: 8px 10px;
      background: #f7f7fb;
      border-radius: 12px;
    }

    .reply-tip {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: var(--fl-ink-3);
      margin-bottom: 8px;

      .cancel {
        color: var(--fl-brand);
      }
    }

    .editor-foot {
      display: flex;
      justify-content: flex-end;
      margin-top: 10px;
    }
  }
}
</style>

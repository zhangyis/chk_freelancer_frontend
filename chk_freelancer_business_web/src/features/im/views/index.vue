<template>
  <div class="page im-page" v-loading="loading">
    <div class="im-wrap">
      <!-- 会话列表 -->
      <div class="session-side">
        <div class="side-head">
          <span>消息</span>
          <el-badge :value="pendingPrice" :hidden="!pendingPrice" type="danger" />
        </div>
        <div class="session-list">
          <div
            v-for="s in sessions"
            :key="s.id"
            class="session"
            :class="{ active: s.id === activeId }"
            @click="openChat(s.id)"
          >
            <el-avatar :size="34" class="avatar">{{ (s.creatorName || '?').slice(0, 1) }}</el-avatar>
            <div class="info">
              <div class="top">
                <span class="name">{{ s.creatorName }}</span>
                <span class="time">{{ fromNow(s.lastTime) }}</span>
              </div>
              <div class="bottom">
                <span class="msg">{{ s.lastMessage || '暂无消息' }}</span>
                <el-badge v-if="s.unread" :value="s.unread" type="danger" />
              </div>
            </div>
          </div>
          <el-empty v-if="!sessions.length" description="还没有会话" :image-size="60" />
        </div>
      </div>

      <!-- 聊天区 -->
      <div class="chat-side" v-if="chat.session">
        <div class="chat-head">
          <div>
            <span class="name">{{ chat.session.creatorName }}</span>
            <el-tag v-if="chat.session.bizTagDesc" size="small" effect="plain" style="margin-left: 8px">
              {{ chat.session.bizTagDesc }}
            </el-tag>
          </div>
          <el-link
            v-if="chat.session.orderId"
            type="primary"
            :underline="false"
            @click="$router.push(`/order/detail/${chat.session.orderId}`)"
          >
            查看订单
          </el-link>
        </div>

        <div class="chat-summary" v-if="chat.demandSummary || chat.orderSummary">
          <div v-if="chat.demandSummary">需求：{{ chat.demandSummary }}</div>
          <div v-if="chat.orderSummary">订单：{{ chat.orderSummary }}</div>
        </div>

        <div class="messages" ref="msgBox">
          <div
            v-for="m in chat.messages"
            :key="m.id"
            class="msg-row"
            :class="{ mine: m.mine, system: m.senderType === 'SYSTEM' }"
          >
            <el-avatar v-if="m.senderType !== 'SYSTEM'" :size="28" class="avatar">
              {{ (m.senderName || '?').slice(0, 1) }}
            </el-avatar>
            <div class="bubble-wrap">
              <div class="bubble" :class="m.msgType.toLowerCase()">
                <div v-if="m.msgType === 'PRICE_CHANGE'" class="card">
                  <div class="card-title">改价单</div>
                  <div class="card-body">{{ m.content }}</div>
                </div>
                <template v-else>{{ m.content }}</template>
              </div>
              <div class="meta">
                <span>{{ m.senderName }}</span>
                <span>{{ datetime(m.sendTime) }}</span>
              </div>
            </div>
          </div>
          <el-empty v-if="!chat.messages?.length" description="开始沟通吧" :image-size="60" />
        </div>

        <div class="chat-input">
          <el-input
            v-model="draft"
            type="textarea"
            :rows="2"
            resize="none"
            placeholder="输入消息，Enter 发送 / Shift+Enter 换行"
            @keydown.enter.exact.prevent="send"
          />
          <div class="input-foot">
            <span class="warn-tip">
              价格调整请用「改价单」，聊天里谈金额会被拦截，私下协商不受平台保护
            </span>
            <el-button type="primary" size="small" :loading="sending" @click="send">发送</el-button>
          </div>
        </div>
      </div>

      <div class="chat-side empty" v-else>
        <el-empty description="选择左侧会话开始沟通" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, nextTick, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getSessions, getChat, sendMessage, openSession, getPendingPriceChange } from '@/features/im/api'
import { datetime, fromNow } from '@/utils/format'

const route = useRoute()
const loading = ref(false)
const sending = ref(false)
const sessions = ref([])
const activeId = ref(null)
const draft = ref('')
const msgBox = ref()
const pendingPrice = ref(0)
const chat = reactive({ session: null, messages: [], demandSummary: '', orderSummary: '' })

async function loadSessions() {
  sessions.value = await getSessions()
  pendingPrice.value = await getPendingPriceChange()
}

async function openChat(id) {
  activeId.value = id
  loading.value = true
  try {
    const data = await getChat(id)
    chat.session = data.session
    chat.messages = data.messages || []
    chat.demandSummary = data.demandSummary
    chat.orderSummary = data.orderSummary
    // 列表里的未读清零
    const s = sessions.value.find((x) => x.id === id)
    if (s) s.unread = 0
    scrollBottom()
  } finally {
    loading.value = false
  }
}

async function send() {
  const content = draft.value.trim()
  if (!content) return
  sending.value = true
  try {
    await sendMessage({ sessionId: activeId.value, content, msgType: 'TEXT' })
    draft.value = ''
    await openChat(activeId.value)
  } catch (e) {
    // 被拦截时全局提示已给出原因，保留输入内容让用户改
  } finally {
    sending.value = false
  }
}

function scrollBottom() {
  nextTick(() => {
    if (msgBox.value) msgBox.value.scrollTop = msgBox.value.scrollHeight
  })
}

onMounted(async () => {
  await loadSessions()

  // 从其他页面带参数进来：按订单/需求/创作者打开会话
  if (route.query.sessionId) {
    openChat(Number(route.query.sessionId))
  } else if (route.query.orderId || route.query.demandId || route.query.creatorId) {
    const data = await openSession({
      orderId: route.query.orderId ? Number(route.query.orderId) : null,
      demandId: route.query.demandId ? Number(route.query.demandId) : null,
      creatorId: route.query.creatorId ? Number(route.query.creatorId) : null
    })
    await loadSessions()
    openChat(data.session.id)
  } else if (sessions.value.length) {
    openChat(sessions.value[0].id)
  }
})
</script>

<style scoped lang="scss">
.im-page {
  height: calc(100vh - 56px);
}

.im-wrap {
  display: grid;
  grid-template-columns: 280px 1fr;
  height: 100%;
  background: #fff;
  border: 1px solid #eef0f5;
  border-radius: 8px;
  overflow: hidden;
}

.session-side {
  border-right: 1px solid #eef0f5;
  display: flex;
  flex-direction: column;
}

.side-head {
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 14px;
  border-bottom: 1px solid #f4f5f9;
  font-size: 14px;
  font-weight: 600;
}

.session-list {
  flex: 1;
  overflow-y: auto;
}

.session {
  display: flex;
  gap: 10px;
  padding: 11px 14px;
  cursor: pointer;
  border-left: 3px solid transparent;

  &:hover {
    background: #fafbfe;
  }

  &.active {
    background: #f6f4ff;
    border-left-color: #5b4be8;
  }

  .avatar {
    background: linear-gradient(135deg, #7a6bff, #5b4be8);
    flex-shrink: 0;
  }

  .info {
    flex: 1;
    min-width: 0;
  }

  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;

    .name {
      font-size: 13px;
      font-weight: 500;
    }

    .time {
      font-size: 10.5px;
      color: #b6bccb;
    }
  }

  .bottom {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 3px;

    .msg {
      font-size: 11.5px;
      color: #a0a6b8;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}

.chat-side {
  display: flex;
  flex-direction: column;
  min-width: 0;

  &.empty {
    align-items: center;
    justify-content: center;
  }
}

.chat-head {
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  border-bottom: 1px solid #f4f5f9;

  .name {
    font-size: 14px;
    font-weight: 600;
  }
}

.chat-summary {
  padding: 8px 16px;
  background: #fafbfe;
  border-bottom: 1px solid #f4f5f9;
  font-size: 11.5px;
  color: #8d94a6;
  line-height: 1.7;
}

.messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  background: #fcfcfe;
}

.msg-row {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;

  &.mine {
    flex-direction: row-reverse;

    .bubble {
      background: #5b4be8;
      color: #fff;
      border-color: #5b4be8;
    }

    .meta {
      flex-direction: row-reverse;
    }
  }

  &.system {
    justify-content: center;

    .bubble {
      background: #f2f3f8;
      color: #6b7280;
      font-size: 11.5px;
    }

    .meta {
      justify-content: center;
    }
  }

  .avatar {
    background: #dfe2ec;
    color: #6b7280;
    font-size: 11px;
    flex-shrink: 0;
  }

  .bubble-wrap {
    max-width: 62%;
  }

  .bubble {
    background: #fff;
    border: 1px solid #eef0f5;
    border-radius: 10px;
    padding: 8px 12px;
    font-size: 12.5px;
    line-height: 1.7;
    word-break: break-word;

    &.price_change {
      padding: 0;
      background: #f6f4ff;
      border-color: #d8d2fb;

      .card-title {
        font-size: 11.5px;
        color: #5b4be8;
        padding: 7px 11px 0;
      }

      .card-body {
        padding: 2px 11px 9px;
        font-size: 12px;
      }
    }
  }

  .meta {
    display: flex;
    gap: 8px;
    font-size: 10.5px;
    color: #b6bccb;
    margin-top: 3px;
  }
}

.chat-input {
  border-top: 1px solid #f4f5f9;
  padding: 10px 14px;

  .input-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 6px;
  }

  .warn-tip {
    font-size: 10.5px;
    color: #e6a23c;
  }
}
</style>

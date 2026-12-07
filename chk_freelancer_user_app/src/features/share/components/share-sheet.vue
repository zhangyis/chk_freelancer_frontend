<template>
  <!-- O15：统一分享弹层（作品/需求/作者主页共用）——复制链接 + 前端生成的二维码 + 关闭 -->
  <van-popup
    :show="modelValue"
    position="bottom"
    round
    teleport="body"
    :style="{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }"
    class="share-popup"
    @update:show="(v) => emit('update:modelValue', v)"
  >
    <div class="sh-head">
      <span class="sh-title">分享给朋友</span>
      <span class="sh-close" @click="close"><van-icon name="cross" /></span>
    </div>

    <div class="sh-body">
      <div class="sh-qr">
        <div v-if="svg" class="sh-qr-img" v-html="svg"></div>
        <div v-else class="sh-qr-empty">链接生成中</div>
        <p class="sh-qr-tip">微信扫一扫 / 长按识别</p>
      </div>

      <p v-if="title" class="sh-subject">{{ title }}</p>

      <div class="sh-link" @click="onCopy">
        <span class="sh-link-text">{{ link }}</span>
        <span class="sh-link-copy">{{ copied ? '已复制' : '复制' }}</span>
      </div>

      <div class="sh-btns">
        <van-button block round type="primary" class="sh-btn" @click="onCopy">复制链接</van-button>
        <van-button block round plain class="sh-btn" @click="close">关闭</van-button>
      </div>
    </div>
  </van-popup>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { showToast } from 'vant'
import { copyText, qrSvg, shareUrl } from '@/shared/share'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** work / demand / author */
  type: { type: String, required: true },
  id: { type: [Number, String], default: '' },
  /** 展示在二维码下方的对象标题，让用户确认分享的是什么 */
  title: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue'])

const copied = ref(false)

const link = computed(() => (props.id ? shareUrl(props.type, props.id) : ''))
const svg = computed(() => (link.value ? qrSvg(link.value) : ''))

// 每次打开都重置「已复制」，避免二次打开还显示上一次的状态
watch(
  () => props.modelValue,
  (v) => {
    if (v) copied.value = false
  }
)

function close() {
  emit('update:modelValue', false)
}

async function onCopy() {
  if (!link.value) return
  const ok = await copyText(link.value)
  if (ok) {
    copied.value = true
    showToast('已复制')
  } else {
    showToast('复制失败，请长按链接手动复制')
  }
}
</script>

<style scoped lang="scss">
.share-popup {
  max-width: 100%;
}

.sh-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px var(--fl-gutter) 4px;

  .sh-title {
    font-size: 15.5px;
    font-weight: 600;
    letter-spacing: -0.2px;
  }

  .sh-close {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: #f2f2f7;
    color: var(--fl-ink-2);
    font-size: 14px;
  }
}

.sh-body {
  padding: 8px var(--fl-gutter) 18px;
}

/* 二维码：固定像素尺寸，在任何屏宽下都不会被拉伸到溢出 */
.sh-qr {
  display: flex;
  flex-direction: column;
  align-items: center;

  .sh-qr-img {
    width: 168px;
    height: 168px;
    padding: 8px;
    border-radius: 14px;
    background: #fff;
    box-shadow: 0 0 0 1px var(--fl-line), var(--fl-shadow-sm);

    :deep(svg) {
      display: block;
      width: 100%;
      height: 100%;
    }
  }

  .sh-qr-empty {
    width: 168px;
    height: 168px;
    display: grid;
    place-items: center;
    border-radius: 14px;
    background: #f7f7fb;
    color: var(--fl-ink-3);
    font-size: 12px;
  }

  .sh-qr-tip {
    margin: 8px 0 0;
    font-size: 11.5px;
    color: var(--fl-ink-3);
  }
}

.sh-subject {
  margin: 12px 0 0;
  font-size: 13px;
  color: var(--fl-ink-2);
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sh-link {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 9px 12px;
  border-radius: 12px;
  background: #f6f6fa;

  .sh-link-text {
    flex: 1;
    min-width: 0;
    font-size: 11.5px;
    color: var(--fl-ink-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sh-link-copy {
    flex-shrink: 0;
    font-size: 12px;
    font-weight: 600;
    color: var(--fl-brand);
  }
}

.sh-btns {
  display: flex;
  gap: 10px;
  margin-top: 14px;

  .sh-btn {
    flex: 1;
    min-width: 0;
    height: 42px;
    font-size: 14px;
  }
}
</style>

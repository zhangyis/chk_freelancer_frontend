<template>
  <van-popup v-model:show="visible" position="bottom" round class="rv-pop" :style="{ maxHeight: '90%' }">
    <div class="rv-head">
      <span class="rv-title">评价雇主</span>
      <van-icon name="cross" class="rv-close" @click="visible = false" />
    </div>

    <div v-if="loading" class="rv-loading">
      <van-skeleton title :row="5" />
    </div>

    <div v-else-if="error" class="rv-empty">
      <van-empty image="error" description="评价信息加载失败">
        <van-button size="small" type="primary" round @click="load">重新加载</van-button>
      </van-empty>
    </div>

    <div v-else-if="panel" class="rv-body">
      <!-- 已评价：只读回显（一单一评） -->
      <template v-if="panel.reviewed">
        <div class="rv-done">
          <van-icon name="passed" />
          <span>该订单已评价，感谢你的反馈</span>
        </div>

        <div class="rv-dims">
          <div v-for="dim in DIMENSIONS" :key="dim.key" class="rv-dim">
            <span class="rd-label">{{ dim.label }}</span>
            <van-rate :model-value="Number(panel.review?.[dim.key]) || 0" readonly :size="15" color="#ffb400" void-color="#e5e6eb" />
            <span class="rd-score">{{ panel.review?.[dim.key] }}.0</span>
          </div>
        </div>

        <div class="rv-total">综合 {{ panel.review?.totalScore ?? '-' }} 分</div>

        <div v-if="panel.review?.tags" class="rv-tags">
          <span v-for="t in tagList(panel.review.tags)" :key="t" class="tag on">{{ t }}</span>
        </div>

        <div v-if="panel.review?.content" class="rv-content">{{ panel.review.content }}</div>

        <div v-if="panel.review?.reply" class="rv-reply">
          <div class="rr-head">企业回复</div>
          <div class="rr-text">{{ panel.review.reply }}</div>
        </div>

        <div class="rv-foot">
          <van-button block round @click="visible = false">关闭</van-button>
        </div>
      </template>

      <!-- 未评价：填写 -->
      <template v-else>
        <div class="rv-order">
          <div class="ro-title">{{ panel.orderTitle || '订单' }}</div>
          <div class="ro-no">{{ panel.orderNo }}</div>
        </div>

        <employer-credit-card
          compact
          :enterprise-id="panel.enterpriseId"
          :enterprise-name="panel.enterpriseName"
          :level="panel.enterpriseLevel"
          :score="panel.enterpriseCreditScore"
        />

        <div class="rv-section-title">五维评分<span class="rst-hint">拖动星星打分，全部为必填</span></div>
        <div class="rv-dims editable">
          <div v-for="dim in DIMENSIONS" :key="dim.key" class="rv-dim">
            <div class="rd-top">
              <span class="rd-label">{{ dim.label }}</span>
              <span class="rd-hint">{{ dim.hint }}</span>
            </div>
            <div class="rd-rate">
              <van-rate v-model="form[dim.key]" :size="22" color="#ffb400" void-color="#e5e6eb" gutter="6" />
              <span class="rd-text">{{ rateText(form[dim.key]) }}</span>
            </div>
          </div>
        </div>

        <div class="rv-section-title">印象标签<span class="rst-hint">选填，最多 6 个</span></div>
        <div class="rv-tags">
          <span
            v-for="t in TAG_PRESETS"
            :key="t"
            class="tag"
            :class="{ on: form.tags.includes(t) }"
            @click="toggleTag(t)"
          >
            {{ t }}
          </span>
        </div>

        <div class="rv-section-title">文字评价<span class="rst-hint">选填，最多 500 字</span></div>
        <van-field
          v-model="form.content"
          type="textarea"
          rows="3"
          maxlength="500"
          show-word-limit
          autosize
          placeholder="说说这次合作：需求是否清楚、验收是否公正、付款是否及时…（会展示给其他创作者参考）"
          class="rv-field"
        />

        <div class="rv-foot">
          <van-button type="primary" block round :loading="submitting" :disabled="submitting" @click="onSubmit">
            提交评价
          </van-button>
          <div class="rv-foot-tip">评价提交后不可修改，一单一评；企业可以回复你的评价</div>
        </div>
      </template>
    </div>
  </van-popup>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { showToast } from 'vant'
import EmployerCreditCard from './employer-credit-card.vue'
import { getReviewPanel, submitReview, DIMENSIONS, TAG_PRESETS } from '../api'
import { datetime } from '@/shared/format'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  orderId: { type: [Number, String], default: null }
})
const emit = defineEmits(['update:modelValue', 'submitted'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const loading = ref(false)
const error = ref(false)
const panel = ref(null)
const submitting = ref(false)

const form = reactive({
  clarity: 5,
  justice: 5,
  comm: 5,
  payment: 5,
  cooperation: 5,
  content: '',
  tags: []
})

const RATE_TEXT = { 1: '很差', 2: '较差', 3: '一般', 4: '满意', 5: '非常满意' }
const rateText = (n) => RATE_TEXT[n] || '未评分'

function tagList(tags) {
  if (!tags) return []
  return String(tags)
    .split(/[,，]/)
    .map((t) => t.trim())
    .filter(Boolean)
}

function toggleTag(t) {
  const i = form.tags.indexOf(t)
  if (i >= 0) form.tags.splice(i, 1)
  else if (form.tags.length >= 6) showToast('最多选 6 个标签')
  else form.tags.push(t)
}

function resetForm() {
  Object.assign(form, { clarity: 5, justice: 5, comm: 5, payment: 5, cooperation: 5, content: '', tags: [] })
}

async function load() {
  if (!props.orderId) return
  loading.value = true
  error.value = false
  try {
    panel.value = await getReviewPanel(props.orderId)
  } catch (e) {
    error.value = true
  } finally {
    loading.value = false
  }
}

async function onSubmit() {
  if (submitting.value) return
  for (const dim of DIMENSIONS) {
    if (!form[dim.key]) {
      showToast(`请先给「${dim.label}」打分`)
      return
    }
  }
  submitting.value = true
  try {
    await submitReview({
      orderId: props.orderId,
      clarity: form.clarity,
      justice: form.justice,
      comm: form.comm,
      payment: form.payment,
      cooperation: form.cooperation,
      content: form.content?.trim() || null,
      tags: form.tags
    })
    showToast('评价已提交，感谢反馈')
    await load()
    emit('submitted', panel.value)
  } catch (e) {
    // 40901 已评价 / 幂等拦截由拦截器提示
  } finally {
    submitting.value = false
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      resetForm()
      load()
    }
  }
)
</script>

<style scoped lang="scss">
.rv-pop {
  display: flex;
  flex-direction: column;
  background: var(--fl-bg);
}

.rv-head {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px var(--fl-gutter) 10px;
  background: #fff;
  border-bottom: 0.5px solid rgba(24, 24, 39, 0.06);

  .rv-title {
    font-size: 16px;
    font-weight: 600;
  }

  .rv-close {
    font-size: 17px;
    color: var(--fl-ink-3);
    padding: 4px;
  }
}

.rv-loading,
.rv-empty {
  padding: 20px var(--fl-gutter);
}

.rv-body {
  padding: 12px var(--fl-gutter) calc(18px + env(safe-area-inset-bottom, 0px));
  overflow-y: auto;
}

.rv-order {
  margin-bottom: 10px;

  .ro-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--fl-ink);
  }

  .ro-no {
    margin-top: 3px;
    font-size: 10.5px;
    color: var(--fl-ink-3);
    font-family: Consolas, monospace;
  }
}

.rv-section-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 16px 0 8px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--fl-ink);

  .rst-hint {
    font-size: 10px;
    font-weight: 400;
    color: var(--fl-ink-3);
  }
}

/* ---------------- 五维 ---------------- */
.rv-dims {
  background: #fff;
  border-radius: var(--fl-r);
  padding: 4px 14px;

  &.editable {
    padding: 6px 14px;
  }
}

.rv-dim {
  padding: 11px 0;
  border-bottom: 1px solid #f7f7fc;

  &:last-child {
    border-bottom: 0;
  }

  .rd-top {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  .rd-label {
    font-size: 13px;
    color: var(--fl-ink);
    font-weight: 500;
  }

  .rd-hint {
    flex: 1;
    min-width: 0;
    font-size: 10px;
    color: var(--fl-ink-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .rd-rate {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 7px;
  }

  .rd-text {
    font-size: 11.5px;
    color: #ff9500;
    font-weight: 500;
  }

  .rd-score {
    margin-left: auto;
    font-size: 12px;
    color: var(--fl-ink-3);
    font-variant-numeric: tabular-nums;
  }
}

/* 只读回显：一行一个维度 */
.rv-done + .rv-dims .rv-dim {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* ---------------- 标签 ---------------- */
.rv-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  .tag {
    font-size: 11.5px;
    color: var(--fl-ink-2);
    background: #fff;
    border: 0.5px solid #e8e8f0;
    border-radius: 999px;
    padding: 5px 12px;
    line-height: 1.4;

    &.on {
      color: var(--fl-brand);
      background: var(--fl-soft);
      border-color: rgba(106, 92, 255, 0.4);
      font-weight: 500;
    }
  }
}

.rv-field {
  background: #fff;
  border-radius: var(--fl-r);
  padding: 10px 12px;
}

.rv-foot {
  margin-top: 18px;

  .rv-foot-tip {
    margin-top: 8px;
    text-align: center;
    font-size: 10px;
    color: var(--fl-ink-3);
  }
}

/* ---------------- 已评价 ---------------- */
.rv-done {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 12px;
  margin-bottom: 10px;
  border-radius: 10px;
  background: #e9f8f0;
  color: #0e9f5b;
  font-size: 12px;
}

.rv-total {
  margin-top: 10px;
  font-size: 12.5px;
  color: var(--fl-ink-2);
}

.rv-content {
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: var(--fl-r);
  background: #fff;
  font-size: 12.5px;
  color: var(--fl-ink-2);
  line-height: 1.7;
  white-space: pre-wrap;
}

.rv-reply {
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: var(--fl-r);
  background: var(--fl-soft);

  .rr-head {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--fl-brand);
  }

  .rr-text {
    margin-top: 4px;
    font-size: 12px;
    color: var(--fl-ink-2);
    line-height: 1.7;
  }
}
</style>

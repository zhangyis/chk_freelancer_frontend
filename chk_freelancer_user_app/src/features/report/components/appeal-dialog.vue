<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    :style="{ maxHeight: '86%' }"
    @update:show="(v) => emit('update:show', v)"
  >
    <div class="appeal">
      <div class="head">
        <span class="title">提交申诉</span>
        <van-icon name="cross" class="close" @click="close" />
      </div>

      <div v-if="loading" class="body">
        <van-skeleton title :row="4" />
      </div>

      <div v-else-if="error" class="body">
        <van-empty image="error" description="申诉入口加载失败">
          <van-button size="small" round type="primary" @click="loadOptions">重新加载</van-button>
        </van-empty>
      </div>

      <template v-else>
        <div class="body">
          <div class="tip">
            申诉须在处置后 {{ options.appealDays }} 天内提交，平台将在
            {{ options.reviewSlaHours }} 小时内复核；同一条处置只能申诉一次，复核期间原处罚继续生效。
          </div>

          <van-cell-group inset>
            <van-cell title="处置事项" :value="punish.reportType || '-'" />
            <van-cell v-if="punish.workTitle" title="涉及作品" :value="punish.workTitle" />
            <van-cell title="原处置" :value="punish.handleActionText || '-'" />
            <van-cell v-if="punish.handleNote" title="处理说明" :label="punish.handleNote" />
          </van-cell-group>

          <div class="label">申诉理由</div>
          <van-field
            v-model="reason"
            type="textarea"
            rows="4"
            autosize
            :maxlength="options.reasonMaxChars"
            show-word-limit
            placeholder="请说明你认为处置有误的理由，并尽量提供可核实的证明材料"
          />
        </div>

        <div class="footer">
          <van-button block round type="primary" :loading="submitting" @click="submit">提交申诉</van-button>
        </div>
      </template>
    </div>
  </van-popup>
</template>

<script setup>
import { ref, watch } from 'vue'
import { showSuccessToast, showToast } from 'vant'
import { getAppealOptions, submitAppeal } from '@/features/report/api'

const props = defineProps({
  show: { type: Boolean, default: false },
  punish: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:show', 'submitted'])

const loading = ref(false)
const error = ref(false)
const submitting = ref(false)
const reason = ref('')
const options = ref({ appealDays: 7, reasonMaxChars: 500, reviewSlaHours: 72 })

watch(
  () => props.show,
  (visible) => {
    if (!visible) return
    reason.value = ''
    if (!options.value.appealDays) loadOptions()
  }
)

async function loadOptions() {
  loading.value = true
  error.value = false
  try {
    options.value = (await getAppealOptions()) || options.value
  } catch (e) {
    error.value = true
  } finally {
    loading.value = false
  }
}

function close() {
  emit('update:show', false)
}

async function submit() {
  if (!reason.value.trim()) {
    showToast('请填写申诉理由')
    return
  }
  submitting.value = true
  try {
    await submitAppeal({ reportId: props.punish.reportId, reason: reason.value.trim() })
    showSuccessToast('申诉已提交，复核结果会通知你')
    emit('submitted')
    close()
  } catch (e) {
    // 拦截器已提示（重复申诉 / 超过申诉期 / 非本人处置等）
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped lang="scss">
.appeal {
  display: flex;
  flex-direction: column;
  max-height: 86vh;

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px 6px;

    .title {
      font-size: 16px;
      font-weight: 600;
    }

    .close {
      font-size: 18px;
      color: #969799;
    }
  }

  .body {
    flex: 1;
    overflow-y: auto;
    padding: 4px 0 8px;
  }

  .tip {
    margin: 6px 16px 10px;
    padding: 10px 12px;
    font-size: 12px;
    line-height: 1.6;
    color: #8a6d3b;
    background: #fffbe8;
    border-radius: 8px;
  }

  .label {
    padding: 10px 16px 6px;
    font-size: 13px;
    color: #646566;
  }

  .footer {
    padding: 10px 16px calc(16px + env(safe-area-inset-bottom));
  }
}
</style>

<template>
  <van-popup :show="show" position="bottom" round :style="{ maxHeight: '86%' }" @update:show="(v) => emit('update:show', v)">
    <div class="report">
      <div class="head">
        <span class="title">举报 / 投诉</span>
        <van-icon name="cross" class="close" @click="close" />
      </div>

      <!-- 加载选项 -->
      <div v-if="loading" class="body">
        <van-skeleton title :row="5" />
      </div>

      <!-- 选项加载失败 -->
      <div v-else-if="error" class="body">
        <van-empty image="error" description="举报入口加载失败">
          <van-button size="small" round type="primary" @click="loadOptions">重新加载</van-button>
        </van-empty>
      </div>

      <template v-else>
        <div class="body">
          <div class="tip">
            平台将在 {{ options.slaHours }} 小时内处理；同一内容 {{ options.duplicateHours }} 小时内只能举报一次，
            每人每天最多 {{ options.dailyLimit }} 次。恶意举报会被限制举报权限。
          </div>

          <div class="label">举报类型</div>
          <van-radio-group v-model="form.reportType">
            <van-cell-group inset>
              <van-cell
                v-for="item in options.reportTypes"
                :key="item.code"
                :title="item.name"
                clickable
                @click="form.reportType = item.code"
              >
                <template #right-icon>
                  <van-radio :name="item.code" />
                </template>
              </van-cell>
            </van-cell-group>
          </van-radio-group>

          <div class="label">举报说明</div>
          <van-field
            v-model="form.reason"
            type="textarea"
            rows="4"
            autosize
            :maxlength="options.reasonMaxChars"
            show-word-limit
            placeholder="请描述具体违规情况，便于平台核实（例如出现的时间点、涉及内容）"
          />
        </div>

        <div class="footer">
          <van-button block round type="danger" :loading="submitting" @click="submit">提交举报</van-button>
        </div>
      </template>
    </div>
  </van-popup>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import { showSuccessToast, showToast } from 'vant'
import { getReportOptions, submitReport } from '@/features/report/api'

const props = defineProps({
  show: { type: Boolean, default: false },
  targetType: { type: String, default: 'WORK' },
  targetId: { type: [Number, String], default: null }
})
const emit = defineEmits(['update:show', 'submitted'])

const loading = ref(false)
const error = ref(false)
const submitting = ref(false)
const options = ref({ reportTypes: [], reasonMaxChars: 200, duplicateHours: 24, dailyLimit: 5, slaHours: 24 })
const form = reactive({ reportType: '', reason: '' })

watch(
  () => props.show,
  (visible) => {
    if (!visible) return
    form.reportType = ''
    form.reason = ''
    if (!options.value.reportTypes.length) loadOptions()
  }
)

async function loadOptions() {
  loading.value = true
  error.value = false
  try {
    options.value = (await getReportOptions()) || options.value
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
  if (!form.reportType) {
    showToast('请选择举报类型')
    return
  }
  if (!form.reason.trim()) {
    showToast('请填写举报说明')
    return
  }
  submitting.value = true
  try {
    await submitReport({
      targetType: props.targetType,
      targetId: props.targetId,
      reportType: form.reportType,
      reason: form.reason.trim(),
      evidenceUrls: []
    })
    showSuccessToast('已提交，处理结果会通知你')
    emit('submitted')
    close()
  } catch (e) {
    // 拦截器已提示（重复举报 / 次数超限 / 恶意举报限制等）
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped lang="scss">
.report {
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

<template>
  <div class="apply-page">
    <van-nav-bar title="我要报价" left-text="返回" left-arrow @click-left="$emit('back')" />

    <div class="apply-body">
      <div v-if="!demand" class="empty-wrap">
        <van-empty description="需求信息缺失，请返回重试" />
      </div>

      <template v-else>
        <div class="card">
          <div class="d-head">
            <div class="d-title">{{ demand.title }}</div>
            <div class="d-no">{{ demand.demandNo }}</div>
          </div>
          <div class="d-hint">预算 {{ money(demand.budgetMin) }} – {{ money(demand.budgetMax) }} · 交期 {{ demand.deliveryDays }} 天</div>
        </div>

        <div class="card">
          <div class="sec-title">镜头报价（数量须与需求配比一致）</div>
          <div v-for="lv in levels" :key="lv.key" class="quote-row">
            <div class="qr-label">{{ lv.key }} 级镜头</div>
            <div class="qr-need">需求 {{ demand[lv.countField] }} 镜</div>
            <van-field
              v-model="form[lv.priceField]"
              type="number"
              inputmode="decimal"
              min="0"
              label="单价（元/镜）"
              placeholder="填写单价"
              class="qr-price"
            />
          </div>
          <div class="calc">
            <span>预估总价</span>
            <span class="calc-val">{{ money(estimated) }}</span>
          </div>
          <div class="calc-tip">仅供预估，最终金额以服务端按“数量 × 单价”核算为准。</div>
        </div>

        <div class="card">
          <div class="sec-title">交付与说明</div>
          <van-field
            v-model="form.deliveryDays"
            type="number"
            inputmode="numeric"
            min="1"
            label="承诺交期"
            placeholder="天数"
            suffix="天"
          />
          <div v-if="suggestTip || mismatchTip" class="deliver-tip">
            <div v-if="suggestTip" class="dt-line">{{ suggestTip }}</div>
            <div v-if="mismatchTip" class="dt-line warn">{{ mismatchTip }}</div>
          </div>
          <van-field
            v-model="form.batchPlan"
            label="分批计划"
            placeholder="如：每 3 天交一个区间"
            type="textarea"
            rows="2"
            autosize
          />
          <van-field
            v-model="form.applyIntro"
            label="自述"
            placeholder="相关题材经验、画风对齐能力等"
            type="textarea"
            rows="3"
            autosize
          />
        </div>

        <div class="tip-card">
          <van-icon name="info-o" />
          <span>提交后同一需求不可重复报价；A/B/C 数量按需求配比自动带入，请核对承接口径。</span>
        </div>
      </template>
    </div>

    <div v-if="demand" class="apply-bar">
      <van-button type="primary" block round :loading="submitting" :disabled="submitting" @click="onSubmit">
        提交报价
      </van-button>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { showToast } from 'vant'
import { submitApply } from '@/features/apply/api'
import { money } from '@/shared/format'

const props = defineProps({ demand: { type: Object, default: null } })
const emit = defineEmits(['back', 'submitted'])

const submitting = ref(false)

const levels = [
  { key: 'A', countField: 'shotA', priceField: 'priceA' },
  { key: 'B', countField: 'shotB', priceField: 'priceB' },
  { key: 'C', countField: 'shotC', priceField: 'priceC' }
]

const form = reactive({
  priceA: '',
  priceB: '',
  priceC: '',
  deliveryDays: '',
  batchPlan: '',
  applyIntro: ''
})

// 需求变化时，交期默认带入需求交期；单价留空由接单人填
watch(
  () => props.demand,
  (d) => {
    if (d) form.deliveryDays = String(d.deliveryDays || '')
  },
  { immediate: true }
)

// 金额不信任前端，这里仅做展示用预估
const estimated = computed(() => {
  if (!props.demand) return 0
  let sum = 0
  levels.forEach((lv) => {
    const qty = Number(props.demand[lv.countField]) || 0
    const price = Number(form[lv.priceField]) || 0
    sum += qty * price
  })
  return Math.round(sum * 100) / 100
})

// 交期参考建议：按平台参考产能反算，仅提示，不阻挡提交（B21）
const suggestTip = computed(() => {
  const d = props.demand
  if (!d || !d.suggestDeliveryDays) return ''
  return `参考建议：按平台参考产能 ${d.refDailyCapacity} 镜/天，${d.shotTotal} 镜约需 ${d.suggestDeliveryDays} 天`
    + '（仅建议，不阻挡提交）'
})

// 承诺交期与需求方期望不一致时只提示，不阻断（B21）
const mismatchTip = computed(() => {
  const d = props.demand
  const days = Number(form.deliveryDays)
  const expect = Number(d && d.deliveryDays)
  if (!d || !expect || !days || days === expect) return ''
  return `需求方期望 ${expect} 天，你承诺 ${days} 天；差异仅作提示，不影响提交。`
})

async function onSubmit() {
  if (submitting.value) return
  if (!props.demand) return

  const items = []
  for (const lv of levels) {
    const qty = Number(props.demand[lv.countField])
    const price = form[lv.priceField]
    if (price === '' || price === null || Number.isNaN(Number(price))) {
      showToast(`请填写 ${lv.key} 级镜头单价`)
      return
    }
    if (Number(price) <= 0) {
      showToast(`${lv.key} 级镜头单价须大于 0`)
      return
    }
    items.push({ shotLevel: lv.key, quantity: qty, unitPrice: Number(price) })
  }

  const deliveryDays = Number(form.deliveryDays)
  if (!deliveryDays || deliveryDays <= 0) {
    showToast('请填写承诺交期')
    return
  }

  submitting.value = true
  try {
    const res = await submitApply({
      demandId: props.demand.id,
      items,
      deliveryDays,
      batchPlan: form.batchPlan,
      applyIntro: form.applyIntro
    })
    showToast(`报价成功，预计 ${money(res?.totalAmount)}`)
    emit('submitted', res)
  } catch (err) {
    // 拦截器已统一提示后端 message（含重复投递 / 配比不符 / 交期不足 1 天等；交期长短不再拦截）
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped lang="scss">
.apply-page {
  min-height: 100vh;
  padding-bottom: calc(76px + env(safe-area-inset-bottom, 0px));
  background: #f7f8fa;
}

.apply-body {
  padding: 12px 0 4px;
}

.d-head {
  .d-title {
    font-size: 15px;
    font-weight: 600;
    line-height: 1.4;
  }

  .d-no {
    font-size: 11px;
    color: #969799;
    font-family: Consolas, monospace;
    margin-top: 4px;
  }
}

.d-hint {
  font-size: 12px;
  color: #646566;
  margin-top: 8px;
}

.sec-title {
  font-size: 13.5px;
  font-weight: 600;
  margin-bottom: 12px;
  padding-left: 8px;
  border-left: 3px solid #5b4be8;
}

.quote-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  padding: 8px 0;
  border-bottom: 1px solid #f2f3f5;

  &:last-of-type {
    border-bottom: none;
  }

  .qr-label {
    font-size: 13px;
    font-weight: 600;
    width: 64px;
  }

  .qr-need {
    font-size: 11.5px;
    color: #969799;
    flex: 1;
  }

  .qr-price {
    width: 100%;
    padding: 6px 0 0;
    // 加宽 label 区，避免「单价（元/镜）」在 375 窄屏折成两行
    --van-field-label-width: 96px;
  }
}

.deliver-tip {
  padding: 2px 16px 8px;

  .dt-line {
    font-size: 11.5px;
    color: #969799;
    line-height: 1.6;

    &.warn {
      color: #ad6800;
    }
  }
}

.calc {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  padding: 10px 12px;
  background: #faf9ff;
  border-radius: 8px;
  font-size: 13px;

  .calc-val {
    font-size: 16px;
    font-weight: 600;
    color: #ee0a24;
  }
}

.calc-tip {
  font-size: 11px;
  color: #969799;
  margin-top: 6px;
  line-height: 1.6;
}

.tip-card {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin: 0 12px;
  padding: 10px 12px;
  background: #fffbe8;
  border-radius: 8px;
  font-size: 11.5px;
  color: #ad6800;
  line-height: 1.6;

  .van-icon {
    margin-top: 2px;
    flex-shrink: 0;
  }
}

.apply-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.04);
  z-index: 10;
}
</style>

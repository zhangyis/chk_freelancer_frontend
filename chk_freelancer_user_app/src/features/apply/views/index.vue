<template>
  <div class="apply-page">
    <van-nav-bar title="我要报价" left-text="返回" left-arrow @click-left="$emit('back')" />

    <div class="apply-body">
      <div v-if="!demand" class="empty-wrap">
        <van-empty description="需求信息缺失，请返回重试" />
      </div>

      <template v-else>
        <!-- DEMA14：从收藏 / 直达链接再次进报价页时，已有有效报价就直接锁定，不再让填表 -->
        <div v-if="alreadyApplied" class="dup-card">
          <van-icon name="passed" class="dup-ico" />
          <div class="dup-body">
            <div class="dup-title">您已提交过该需求的报价</div>
            <div class="dup-sub">
              当前状态：{{ alreadyApplied.orderActive ? '进行中' : (alreadyApplied.statusDesc || '待审核') }}，
              请勿重复提交；被驳回或订单终止后可重新报价。
            </div>
          </div>
        </div>

        <div class="card">
          <div class="d-head">
            <div class="d-title">{{ demand.title }}</div>
            <div class="d-no">{{ demand.demandNo }}</div>
          </div>
          <div class="d-hint">预算 {{ money(demand.budgetMin) }} – {{ money(demand.budgetMax) }} · 交期 {{ demand.deliveryDays }} 天</div>
        </div>

        <!-- O9：平台参考价（A/B/C 单价 × 需求配比试算，取服务端配置） -->
        <div v-if="refPrice" class="card ref-card">
          <div class="ref-head">
            <div class="sec-title">平台参考价</div>
            <van-button size="mini" plain type="primary" round @click="fillByRef">一键按参考价填充</van-button>
          </div>
          <div class="ref-list">
            <template v-if="!isEpisode">
              <div v-for="it in refPrice.items || []" :key="it.shotLevel" class="ref-row">
                <span class="rl">{{ it.shotLevel }} 级</span>
                <span class="rq">{{ money(it.refPrice) }}/{{ unit }} × {{ it.quantity }} {{ unit }}</span>
                <span class="ra">{{ money(it.amount) }}</span>
              </div>
            </template>
            <div v-else-if="refPrice.episodeUnitPrice" class="ref-row">
              <span class="rl">每集</span>
              <span class="rq">{{ money(refPrice.episodeUnitPrice) }}/集 × {{ episodeCount }} 集</span>
              <span class="ra">{{ money(refPrice.refTotal) }}</span>
            </div>
          </div>
          <div class="ref-total">
            <span>{{ isEpisode ? '参考总价（预算中值）' : '参考总价' }}</span>
            <b>{{ money(refPrice.refTotal) }}</b>
          </div>
          <div v-if="refPrice.suggestMin != null && refPrice.suggestMax != null" class="ref-sub">
            建议报价区间 {{ money(refPrice.suggestMin) }} – {{ money(refPrice.suggestMax) }}
          </div>
          <div v-if="!isEpisode && refPrice.historyUnitPrice" class="ref-sub">
            你近期的成交均价 {{ money(refPrice.historyUnitPrice) }}/{{ unit }}（已完成订单口径）
          </div>
          <div class="ref-note">参考价来自平台配置，仅供你评估工作量，不限制你的报价。</div>
        </div>

        <div class="card">
          <div class="sec-title">{{ isEpisode ? '整集报价（每集单价 × 集数）' : `${ct.label}报价（数量须与需求配比一致）` }}</div>
          <!-- DEMA3-D2：按集成片没有镜头配比，报价按「每集单价 × 集数」计价 -->
          <div v-if="isEpisode" class="quote-row">
            <div class="qr-label">每集单价</div>
            <div class="qr-need">
              共 {{ episodeCount }} 集
              <span v-if="refPrice && refPrice.episodeUnitPrice" class="qr-ref">参考 {{ money(refPrice.episodeUnitPrice) }}/集</span>
            </div>
            <van-field
              v-model="form.episodeUnitPrice"
              type="number"
              inputmode="decimal"
              min="0"
              label="单价（元/集）"
              placeholder="填写每集单价"
              class="qr-price"
            />
          </div>
          <template v-else>
            <div v-for="lv in levels" :key="lv.key" class="quote-row">
              <div class="qr-label">{{ lv.key }} 级{{ ct.label }}</div>
              <div class="qr-need">
                需求 {{ demand[lv.countField] }} {{ unit }}
                <span v-if="refOf(lv.key)" class="qr-ref">参考 {{ money(refOf(lv.key)) }}/{{ unit }}</span>
              </div>
              <van-field
                v-model="form[lv.priceField]"
                type="number"
                inputmode="decimal"
                min="0"
                :label="`单价（元/${unit}）`"
                placeholder="填写单价"
                class="qr-price"
              />
            </div>
          </template>
          <div class="calc">
            <span>预估总价</span>
            <span class="calc-val">{{ money(estimated) }}</span>
          </div>
          <div class="calc-tip">
            仅供预估，最终金额以服务端按“{{ isEpisode ? '每集单价 × 集数' : '数量 × 单价' }}”核算为准。
          </div>

          <!-- O9：您的报价 vs 需求方预算区间 -->
          <div v-if="compare" class="cmp" :class="compare.level">
            <div class="cmp-head">
              <span>你的报价 vs 需求方预算</span>
              <b class="cmp-label">{{ compare.label }}</b>
            </div>
            <div class="cmp-bar">
              <span class="zone under"></span>
              <span class="zone in"></span>
              <span class="zone over"></span>
              <span class="pin" :style="{ left: compare.pin + '%' }"></span>
            </div>
            <div class="cmp-scale">
              <span>{{ money(demand.budgetMin) }}</span>
              <span>{{ money(demand.budgetMax) }}</span>
            </div>
          </div>

          <!-- O9：偏差超过配置阈值时的提示（仅提示，不阻断提交） -->
          <div v-if="deviationTip" class="dev-warn">
            <van-icon name="warning-o" />
            <span>{{ deviationTip }}</span>
          </div>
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
          <span v-if="isEpisode">按集成片需求按「每集单价 × 集数」计价，集数由需求方固化；提交后同一需求不可重复报价。</span>
          <span v-else>提交后同一需求不可重复报价；A/B/C 数量按需求配比自动带入，请核对承接口径。</span>
        </div>
      </template>
    </div>

    <div v-if="demand" class="apply-bar">
      <van-button
        type="primary"
        block
        round
        :loading="submitting"
        :disabled="submitting || submitted || !!alreadyApplied"
        @click="onSubmit"
      >
        {{ submitText }}
      </van-button>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { showToast, showConfirmDialog } from 'vant'
import { submitApply, getRefPrice } from '@/features/apply/api'
import { money } from '@/shared/format'
import { contentTypeInfo, contentUnit } from '@/features/demand/contentType'

const props = defineProps({ demand: { type: Object, default: null } })
const emit = defineEmits(['back', 'submitted'])

const submitting = ref(false)
/** DEMA14：本页已提交成功 → 立即置为已报价，同一页面再点也不会发出第二次请求 */
const submitted = ref(false)
/** 平台参考价（O9，服务端按 cfg_pricing × 需求配比试算；拿不到则不展示该卡片，不影响报价） */
const refPrice = ref(null)

/** DEMA14：后端下发的「我对该需求的有效报价」，非空即已报价，禁止再提交 */
const alreadyApplied = computed(() => (refPrice.value && refPrice.value.myApply) || null)

/** 底部按钮文案：已报价 / 已提交 / 待提交 */
const submitText = computed(() => {
  if (alreadyApplied.value) {
    return `已报价 · ${alreadyApplied.value.orderActive ? '进行中' : (alreadyApplied.value.statusDesc || '待审核')}`
  }
  return submitted.value ? '已提交报价' : '提交报价'
})

const levels = [
  { key: 'A', countField: 'shotA', priceField: 'priceA' },
  { key: 'B', countField: 'shotB', priceField: 'priceB' },
  { key: 'C', countField: 'shotC', priceField: 'priceC' }
]

const form = reactive({
  priceA: '',
  priceB: '',
  priceC: '',
  episodeUnitPrice: '',
  deliveryDays: '',
  batchPlan: '',
  applyIntro: ''
})

/** DEMA2/DEMA3：按集成片（EPISODE）走「每集单价 × 集数」，按素材仍是 A/B/C 单价 × 数量 */
const isEpisode = computed(() => props.demand?.outsourceMode === 'EPISODE')

/** DEMA13：内容类型与量词（图片 张 / 视频 条 / 镜头 镜 / 文案 篇） */
const ct = computed(() => contentTypeInfo(props.demand || {}))
const unit = computed(() => props.demand?.contentUnit || contentUnit(props.demand || {}))
const episodeCount = computed(() => Number(props.demand?.episodeCount) || 0)

// 需求变化时，交期默认带入需求交期；单价留空由接单人填
watch(
  () => props.demand,
  (d) => {
    if (d) form.deliveryDays = String(d.deliveryDays || '')
  },
  { immediate: true }
)

// 参考价只读拉一次；失败静默（拦截器已提示），页面退化为「无参考价」照常报价
async function loadRefPrice() {
  const id = props.demand && props.demand.id
  if (!id) return
  try {
    refPrice.value = await getRefPrice(id)
  } catch (err) {
    refPrice.value = null
  }
}

onMounted(loadRefPrice)
watch(() => (props.demand && props.demand.id), () => {
  // 换了一条需求：清掉上一次的「已提交」标记，重新按后端返回的 myApply 判断
  submitted.value = false
  loadRefPrice()
})

/** 某等级的参考单价（页面行内提示用） */
function refOf(level) {
  const list = (refPrice.value && refPrice.value.items) || []
  const hit = list.find((it) => it.shotLevel === level)
  return hit ? hit.refPrice : null
}

/** 一键按参考价填充（按素材填 A/B/C 单价；按集填每集单价），仍可手动改 */
function fillByRef() {
  const data = refPrice.value
  if (!data) {
    showToast('参考价暂不可用')
    return
  }
  if (isEpisode.value) {
    if (data.episodeUnitPrice == null) {
      showToast('需求方未填预算，暂无法给每集参考价')
      return
    }
    form.episodeUnitPrice = String(data.episodeUnitPrice)
    showToast('已按参考价填充，可继续调整')
    return
  }
  const list = data.items || []
  if (!list.length) {
    showToast('参考价暂不可用')
    return
  }
  list.forEach((it) => {
    const lv = levels.find((x) => x.key === it.shotLevel)
    if (lv && it.refPrice !== null && it.refPrice !== undefined) {
      form[lv.priceField] = String(it.refPrice)
    }
  })
  showToast('已按参考价填充，可继续调整')
}

// 金额不信任前端，这里仅做展示用预估
const estimated = computed(() => {
  if (!props.demand) return 0
  if (isEpisode.value) {
    // DEMA3-D2：按集成片 = 每集单价 × 集数
    const price = Number(form.episodeUnitPrice) || 0
    return Math.round(price * episodeCount.value * 100) / 100
  }
  let sum = 0
  levels.forEach((lv) => {
    const qty = Number(props.demand[lv.countField]) || 0
    const price = Number(form[lv.priceField]) || 0
    sum += qty * price
  })
  return Math.round(sum * 100) / 100
})

/** 需求方预算区间 */
const budget = computed(() => {
  const d = props.demand
  if (!d) return null
  const min = Number(d.budgetMin)
  const max = Number(d.budgetMax)
  if (Number.isNaN(min) || Number.isNaN(max) || max <= 0) return null
  return { min, max }
})

/**
 * O9：您的报价 vs 需求方预算（三档：低于下限 / 区间内 / 高于上限）
 * pin 为对比条上的位置百分比：区间内按比例落在中段，超/低则贴边并保持可见
 */
const compare = computed(() => {
  const b = budget.value
  if (!b || !estimated.value || estimated.value <= 0) return null
  const z = estimated.value
  let level = 'in'
  let label = '在预算区间内'
  let pin = 50
  if (z > b.max) {
    level = 'over'
    label = `高于预算上限 ${money(z - b.max)}`
    pin = 82 + Math.min(13, ((z - b.max) / b.max) * 30)
  } else if (z < b.min) {
    level = 'under'
    label = `低于预算下限 ${money(b.min - z)}`
    pin = 18 - Math.min(13, ((b.min - z) / b.max) * 30)
  } else {
    const span = b.max - b.min
    pin = span > 0 ? 18 + ((z - b.min) / span) * 64 : 50
  }
  return { level, label, pin }
})

/** O9：报价相对平台参考价的偏差提示（阈值取服务端配置，未配置则始终不提示） */
const deviationTip = computed(() => {
  const refData = refPrice.value
  if (!refData || !refData.deviationWarn) return ''
  const refTotal = Number(refData.refTotal)
  const warn = Number(refData.deviationWarn)
  if (!refTotal || !warn || !estimated.value || estimated.value <= 0) return ''
  const pct = (estimated.value - refTotal) / refTotal
  if (Math.abs(pct) <= warn) return ''
  const dir = pct > 0 ? '高于' : '低于'
  const limit = Math.round(warn * 100)
  return `报价与参考价偏差较大（${dir}参考总价 ${Math.abs(pct * 100).toFixed(0)}%，阈值 ${limit}%），可能影响录用`
})

// 交期参考建议：按平台参考产能反算，仅提示，不阻挡提交（B21）；按集成片没有镜头量，不提示
const suggestTip = computed(() => {
  const d = props.demand
  if (!d || isEpisode.value || !d.shotTotal || !d.suggestDeliveryDays) return ''
  return `参考建议：按平台参考产能 ${d.refDailyCapacity} ${unit.value}/天，${d.shotTotal} ${unit.value}约需 ${d.suggestDeliveryDays} 天`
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
  // DEMA14：loading + 状态双保险，同一页面连点不会发出第二次请求
  if (submitting.value || submitted.value || alreadyApplied.value) return
  if (!props.demand) return

  // DEMA3-D2：按集成片只校验每集单价，按素材仍逐档校验 A/B/C 单价
  const payload = { demandId: props.demand.id }
  if (isEpisode.value) {
    const price = form.episodeUnitPrice
    if (price === '' || price === null || Number.isNaN(Number(price))) {
      showToast('请填写每集单价')
      return
    }
    if (Number(price) <= 0) {
      showToast('每集单价须大于 0')
      return
    }
    if (!episodeCount.value) {
      showToast('该需求未填集数，暂不能按集报价')
      return
    }
    payload.episodeUnitPrice = Number(price)
  } else {
    const items = []
    for (const lv of levels) {
      const qty = Number(props.demand[lv.countField])
      const price = form[lv.priceField]
      if (price === '' || price === null || Number.isNaN(Number(price))) {
        showToast(`请填写 ${lv.key} 级${ct.value.label}单价`)
        return
      }
      if (Number(price) <= 0) {
        showToast(`${lv.key} 级${ct.value.label}单价须大于 0`)
        return
      }
      items.push({ shotLevel: lv.key, quantity: qty, unitPrice: Number(price) })
    }
    payload.items = items
  }

  const deliveryDays = Number(form.deliveryDays)
  if (!deliveryDays || deliveryDays <= 0) {
    showToast('请填写承诺交期')
    return
  }

  // O9：提交前二次确认，展示服务端口径的预估总价与交期，避免误提交
  try {
    await showConfirmDialog({
      title: '确认提交报价',
      message: `总价 ${money(estimated.value)}，承诺交期 ${deliveryDays} 天。\n提交后同一需求不可重复报价（被驳回后可重新投递）。`,
      confirmButtonText: '确认提交',
      cancelButtonText: '再想想'
    })
  } catch (err) {
    return
  }

  submitting.value = true
  try {
    const res = await submitApply({
      ...payload,
      deliveryDays,
      batchPlan: form.batchPlan,
      applyIntro: form.applyIntro
    })
    // 提交成功立即置已报价：按钮禁用、文案锁定，避免用户返回后再次提交
    submitted.value = true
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
  /* 底部提交条 + Tabbar 双预留 */
  padding-bottom: calc(158px + env(safe-area-inset-bottom, 0px));
  background: var(--fl-bg);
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
  position: relative;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.2px;
  margin-bottom: 12px;
  padding-left: 9px;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 3px;
    bottom: 3px;
    width: 3px;
    border-radius: 3px;
    background: var(--fl-grad-cta);
  }
}

/* ==================== O9：平台参考价 ==================== */
.ref-head {
  display: flex;
  align-items: center;
  justify-content: space-between;

  .sec-title {
    margin-bottom: 0;
  }
}

.ref-list {
  margin-top: 10px;
}

.ref-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px dashed #f2f3f5;
  font-size: 12.5px;

  &:last-child {
    border-bottom: none;
  }

  .rl {
    flex: none;
    width: 46px;
    font-weight: 600;
  }

  .rq {
    flex: 1;
    min-width: 0;
    color: #646566;
  }

  .ra {
    flex: none;
    font-weight: 600;
    color: #323233;
  }
}

.ref-total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 10px;
  padding: 10px 12px;
  background: #f4f2ff;
  border-radius: 8px;
  font-size: 13px;

  b {
    font-size: 17px;
    color: #5b4be8;
  }
}

.ref-sub {
  margin-top: 6px;
  font-size: 11.5px;
  color: #646566;
}

.ref-note {
  margin-top: 6px;
  font-size: 11px;
  color: #969799;
  line-height: 1.6;
}

.qr-ref {
  margin-left: 6px;
  color: #5b4be8;
}

/* ==================== O9：报价 vs 预算对比条 ==================== */
.cmp {
  margin-top: 12px;
  padding: 10px 12px;
  background: #f7f8fa;
  border-radius: 8px;

  .cmp-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
    color: #646566;

    .cmp-label {
      flex: none;
      font-size: 12px;
      font-weight: 600;
    }
  }

  &.in .cmp-label {
    color: #07c160;
  }

  &.under .cmp-label {
    color: #ff8917;
  }

  &.over .cmp-label {
    color: #ee0a24;
  }

  .cmp-bar {
    position: relative;
    display: flex;
    height: 8px;
    margin: 10px 0 4px;
    border-radius: 4px;

    .zone {
      height: 100%;
    }

    .zone.under {
      width: 18%;
      background: #ffd591;
      border-radius: 4px 0 0 4px;
    }

    .zone.in {
      width: 64%;
      background: #95d475;
    }

    .zone.over {
      width: 18%;
      background: #ffb4b4;
      border-radius: 0 4px 4px 0;
    }

    .pin {
      position: absolute;
      top: 50%;
      width: 10px;
      height: 10px;
      margin-left: -5px;
      transform: translateY(-50%);
      background: #fff;
      border: 2px solid #323233;
      border-radius: 50%;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    }
  }

  .cmp-scale {
    display: flex;
    justify-content: space-between;
    font-size: 10.5px;
    color: #969799;
  }
}

/* ==================== O9：偏差提示 ==================== */
.dev-warn {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 10px;
  padding: 8px 10px;
  background: #fff2e8;
  border-radius: 8px;
  font-size: 11.5px;
  color: #ad4e00;
  line-height: 1.6;

  .van-icon {
    flex: none;
    margin-top: 2px;
  }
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

/* 底部提交条：停在 Tabbar 上方，不遮挡底部导航 */
.apply-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(58px + env(safe-area-inset-bottom, 0px));
  padding: 10px var(--fl-gutter);
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: saturate(180%) blur(14px);
  border-top: 0.5px solid rgba(24, 24, 39, 0.06);
  box-shadow: 0 -8px 24px rgba(40, 30, 90, 0.06);
  z-index: 20;

  :deep(.van-button) {
    height: 44px;
    font-size: 15px;
    font-weight: 600;
  }
}
/* ==================== O5 视觉层：报价页 ==================== */
.d-head .d-title {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.3px;
}

.d-head .d-no {
  font-size: 10px;
  color: #b9b9c7;
}

.d-hint {
  display: inline-block;
  margin-top: 10px;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--fl-soft);
  color: var(--fl-brand);
  font-size: 11px;
}

.ref-card {
  background: linear-gradient(140deg, #fbfaff 0%, #fff 48%, #f7f2ff 100%);
  border: 0.5px solid rgba(106, 92, 255, 0.14);
}

.ref-row {
  border-bottom-color: #f0edfb;

  .rl {
    color: var(--fl-brand);
  }

  .ra {
    color: var(--fl-ink);
  }
}

.ref-total {
  background: #f3f0ff;

  b {
    font-size: 20px;
    color: var(--fl-brand);
    letter-spacing: -0.4px;
  }
}

.ref-sub {
  font-size: 11px;
  color: var(--fl-ink-3);
}

.ref-note {
  font-size: 10.5px;
  color: #b9b9c7;
}

.quote-row {
  border-bottom-color: #f7f7fc;

  .qr-label {
    width: 70px;
    font-size: 13.5px;
  }

  .qr-need {
    font-size: 11px;
    color: var(--fl-ink-3);
  }

  .qr-ref {
    color: var(--fl-brand);
  }

  .qr-price {
    padding: 8px 0 0;

    :deep(.van-cell) {
      padding: 8px 10px;
      background: #f7f7fb;
      border-radius: 10px;
    }

    :deep(.van-field__label) {
      font-size: 12px;
      color: var(--fl-ink-2);
    }
  }
}

.calc {
  margin-top: 14px;
  background: #f7f6ff;
  border-radius: 12px;
  padding: 11px 12px;

  .calc-val {
    font-size: 20px;
    letter-spacing: -0.4px;
    color: var(--fl-danger);
  }
}

.calc-tip {
  font-size: 10.5px;
  color: var(--fl-ink-3);
}

.cmp {
  background: #f7f7fb;
  border-radius: 12px;

  &.in .cmp-label {
    color: #0e9f5b;
  }

  &.under .cmp-label {
    color: #c47a12;
  }

  &.over .cmp-label {
    color: var(--fl-danger);
  }

  .cmp-bar .pin {
    border-color: var(--fl-brand);
    box-shadow: 0 2px 6px rgba(106, 92, 255, 0.35);
  }
}

.dev-warn {
  background: #fff7e8;
  border-radius: 10px;
  color: #c47a12;
}

.tip-card {
  margin: 0 var(--fl-gutter);
  background: #fff8eb;
  border-radius: 12px;
  color: #c47a12;
  font-size: 11px;
}

/* DEMA14：已报价锁定提示卡 */
.dup-card {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin: 0 var(--fl-gutter) 12px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #f2f6ff;
  border: 0.5px solid rgba(106, 92, 255, 0.14);

  .dup-ico {
    flex-shrink: 0;
    margin-top: 1px;
    font-size: 16px;
    color: var(--fl-brand);
  }

  .dup-title {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--fl-ink);
  }

  .dup-sub {
    margin-top: 4px;
    font-size: 11.5px;
    line-height: 1.6;
    color: var(--fl-ink-3);
  }
}
</style>

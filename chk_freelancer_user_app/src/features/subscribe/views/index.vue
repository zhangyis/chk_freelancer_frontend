<template>
  <div class="sub-page">
    <van-nav-bar title="订阅条件" left-arrow fixed placeholder @click-left="$emit('back')">
      <template #right>
        <span class="nav-btn" :class="{ disabled: options.usedCount >= options.maxCount }" @click="openForm()">
          新建
        </span>
      </template>
    </van-nav-bar>

    <!-- 概览：多少条开着、多少条上限；命中过一次的会在列表里显示「已提醒 N 次」 -->
    <section class="summary">
      <div class="sum-item">
        <div class="sum-v">{{ options.enabledCount || 0 }}</div>
        <div class="sum-k">条开启中</div>
      </div>
      <div class="sum-divider"></div>
      <div class="sum-item">
        <div class="sum-v">{{ options.usedCount || 0 }}/{{ options.maxCount || 10 }}</div>
        <div class="sum-k">已建 / 上限</div>
      </div>
    </section>

    <div class="tabs">
      <button
        v-for="s in statuses"
        :key="s.code"
        type="button"
        class="tab"
        :class="{ active: status === s.code }"
        @click="switchStatus(s.code)"
      >
        {{ s.name }}
      </button>
    </div>

    <van-list
      v-model:loading="loading"
      :finished="finished"
      :immediate-check="false"
      :finished-text="list.length ? '没有更多了' : ''"
      @load="load"
    >
      <div v-if="error" class="empty-wrap">
        <van-empty image="error" description="订阅加载失败">
          <van-button size="small" round type="primary" @click="reload">重新加载</van-button>
        </van-empty>
      </div>

      <!-- 空态：引导文案由后端下发，前端不写死业务口径 -->
      <div v-else-if="finished && !list.length" class="empty-wrap">
        <van-empty image="search" description="还没有订阅条件">
          <div class="hint">{{ options.emptyHint }}</div>
          <van-button size="small" round type="primary" @click="openForm()">建第一条</van-button>
        </van-empty>
      </div>

      <article v-for="item in list" :key="item.id" class="card sub-card" :class="{ off: !item.enabled }">
        <div class="sub-head">
          <div class="sub-title">
            <span class="t">{{ item.title || item.conditionText }}</span>
            <span class="state" :class="item.enabled ? 'on' : 'off'">{{ item.enabled ? '开启' : '已关闭' }}</span>
          </div>
          <van-switch
            :model-value="item.enabled"
            size="20px"
            @update:model-value="(v) => onToggle(item, v)"
          />
        </div>

        <!-- 条件明细：题材 / 画风 / 预算 / 关键词，只展示真正设置了的项 -->
        <div class="sub-tags">
          <span v-if="item.title" class="tag">{{ item.conditionText }}</span>
          <span v-else-if="!item.conditionText" class="tag">全部新发布</span>
          <span class="tag hits">已提醒 {{ item.hitCount || 0 }} 次</span>
          <span v-if="item.lastHitTime" class="tag time">最近 {{ datetime(item.lastHitTime) }}</span>
        </div>

        <div class="sub-foot">
          <span class="foot-hint">{{ item.enabled ? '命中后会在消息中心提醒你' : '关闭期间不会提醒，打开即恢复' }}</span>
          <span class="foot-ops">
            <button type="button" class="op" @click="openForm(item)">编辑</button>
            <button type="button" class="op danger" @click="onDelete(item)">删除</button>
          </span>
        </div>
      </article>
    </van-list>

    <!-- 新建 / 编辑：底部弹层表单，条件全空表示「全部新发布都提醒」 -->
    <van-popup v-model:show="formVisible" position="bottom" round :style="{ maxHeight: '88%' }">
      <div class="form">
        <div class="form-head">
          <span class="fh-title">{{ form.id ? '编辑订阅' : '新建订阅' }}</span>
          <van-icon name="cross" class="fh-close" @click="formVisible = false" />
        </div>

        <van-field v-model="form.title" label="名称" maxlength="40" placeholder="可不填，页面按条件自动命名" />

        <van-field
          :model-value="form.theme || '不限'"
          label="题材"
          readonly
          is-link
          @click="themeSheet = true"
        />
        <van-field
          :model-value="form.style || '不限'"
          label="画风"
          readonly
          is-link
          @click="styleSheet = true"
        />

        <div class="budget-row">
          <van-field
            v-model="form.budgetMin"
            type="digit"
            label="预算"
            placeholder="下限"
            input-align="center"
          />
          <span class="dash">—</span>
          <van-field v-model="form.budgetMax" type="digit" placeholder="上限" input-align="center" />
          <span class="unit">元</span>
        </div>

        <van-field v-model="form.keyword" label="关键词" maxlength="60" placeholder="如 都市、悬疑、二次元" />

        <div class="form-switch">
          <span>保存后立即开启</span>
          <van-switch v-model="form.enabled" size="20px" />
        </div>

        <div class="form-tip">
          条件全空 = 每一条新需求/新整包都提醒；填得越多命中越准。预算按「与需求预算有交集」判断。
        </div>

        <div class="form-actions">
          <van-button block round plain type="primary" @click="formVisible = false">取消</van-button>
          <van-button block round type="primary" :loading="saving" @click="submit">保存</van-button>
        </div>
      </div>
    </van-popup>

    <!-- 题材 / 画风：来自字典表，运营改完即生效 -->
    <van-action-sheet
      v-model:show="themeSheet"
      :actions="themeActions"
      cancel-text="取消"
      close-on-click-action
      @select="(a) => (form.theme = a.value)"
    />
    <van-action-sheet
      v-model:show="styleSheet"
      :actions="styleActions"
      cancel-text="取消"
      close-on-click-action
      @select="(a) => (form.style = a.value)"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { showConfirmDialog, showSuccessToast, showToast } from 'vant'
import {
  getSubscriptionOptions,
  getSubscriptionPage,
  saveSubscription,
  toggleSubscription,
  deleteSubscription
} from '@/features/subscribe/api'
import { datetime } from '@/shared/format'

const emit = defineEmits(['back'])
const options = ref({ themes: [], styles: [], statuses: [], maxCount: 10, usedCount: 0, enabledCount: 0, emptyHint: '' })
const list = ref([])
const loading = ref(false)
const finished = ref(false)
const error = ref(false)
const pageNum = ref(1)
const pageSize = 10
const status = ref('ALL')
const total = ref(0)

const statuses = computed(() => options.value.statuses || [])

/* -------------------- 列表 -------------------- */

async function load() {
  loading.value = true
  try {
    const res = await getSubscriptionPage({ pageNum: pageNum.value, pageSize, status: status.value })
    const rows = res.list || []
    list.value = pageNum.value === 1 ? rows : list.value.concat(rows)
    total.value = res.total || 0
    finished.value = list.value.length >= total.value
    pageNum.value += 1
    error.value = false
  } catch (err) {
    error.value = !list.value.length
    finished.value = true
  } finally {
    loading.value = false
  }
}

function reload() {
  pageNum.value = 1
  finished.value = false
  list.value = []
  error.value = false
  load()
  loadOptions()
}

function switchStatus(code) {
  if (status.value === code) return
  status.value = code
  reload()
}

async function loadOptions() {
  try {
    const data = await getSubscriptionOptions()
    options.value = { ...options.value, ...data }
  } catch (err) {
    // 选项接口异常时不阻塞列表（题材/画风下拉会只剩「不限」）
  }
}

/* -------------------- 开关 / 删除 -------------------- */

async function onToggle(item, value) {
  const before = item.enabled
  item.enabled = value
  try {
    const updated = await toggleSubscription({ id: item.id, enabled: value })
    item.enabled = updated.enabled
    loadOptions()
    showSuccessToast(updated.enabled ? '已开启' : '已关闭')
  } catch (err) {
    item.enabled = before
  }
}

async function onDelete(item) {
  try {
    await showConfirmDialog({
      title: '删除订阅',
      message: `删除「${item.title || item.conditionText}」后不再提醒，确认删除？`
    })
  } catch (err) {
    return
  }
  try {
    await deleteSubscription(item.id)
    showSuccessToast('已删除')
    reload()
  } catch (err) {
    // 拦截器已提示
  }
}

/* -------------------- 表单 -------------------- */

const formVisible = ref(false)
const saving = ref(false)
const themeSheet = ref(false)
const styleSheet = ref(false)
const form = reactive(emptyForm())

function emptyForm() {
  return { id: null, title: '', theme: '', style: '', budgetMin: '', budgetMax: '', keyword: '', enabled: true }
}

function openForm(item) {
  if (!item && options.value.usedCount >= options.value.maxCount) {
    showToast(`最多只能建 ${options.value.maxCount} 条，请先删掉用不上的`)
    return
  }
  Object.assign(form, item ? {
    id: item.id,
    title: item.title || '',
    theme: item.theme || '',
    style: item.style || '',
    budgetMin: item.budgetMin === null || item.budgetMin === undefined ? '' : String(item.budgetMin),
    budgetMax: item.budgetMax === null || item.budgetMax === undefined ? '' : String(item.budgetMax),
    keyword: item.keyword || '',
    enabled: !!item.enabled
  } : emptyForm())
  formVisible.value = true
}

const themeActions = computed(() => [
  { name: '不限', value: '' },
  ...(options.value.themes || []).map((t) => ({ name: t.name, value: t.value || t.code }))
])

const styleActions = computed(() => [
  { name: '不限', value: '' },
  ...(options.value.styles || []).map((s) => ({ name: s.name, value: s.value || s.code }))
])

async function submit() {
  if (form.budgetMin !== '' && form.budgetMax !== '' && Number(form.budgetMin) > Number(form.budgetMax)) {
    showToast('预算下限不能大于上限')
    return
  }
  saving.value = true
  try {
    await saveSubscription({
      id: form.id,
      title: form.title || null,
      theme: form.theme || null,
      style: form.style || null,
      budgetMin: form.budgetMin === '' ? null : Number(form.budgetMin),
      budgetMax: form.budgetMax === '' ? null : Number(form.budgetMax),
      keyword: form.keyword || null,
      enabled: form.enabled
    })
    formVisible.value = false
    showSuccessToast('已保存，命中后会提醒你')
    reload()
  } catch (err) {
    // 拦截器已提示
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadOptions()
  load()
})
</script>

<style scoped lang="scss">
.sub-page {
  min-height: 100vh;
  background: #f6f7fb;
  padding-bottom: 24px;
}

.nav-btn {
  color: var(--fl-brand, #6a5cff);
  font-size: 14px;

  &.disabled {
    color: #c7c7d1;
  }
}

.summary {
  display: flex;
  align-items: center;
  margin: 12px var(--fl-gutter, 14px) 0;
  padding: 14px 0;
  background: #fff;
  border-radius: var(--fl-r, 14px);
  box-shadow: var(--fl-shadow-sm, 0 2px 8px rgba(0, 0, 0, 0.04));
}

.sum-item {
  flex: 1;
  text-align: center;
}

.sum-v {
  font-size: 20px;
  font-weight: 600;
  color: #22223a;
}

.sum-k {
  margin-top: 2px;
  font-size: 11px;
  color: var(--fl-ink-3, #9a9aab);
}

.sum-divider {
  width: 1px;
  height: 26px;
  background: var(--fl-line, #eeeef4);
}

.tabs {
  display: flex;
  gap: 8px;
  padding: 12px var(--fl-gutter, 14px) 4px;
}

.tab {
  border: 0;
  background: #fff;
  color: #6b6b80;
  font-size: 13px;
  padding: 6px 14px;
  border-radius: 999px;
}

.tab.active {
  background: var(--fl-brand, #6a5cff);
  color: #fff;
}

.empty-wrap {
  padding: 18px 0;
}

.hint {
  margin: 6px 0 12px;
  font-size: 12px;
  line-height: 1.8;
  color: var(--fl-ink-3, #9a9aab);
}

.card {
  margin: 12px var(--fl-gutter, 14px) 0;
  padding: 14px;
  background: #fff;
  border-radius: var(--fl-r, 14px);
  box-shadow: var(--fl-shadow-sm, 0 2px 8px rgba(0, 0, 0, 0.04));
}

.sub-card.off {
  opacity: 0.66;
}

.sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.sub-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.sub-title .t {
  font-size: 15px;
  font-weight: 600;
  color: #22223a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.state {
  flex: none;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
}

.state.on {
  color: #12a15c;
  background: rgba(18, 161, 92, 0.12);
}

.state.off {
  color: #8a8f99;
  background: rgba(138, 143, 153, 0.12);
}

.sub-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.tag {
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 8px;
  color: #5b5b73;
  background: #f4f5fa;
}

.tag.hits {
  color: #d98a00;
  background: rgba(217, 138, 0, 0.1);
}

.tag.time {
  color: #8a8f99;
}

.sub-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--fl-line, #eeeef4);
}

.foot-hint {
  font-size: 11px;
  color: var(--fl-ink-3, #9a9aab);
}

.foot-ops {
  display: flex;
  gap: 14px;
}

.op {
  border: 0;
  background: transparent;
  font-size: 12px;
  color: var(--fl-brand, #6a5cff);
  padding: 0;
}

.op.danger {
  color: #c0392b;
}

/* ---------------------------- 表单 ---------------------------- */
.form {
  padding: 16px 14px 20px;
  background: #fff;
}

.form-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 10px;
}

.fh-title {
  font-size: 16px;
  font-weight: 600;
}

.fh-close {
  font-size: 18px;
  color: #9a9aab;
}

.budget-row {
  display: flex;
  align-items: center;
  padding: 0 2px;

  :deep(.van-field) {
    padding-left: 10px;
    padding-right: 10px;
    background: #f7f7fc;
    border-radius: 8px;
  }
}

.dash {
  margin: 0 8px;
  color: #9a9aab;
}

.unit {
  margin-left: 8px;
  font-size: 13px;
  color: #6b6b80;
}

.form-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px 6px;
  font-size: 14px;
  color: #22223a;
}

.form-tip {
  padding: 4px 16px 14px;
  font-size: 11px;
  line-height: 1.7;
  color: var(--fl-ink-3, #9a9aab);
}

.form-actions {
  display: flex;
  gap: 12px;
  padding: 0 2px;
}
</style>

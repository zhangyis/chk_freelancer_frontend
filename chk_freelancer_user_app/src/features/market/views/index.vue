<template>
  <div class="pkg-page">
    <van-nav-bar
      v-if="!showEditor"
      title="我的整包"
      left-arrow
      fixed
      placeholder
      @click-left="$emit('back')"
    >
      <template #right>
        <span class="nav-btn" @click="openEditor()">发布</span>
      </template>
    </van-nav-bar>

    <Editor
      v-if="showEditor"
      :package-id="editingId"
      :base-options="options"
      @back="closeEditor"
      @saved="onSaved"
    />

    <template v-else>
      <!-- 汇总：累计销量 / 累计收入（只统计已结算订单） -->
      <section class="summary">
        <div class="sum-item">
          <div class="sum-v">{{ summary.soldTotal }}</div>
          <div class="sum-k">累计销量（份）</div>
        </div>
        <div class="sum-divider"></div>
        <div class="sum-item">
          <div class="sum-v">{{ money(summary.incomeTotal) }}</div>
          <div class="sum-k">累计收入（已结算）</div>
        </div>
      </section>

      <div class="tabs">
        <button
          v-for="s in statusTabs"
          :key="s.code"
          type="button"
          class="tab"
          :class="{ active: query.status === s.code }"
          @click="switchTab(s.code)"
        >
          {{ s.label }}
          <em v-if="s.count > 0">{{ s.count }}</em>
        </button>
      </div>

      <van-list
        v-model:loading="loading"
        :finished="finished"
        :immediate-check="false"
        :finished-text="list.length ? '没有更多了' : ''"
        @load="load"
      >
        <div v-if="!loading && !list.length" class="empty">
          <van-icon name="gift-o" class="empty-icon" />
          <p>{{ query.status === 'ALL' ? '还没有发布整包' : '这个状态下暂时没有整包' }}</p>
          <van-button type="primary" size="small" round @click="openEditor()">发布我的第一个整包</van-button>
        </div>

        <article v-for="p in list" :key="p.id" class="pkg-card">
          <div class="cover">
            <img v-if="p.coverUrl" :src="p.coverUrl" alt="" />
            <div v-else class="cover-ph"><van-icon name="photo-o" /></div>
            <span class="badge" :style="badgeStyle(p.status)">{{ statusText(p.status) }}</span>
          </div>

          <div class="body">
            <div class="name-row">
              <h3 class="name">{{ p.name }}</h3>
            </div>
            <div class="meta">
              <span>{{ p.shotCount }} 镜</span>
              <span v-if="p.shotA || p.shotB || p.shotC">A{{ p.shotA }} / B{{ p.shotB }} / C{{ p.shotC }}</span>
              <span>{{ p.deliveryDays }} 天</span>
              <span>返工 {{ p.reworkLimit }} 次</span>
            </div>
            <div class="price-row">
              <span class="price">{{ money(p.price) }}</span>
              <span class="sold">已售 {{ p.soldCount }} 份</span>
              <span class="income">收入 {{ money(p.income) }}</span>
            </div>
            <div class="stock">
              <span v-if="p.stockTotal > 0">库存 {{ p.stockLeft }} / {{ p.stockTotal }}</span>
              <span v-else>不限量</span>
              <span class="dot">·</span>
              <span>{{ p.deliverTypeDesc }}</span>
            </div>

            <div v-if="p.status === 'REJECTED' && p.rejectReason" class="reject">
              驳回原因：{{ p.rejectReason }}
            </div>

            <div class="actions">
              <button
                v-if="canEdit(p)"
                type="button"
                class="act ghost"
                @click="openEditor(p.id)"
              >
                编辑
              </button>
              <button
                v-if="p.status === 'DRAFT' || p.status === 'REJECTED'"
                type="button"
                class="act primary"
                @click="doSubmit(p)"
              >
                {{ p.status === 'REJECTED' ? '重新提交' : '提交审核' }}
              </button>
              <button
                v-if="p.status === 'ON' || p.status === 'SOLD_OUT'"
                type="button"
                class="act ghost"
                @click="doOffline(p)"
              >
                下架
              </button>
              <span v-if="p.status === 'PENDING'" class="act-tip">审核中，暂不可编辑</span>
              <span v-if="p.status === 'OFF'" class="act-tip">下架中，编辑并重新提审后再次上架</span>
            </div>
          </div>
        </article>
      </van-list>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { showConfirmDialog, showSuccessToast, showToast } from 'vant'
import Editor from './editor.vue'
import {
  STATUS_META,
  getPackageOptions,
  getPackagePage,
  money,
  offlinePackage,
  submitPackage
} from '../api'

defineEmits(['back'])

const options = ref({})
const summary = ref({ soldTotal: 0, incomeTotal: 0 })
const query = ref({ pageNum: 1, pageSize: 10, status: 'ALL', keyword: '' })
const list = ref([])
const loading = ref(false)
const finished = ref(false)
const showEditor = ref(false)
const editingId = ref(null)

const statusTabs = computed(() => {
  const counts = options.value.statusCounts || {}
  const tabs = [{ code: 'ALL', label: '全部', count: counts.ALL || 0 }]
  ;['DRAFT', 'PENDING', 'ON', 'SOLD_OUT', 'OFF', 'REJECTED'].forEach((code) => {
    tabs.push({ code, label: statusText(code), count: counts[code] || 0 })
  })
  return tabs
})

function statusText(code) {
  return STATUS_META[code]?.text || code
}

function badgeStyle(code) {
  const meta = STATUS_META[code] || {}
  return { color: meta.color || '#666', background: meta.bg || 'rgba(0,0,0,.06)' }
}

function canEdit(p) {
  return p.status !== 'PENDING'
}

async function loadOptions() {
  try {
    const res = await getPackageOptions()
    options.value = res || {}
    summary.value = {
      soldTotal: Number(res?.soldTotal || 0),
      incomeTotal: Number(res?.incomeTotal || 0)
    }
  } catch (e) {
    // 拦截器已提示
  }
}

async function load() {
  loading.value = true
  try {
    const res = await getPackagePage(query.value)
    const rows = res?.list || []
    list.value = query.value.pageNum === 1 ? rows : list.value.concat(rows)
    const total = Number(res?.total || 0)
    finished.value = list.value.length >= total
    query.value.pageNum += 1
  } catch (e) {
    finished.value = true
  } finally {
    loading.value = false
  }
}

function reload() {
  query.value.pageNum = 1
  list.value = []
  finished.value = false
  loading.value = false
  load()
}

function switchTab(code) {
  if (query.value.status === code) return
  query.value.status = code
  reload()
}

function openEditor(id) {
  editingId.value = id || null
  showEditor.value = true
}

function closeEditor() {
  showEditor.value = false
  editingId.value = null
}

async function onSaved() {
  closeEditor()
  await loadOptions()
  reload()
}

async function doSubmit(p) {
  if (p.status === 'OFF') {
    return showToast('已下架的整包请先编辑并保存，再提交审核')
  }
  try {
    await showConfirmDialog({
      title: '提交审核',
      message: `确认提交《${p.name}》给平台审核？通过后将在市集上架。`
    })
  } catch (e) {
    return
  }
  try {
    const res = await submitPackage(p.id)
    showSuccessToast(res?.tip || '已提交审核')
    await loadOptions()
    reload()
  } catch (e) {
    // 拦截器已提示
  }
}

async function doOffline(p) {
  try {
    await showConfirmDialog({
      title: '下架整包',
      message: `下架后《${p.name}》将从市集移除，买家无法购买。确认下架？`
    })
  } catch (e) {
    return
  }
  try {
    const res = await offlinePackage(p.id)
    showSuccessToast(res?.tip || '已下架')
    await loadOptions()
    reload()
  } catch (e) {
    // 拦截器已提示
  }
}

onMounted(async () => {
  await loadOptions()
  reload()
})
</script>

<style scoped>
.pkg-page {
  min-height: 100vh;
  padding-bottom: 24px;
  background: #f5f6f8;
}

.nav-btn {
  font-size: 14px;
  font-weight: 600;
  color: #2f6bff;
}

.summary {
  display: flex;
  align-items: center;
  margin: 12px 12px 0;
  padding: 16px 8px;
  border-radius: 14px;
  background: linear-gradient(135deg, #2f6bff, #5b8dff);
  color: #fff;
  box-shadow: 0 6px 18px rgba(47, 107, 255, 0.22);
}

.sum-item {
  flex: 1;
  text-align: center;
}

.sum-v {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
}

.sum-k {
  margin-top: 2px;
  font-size: 12px;
  opacity: 0.85;
}

.sum-divider {
  width: 1px;
  height: 30px;
  background: rgba(255, 255, 255, 0.35);
}

.tabs {
  display: flex;
  gap: 8px;
  padding: 12px;
  overflow-x: auto;
  white-space: nowrap;
}

.tab {
  flex: none;
  padding: 6px 12px;
  border: 0;
  border-radius: 999px;
  background: #fff;
  color: #4a4f57;
  font-size: 13px;
}

.tab em {
  margin-left: 4px;
  font-style: normal;
  color: #2f6bff;
}

.tab.active {
  background: rgba(47, 107, 255, 0.12);
  color: #2f6bff;
  font-weight: 600;
}

.empty {
  padding: 48px 24px;
  text-align: center;
  color: #8a8f99;
}

.empty-icon {
  font-size: 40px;
  color: #c8ccd4;
}

.empty p {
  margin: 8px 0 16px;
  font-size: 13px;
}

.pkg-card {
  display: flex;
  gap: 12px;
  margin: 0 12px 12px;
  padding: 12px;
  border-radius: 14px;
  background: #fff;
}

.cover {
  position: relative;
  flex: none;
  width: 96px;
  height: 128px;
  border-radius: 10px;
  overflow: hidden;
  background: #eef0f4;
}

.cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-ph {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: #b9bec7;
  font-size: 22px;
}

.badge {
  position: absolute;
  left: 6px;
  top: 6px;
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
}

.body {
  flex: 1;
  min-width: 0;
}

.name {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #23272e;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
  font-size: 11px;
  color: #7b8089;
}

.meta span {
  padding: 1px 6px;
  border-radius: 4px;
  background: #f3f5f8;
}

.price-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 8px;
}

.price {
  font-size: 16px;
  font-weight: 700;
  color: #ff5a2e;
}

.sold,
.income {
  font-size: 11px;
  color: #7b8089;
}

.stock {
  margin-top: 4px;
  font-size: 11px;
  color: #9aa0a8;
}

.dot {
  margin: 0 4px;
}

.reject {
  margin-top: 6px;
  padding: 6px 8px;
  border-radius: 6px;
  background: rgba(192, 57, 43, 0.08);
  color: #c0392b;
  font-size: 11px;
  line-height: 1.5;
}

.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.act {
  padding: 5px 14px;
  border: 0;
  border-radius: 999px;
  font-size: 12px;
}

.act.ghost {
  background: #f1f3f6;
  color: #4a4f57;
}

.act.primary {
  background: #2f6bff;
  color: #fff;
  font-weight: 600;
}

.act-tip {
  font-size: 11px;
  color: #9aa0a8;
}
</style>

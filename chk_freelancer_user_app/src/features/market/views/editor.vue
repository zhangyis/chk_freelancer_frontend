<template>
  <div class="editor">
    <van-nav-bar
      :title="packageId ? '编辑整包' : '发布整包'"
      left-arrow
      fixed
      placeholder
      @click-left="$emit('back')"
    />

    <div v-if="loading" class="loading-wrap">
      <van-skeleton title :row="8" />
    </div>

    <template v-else>
      <van-cell-group inset title="基本信息">
        <van-field
          v-model="form.name"
          label="整包名称"
          placeholder="例如：末世废土 · 30 镜成套画面"
          :maxlength="120"
          show-word-limit
          required
        />
        <van-field
          v-model="form.contentDesc"
          label="说明"
          type="textarea"
          rows="2"
          autosize
          placeholder="这套整包包含什么、适合什么项目（可留空）"
          :maxlength="500"
          show-word-limit
        />
      </van-cell-group>

      <van-cell-group inset title="封面与样片">
        <div class="upload-block">
          <div class="upload-label">封面（必填，售卖卡片展示）</div>
          <div class="uploader">
            <div v-if="form.coverUrl" class="thumb">
              <img :src="form.coverUrl" alt="" />
              <span class="thumb-del" @click="form.coverUrl = ''">
                <van-icon name="cross" />
              </span>
            </div>
            <div v-else class="pick" @click="coverInput?.click()">
              <van-icon name="plus" />
              <span class="pick-text">{{ coverUploading ? `上传中 ${coverProgress}%` : '上传封面' }}</span>
            </div>
            <input ref="coverInput" type="file" accept="image/*" class="hidden-input" @change="onCoverPick" />
          </div>
        </div>

        <div class="upload-block">
          <div class="upload-label">样片（选填，买家购买前预览）</div>
          <div v-if="form.sampleUrl" class="sample">
            <video v-if="isVideo(form.sampleUrl)" :src="form.sampleUrl" controls playsinline class="sample-video" />
            <img v-else :src="form.sampleUrl" alt="" class="sample-img" />
            <span class="link" @click="form.sampleUrl = ''">移除样片</span>
          </div>
          <div v-else class="pick wide" @click="sampleInput?.click()">
            <van-icon name="video-o" />
            <span class="pick-text">{{ sampleUploading ? `上传中 ${sampleProgress}%` : '上传样片（mp4/mov 或图片）' }}</span>
          </div>
          <input
            ref="sampleInput"
            type="file"
            accept="video/mp4,video/quicktime,.mp4,.mov,image/*"
            class="hidden-input"
            @change="onSamplePick"
          />
        </div>
      </van-cell-group>

      <van-cell-group inset title="规格">
        <van-field label="交付类型" readonly>
          <template #input>
            <div class="chip-row">
              <span
                v-for="t in deliverTypes"
                :key="t.code"
                class="chip"
                :class="{ active: form.deliverType === t.code }"
                @click="form.deliverType = t.code"
              >
                {{ t.name }}
              </span>
            </div>
          </template>
        </van-field>

        <van-field label="题材" readonly>
          <template #input>
            <div class="chip-row">
              <span
                v-for="t in themes"
                :key="t"
                class="chip"
                :class="{ active: form.theme === t }"
                @click="form.theme = form.theme === t ? '' : t"
              >
                {{ t }}
              </span>
            </div>
          </template>
        </van-field>

        <van-field label="画风" readonly>
          <template #input>
            <div class="chip-row">
              <span
                v-for="s in styles"
                :key="s"
                class="chip"
                :class="{ active: form.style === s }"
                @click="form.style = form.style === s ? '' : s"
              >
                {{ s }}
              </span>
            </div>
          </template>
        </van-field>

        <van-field
          v-model.number="form.shotCount"
          type="digit"
          label="镜头数"
          placeholder="例如 30"
          required
        >
          <template #button>
            <span class="mini-btn" @click="autoRatio">按 2:6:2 分配</span>
          </template>
        </van-field>

        <div class="ratio-row">
          <div class="ratio-item">
            <span class="rk">A 级</span>
            <input v-model.number="form.shotA" type="number" min="0" class="ri" />
          </div>
          <div class="ratio-item">
            <span class="rk">B 级</span>
            <input v-model.number="form.shotB" type="number" min="0" class="ri" />
          </div>
          <div class="ratio-item">
            <span class="rk">C 级</span>
            <input v-model.number="form.shotC" type="number" min="0" class="ri" />
          </div>
        </div>
        <div class="ratio-tip" :class="{ err: ratioSum !== Number(form.shotCount || 0) }">
          配比合计 {{ ratioSum }} 镜<span v-if="ratioSum !== Number(form.shotCount || 0)">
            ，应等于镜头数 {{ form.shotCount || 0 }}</span>
        </div>

        <van-field v-model.number="form.deliveryDays" type="digit" label="交付天数" placeholder="7" required />
        <van-field v-model.number="form.reworkLimit" type="digit" label="免费返工" placeholder="2（1-3 次）" required />
        <van-field
          v-model.number="form.stockTotal"
          type="digit"
          label="可售份数"
          placeholder="0 = 不限量"
        />
        <div class="field-tip">售罄后自动从市集下架；补库存需编辑后重新提交审核</div>
      </van-cell-group>

      <van-cell-group inset title="价格">
        <van-field v-model.number="form.price" type="number" label="整包价（元）" placeholder="例如 8800" required />
      </van-cell-group>

      <div class="submit-bar">
        <button type="button" class="btn ghost" :disabled="submitting" @click="save(true)">
          {{ submitting && draftSaving ? '保存中…' : '存草稿' }}
        </button>
        <button type="button" class="btn primary" :disabled="submitting" @click="save(false)">
          {{ submitting && !draftSaving ? '提交中…' : '提交审核' }}
        </button>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { showSuccessToast, showToast } from 'vant'
import {
  getPackageDetail,
  savePackage,
  uploadPackageFile
} from '../api'

const props = defineProps({
  packageId: { type: [String, Number], default: null },
  baseOptions: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['back', 'saved'])

const loading = ref(false)
const submitting = ref(false)
const draftSaving = ref(false)
const coverUploading = ref(false)
const coverProgress = ref(0)
const sampleUploading = ref(false)
const sampleProgress = ref(0)
const coverInput = ref(null)
const sampleInput = ref(null)

const form = reactive({
  id: props.packageId || null,
  name: '',
  contentDesc: '',
  coverUrl: '',
  sampleUrl: '',
  deliverType: 'IMAGE',
  theme: '',
  style: '',
  shotCount: 30,
  shotA: 6,
  shotB: 18,
  shotC: 6,
  price: '',
  deliveryDays: 7,
  reworkLimit: 2,
  stockTotal: 0
})

const themes = computed(() => props.baseOptions?.themes || [])
const styles = computed(() => props.baseOptions?.styles || [])
const deliverTypes = computed(() => props.baseOptions?.deliverTypes || [
  { code: 'IMAGE', name: '画面' },
  { code: 'VIDEO', name: '视频' },
  { code: 'SCRIPT', name: '剧本' }
])

const ratioSum = computed(() => Number(form.shotA || 0) + Number(form.shotB || 0) + Number(form.shotC || 0))

function isVideo(url) {
  return /\.(mp4|mov)(\?|$)/i.test(url || '')
}

function autoRatio() {
  const total = Number(form.shotCount || 0)
  if (total < 5) {
    form.shotA = total
    form.shotB = 0
    form.shotC = 0
    return
  }
  const a = Math.max(1, Math.round(total * 0.2))
  const c = Math.max(1, Math.round(total * 0.2))
  form.shotA = a
  form.shotC = c
  form.shotB = Math.max(0, total - a - c)
}

async function onCoverPick(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file || coverUploading.value) return
  coverUploading.value = true
  coverProgress.value = 0
  try {
    const res = await uploadPackageFile(file, 'image', (p) => (coverProgress.value = p))
    form.coverUrl = res?.url || ''
    showToast('封面已上传')
  } catch (err) {
    // 拦截器已提示
  } finally {
    coverUploading.value = false
  }
}

async function onSamplePick(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file || sampleUploading.value) return
  const isVideoFile = /^video\//.test(file.type) || /\.(mp4|mov)$/i.test(file.name)
  sampleUploading.value = true
  sampleProgress.value = 0
  try {
    const res = await uploadPackageFile(file, isVideoFile ? 'video' : 'image', (p) => (sampleProgress.value = p))
    form.sampleUrl = res?.url || ''
    showToast('样片已上传')
  } catch (err) {
    // 拦截器已提示
  } finally {
    sampleUploading.value = false
  }
}

function validate() {
  if (!(form.name || '').trim()) return '请填写整包名称'
  const total = Number(form.shotCount || 0)
  if (total < 1) return '镜头数至少 1 镜'
  if (ratioSum.value !== total) return `镜头配比合计 ${ratioSum.value}，应等于镜头数 ${total}`
  if (!(Number(form.price) > 0)) return '整包价必须大于 0'
  if (!(Number(form.deliveryDays) >= 1)) return '交付天数至少 1 天'
  const rework = Number(form.reworkLimit)
  if (!(rework >= 1 && rework <= 3)) return '免费返工次数为 1-3 次'
  if (coverUploading.value || sampleUploading.value) return '素材还在上传，请稍候'
  return ''
}

async function save(draft) {
  if (submitting.value) return
  const msg = validate()
  if (msg) return showToast(msg)
  if (!draft && !form.coverUrl) return showToast('请上传封面后再提交审核')

  submitting.value = true
  draftSaving.value = draft
  try {
    const res = await savePackage({
      id: form.id,
      name: (form.name || '').trim(),
      coverUrl: form.coverUrl,
      sampleUrl: form.sampleUrl,
      deliverType: form.deliverType,
      theme: form.theme,
      style: form.style,
      shotCount: Number(form.shotCount),
      shotA: Number(form.shotA || 0),
      shotB: Number(form.shotB || 0),
      shotC: Number(form.shotC || 0),
      price: Number(form.price),
      deliveryDays: Number(form.deliveryDays),
      reworkLimit: Number(form.reworkLimit),
      stockTotal: Number(form.stockTotal || 0),
      contentDesc: (form.contentDesc || '').trim(),
      draft
    })
    showSuccessToast(res?.tip || (draft ? '已保存草稿' : '已提交审核'))
    emit('saved')
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

async function init() {
  if (!props.packageId) {
    autoRatio()
    return
  }
  loading.value = true
  try {
    const res = await getPackageDetail(props.packageId)
    const item = res?.item || {}
    Object.assign(form, {
      id: item.id,
      name: item.name || '',
      contentDesc: item.contentDesc || '',
      coverUrl: item.coverUrl || '',
      sampleUrl: item.sampleUrl || '',
      deliverType: item.deliverType || 'IMAGE',
      theme: item.theme || '',
      style: item.style || '',
      shotCount: item.shotCount || 0,
      shotA: item.shotA || 0,
      shotB: item.shotB || 0,
      shotC: item.shotC || 0,
      price: item.price ?? '',
      deliveryDays: item.deliveryDays || 7,
      reworkLimit: item.reworkLimit || 2,
      stockTotal: item.stockTotal || 0
    })
    if (item.status === 'ON' || item.status === 'SOLD_OUT') {
      showToast('编辑在售/售罄整包会重新进入待审核')
    }
  } catch (e) {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}

onMounted(init)
</script>

<style scoped>
.editor {
  min-height: 100vh;
  padding-bottom: 88px;
  background: #f5f6f8;
}

.loading-wrap {
  padding: 16px;
}

.hidden-input {
  display: none;
}

.upload-block {
  padding: 10px 16px;
}

.upload-label {
  margin-bottom: 8px;
  font-size: 12px;
  color: #7b8089;
}

.uploader {
  display: flex;
  gap: 10px;
}

.thumb {
  position: relative;
  width: 96px;
  height: 128px;
  border-radius: 10px;
  overflow: hidden;
  background: #eef0f4;
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.thumb-del {
  position: absolute;
  right: 4px;
  top: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 12px;
}

.pick {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 128px;
  border: 1px dashed #cfd4dc;
  border-radius: 10px;
  color: #8a8f99;
  background: #fff;
}

.pick.wide {
  width: 100%;
  height: 96px;
  flex-direction: row;
  gap: 8px;
}

.pick-text {
  margin-top: 4px;
  font-size: 12px;
}

.sample {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sample-video,
.sample-img {
  width: 100%;
  max-height: 220px;
  border-radius: 10px;
  background: #000;
  object-fit: contain;
}

.link {
  font-size: 12px;
  color: #2f6bff;
}

.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.chip {
  padding: 4px 10px;
  border-radius: 999px;
  background: #f1f3f6;
  color: #4a4f57;
  font-size: 12px;
}

.chip.active {
  background: rgba(47, 107, 255, 0.12);
  color: #2f6bff;
  font-weight: 600;
}

.mini-btn {
  font-size: 12px;
  color: #2f6bff;
}

.ratio-row {
  display: flex;
  gap: 10px;
  padding: 4px 16px 0;
}

.ratio-item {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 8px;
  background: #f5f6f8;
}

.rk {
  font-size: 12px;
  color: #7b8089;
}

.ri {
  width: 100%;
  border: 0;
  background: transparent;
  font-size: 14px;
  text-align: right;
  color: #23272e;
}

.ratio-tip {
  padding: 6px 16px 0;
  font-size: 11px;
  color: #7b8089;
}

.ratio-tip.err {
  color: #c0392b;
}

.field-tip {
  padding: 6px 16px 12px;
  font-size: 11px;
  color: #9aa0a8;
}

.submit-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  gap: 10px;
  padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.05);
}

.btn {
  flex: 1;
  height: 44px;
  border: 0;
  border-radius: 999px;
  font-size: 15px;
}

.btn.ghost {
  background: #f1f3f6;
  color: #4a4f57;
}

.btn.primary {
  background: #2f6bff;
  color: #fff;
  font-weight: 600;
}

.btn:disabled {
  opacity: 0.6;
}
</style>

<template>
  <div class="editor">
    <van-nav-bar :title="workId ? '编辑作品' : '发布作品'" left-arrow @click-left="$emit('back')">
      <template #right>
        <span class="save" :class="{ disabled: submitting }" @click="submit">
          {{ submitting ? '提交中' : '提交' }}
        </span>
      </template>
    </van-nav-bar>

    <div v-if="loading" class="empty-wrap">
      <van-skeleton title :row="6" />
    </div>

    <template v-else>
      <van-cell-group inset title="作品类型">
        <div class="type-row">
          <div
            v-for="t in workTypes"
            :key="t.code"
            class="type-item"
            :class="{ active: form.workType === t.code }"
            @click="switchType(t.code)"
          >
            <van-icon :name="iconOf(t.code)" />
            <span>{{ t.text }}</span>
          </div>
        </div>
      </van-cell-group>

      <van-cell-group inset title="基本信息">
        <van-field
          v-model="form.title"
          label="标题"
          placeholder="例如：赛博都市·雨夜追逐 30 秒样片"
          :maxlength="limits.titleMaxChars"
          show-word-limit
          required
        />
        <van-field v-model="form.theme" label="题材" placeholder="例如：赛博朋克 / 仙侠（可留空）" :maxlength="32" />
        <van-field v-model="form.style" label="画风" placeholder="例如：厚涂 / 水墨（可留空）" :maxlength="32" />
        <van-field
          v-model="form.description"
          label="作品说明"
          type="textarea"
          rows="2"
          autosize
          placeholder="一句话说清这个作品亮点（可留空）"
          :maxlength="limits.descriptionMaxChars"
          show-word-limit
        />
      </van-cell-group>

      <van-cell-group v-if="form.style === '' && styleOptions.length" inset title="常用画风">
        <div class="chips">
          <span v-for="s in styleOptions" :key="s" class="chip" @click="form.style = s">{{ s }}</span>
        </div>
      </van-cell-group>

      <!-- 视频：单个，≤60s / ≤200MB，服务端解析时长 -->
      <van-cell-group v-if="form.workType === 'VIDEO'" inset title="视频">
        <div class="uploader-box">
          <div v-if="video.url" class="video-item">
            <video
              :src="video.url"
              :poster="video.coverUrl || undefined"
              controls
              playsinline
              class="video-player"
            />
            <div class="video-meta">
              <span>{{ video.duration }} 秒</span>
              <span>{{ sizeText(video.sizeBytes) }}</span>
              <span class="link ml-auto" @click="pickCover">{{ coverUploading ? '上传中…' : (video.coverUrl ? '换封面' : '选封面') }}</span>
              <span class="link" @click="clearVideo">重新上传</span>
            </div>
            <div v-if="!video.coverUrl" class="cover-tip">
              未生成封面（视频开头可能是黑场/纯色板），可点「选封面」手动上传一张
            </div>
          </div>
          <div v-else class="pick" @click="pickVideo">
            <van-icon name="video-o" class="pick-icon" />
            <div class="pick-text">选择视频</div>
            <div class="pick-tip">
              mp4 / mov，≤{{ limits.videoMaxDurationSec }} 秒、≤{{ limits.videoMaxSizeMb }}MB
            </div>
          </div>
          <div v-if="videoUploading" class="progress">
            <van-progress :percentage="videoProgress" :show-pivot="true" />
            <div class="progress-tip">上传中，请不要离开本页</div>
          </div>
        </div>
        <input ref="videoInput" type="file" accept="video/mp4,video/quicktime,.mp4,.mov" class="hidden-input" @change="onVideoPick" />
        <input ref="coverInput" type="file" accept="image/*" class="hidden-input" @change="onCoverPick" />
      </van-cell-group>

      <!-- 图片：1~9 张 -->
      <van-cell-group v-if="form.workType === 'IMAGE'" inset title="图片">
        <div class="uploader-box">
          <van-uploader
            v-model="imageFiles"
            multiple
            :max-count="limits.imageMaxCount"
            accept="image/*"
            :after-read="onImageRead"
            :before-delete="onImageDelete"
          />
          <div class="pick-tip">
            最多 {{ limits.imageMaxCount }} 张，jpg / png / webp，单张 ≤{{ limits.imageMaxSizeMb }}MB；第一张作为封面
          </div>
        </div>
      </van-cell-group>

      <!-- 剧本：直接写文案 -->
      <van-cell-group v-if="form.workType === 'SCRIPT'" inset title="剧本文案">
        <van-field
          v-model="form.content"
          type="textarea"
          rows="8"
          autosize
          placeholder="粘贴或直接写剧本文案：场次 / 角色 / 台词 / 画面描述"
          :maxlength="limits.scriptMaxChars"
          show-word-limit
        />
      </van-cell-group>

      <div class="tips">
        <p>提交后进入平台审核，审核通过后才会出现在企业可见的作品集中。</p>
        <p v-if="form.workType === 'VIDEO'">视频时长由服务端解析校验，超过 {{ limits.videoMaxDurationSec }} 秒会被拒绝。</p>
      </div>

      <div class="footer">
        <van-button block round type="primary" :loading="submitting" @click="submit">
          {{ workId ? '保存并重新提交审核' : '提交审核' }}
        </van-button>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { showToast } from 'vant'
import {
  createWork,
  getWorkDetail,
  getWorkOptions,
  updateWork,
  uploadWorkFile
} from '@/features/work/api'
import { captureVideoCover } from '@/features/work/cover-capture'

const props = defineProps({
  workId: { type: [Number, String], default: null }
})
const emit = defineEmits(['back', 'saved'])

const loading = ref(false)
const submitting = ref(false)
const options = ref({})
const styleOptions = ref([])
const workTypes = ref([
  { code: 'IMAGE', text: '图片' },
  { code: 'VIDEO', text: '视频' },
  { code: 'SCRIPT', text: '剧本' }
])

const form = reactive({
  workType: 'IMAGE',
  title: '',
  theme: '',
  style: '',
  shotLevel: '',
  description: '',
  content: ''
})

const imageFiles = ref([])
const video = reactive({ url: '', duration: null, sizeBytes: 0, coverUrl: '' })
const videoInput = ref(null)
const videoUploading = ref(false)
const videoProgress = ref(0)
const coverInput = ref(null)
const coverUploading = ref(false)

const limits = computed(() => ({
  videoMaxDurationSec: options.value.videoMaxDurationSec || 60,
  videoMaxSizeMb: options.value.videoMaxSizeMb || 200,
  imageMaxSizeMb: options.value.imageMaxSizeMb || 10,
  imageMaxCount: options.value.imageMaxCount || 9,
  scriptMaxChars: options.value.scriptMaxChars || 20000,
  titleMaxChars: options.value.titleMaxChars || 60,
  descriptionMaxChars: options.value.descriptionMaxChars || 500
}))

function iconOf(code) {
  if (code === 'VIDEO') return 'video-o'
  if (code === 'SCRIPT') return 'notes-o'
  return 'photo-o'
}

function sizeText(bytes) {
  if (!bytes) return ''
  const mb = bytes / 1024 / 1024
  return mb >= 1 ? `${mb.toFixed(1)}MB` : `${Math.round(bytes / 1024)}KB`
}

/** 切换类型：已上传的素材与类型绑定，换类型时清空，避免出现「图片作品带视频」的脏数据 */
function switchType(code) {
  if (form.workType === code) return
  if (imageFiles.value.length || video.url || form.content) {
    showToast('切换类型会清空已上传素材')
  }
  form.workType = code
  imageFiles.value = []
  clearVideo()
  if (code !== 'SCRIPT') form.content = ''
}

/* ---------------- 图片 ---------------- */
async function onImageRead(item) {
  const items = Array.isArray(item) ? item : [item]
  for (const it of items) {
    it.status = 'uploading'
    it.message = '上传中'
    try {
      const res = await uploadWorkFile(it.file, 'image')
      it.url = res.url
      it.status = 'done'
      it.message = ''
    } catch (e) {
      it.status = 'failed'
      it.message = '上传失败'
    }
  }
}

function onImageDelete(file, detail) {
  // 上传中的不允许删，避免请求回来又把已删项写回
  if (file.status === 'uploading') {
    showToast('上传中，请稍候')
    return false
  }
  return true
}

/* ---------------- 视频 ---------------- */
function pickVideo() {
  if (videoUploading.value) return
  videoInput.value?.click()
}

async function onVideoPick(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  if (file.size > limits.value.videoMaxSizeMb * 1024 * 1024) {
    showToast(`视频超过 ${limits.value.videoMaxSizeMb}MB 上限`)
    return
  }
  videoUploading.value = true
  videoProgress.value = 0
  try {
    const res = await uploadWorkFile(file, 'video', (p) => {
      videoProgress.value = p
    })
    video.url = res.url
    video.duration = res.duration
    video.sizeBytes = res.sizeBytes
    // U8：服务端上传后已自动截帧；没截出非空帧时浏览器端兜底截帧再传一张图当封面
    video.coverUrl = res.coverUrl || ''
    if (!video.coverUrl) {
      const blob = await captureVideoCover(file)
      video.coverUrl = blob ? await uploadCoverBlob(blob) : ''
    }
    if (video.coverUrl) {
      showToast(`上传成功，时长 ${res.duration} 秒`)
    } else {
      showToast('视频无法生成封面，请重新上传或手动上传封面')
    }
  } catch (err) {
    // 拦截器已提示（含「超过 60 秒」「无法读取时长」等服务端文案）
  } finally {
    videoUploading.value = false
  }
}

/** 兜底截帧结果（Blob）→ 走现有图片上传接口，拿站内地址当封面 */
async function uploadCoverBlob(blob) {
  try {
    const file = new File([blob], 'cover.jpg', { type: 'image/jpeg' })
    const res = await uploadWorkFile(file, 'image')
    return res.url || ''
  } catch (e) {
    return ''
  }
}

/** 手动选一张本地图片当封面（兜底截帧也失败时的最后手段） */
function pickCover() {
  if (coverUploading.value) return
  coverInput.value?.click()
}

async function onCoverPick(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  coverUploading.value = true
  try {
    const res = await uploadWorkFile(file, 'image')
    video.coverUrl = res.url || ''
    if (video.coverUrl) showToast('封面已更新')
  } catch (err) {
    // 拦截器已提示
  } finally {
    coverUploading.value = false
  }
}

function clearVideo() {
  video.url = ''
  video.duration = null
  video.sizeBytes = 0
  video.coverUrl = ''
}

/* ---------------- 提交 ---------------- */
function buildAssets() {
  if (form.workType === 'IMAGE') {
    return imageFiles.value
      .filter((f) => f.status === 'done' && f.url)
      .map((f) => ({ assetType: 'IMAGE', url: f.url }))
  }
  if (form.workType === 'VIDEO') {
    return video.url
      ? [{
          assetType: 'VIDEO',
          url: video.url,
          coverUrl: video.coverUrl || undefined,
          duration: video.duration,
          sizeBytes: video.sizeBytes
        }]
      : []
  }
  return []
}

async function submit() {
  if (submitting.value) return
  const title = (form.title || '').trim()
  if (title.length < 2) return showToast('请填写标题（至少 2 个字）')
  if (imageFiles.value.some((f) => f.status === 'uploading') || videoUploading.value) {
    return showToast('素材还在上传，请稍候')
  }
  if (form.workType === 'IMAGE' && imageFiles.value.filter((f) => f.status === 'done').length === 0) {
    return showToast('请至少上传 1 张图片')
  }
  if (form.workType === 'VIDEO' && !video.url) return showToast('请上传视频')
  if (form.workType === 'SCRIPT' && !(form.content || '').trim()) return showToast('请填写剧本文案')

  submitting.value = true
  try {
    const payload = {
      id: props.workId || null,
      title,
      workType: form.workType,
      theme: form.theme,
      style: form.style,
      shotLevel: form.shotLevel,
      description: form.description,
      content: form.workType === 'SCRIPT' ? form.content : '',
      assets: buildAssets()
    }
    if (props.workId) {
      await updateWork(payload)
    } else {
      await createWork(payload)
    }
    emit('saved')
  } catch (e) {
    // 拦截器已提示
  } finally {
    submitting.value = false
  }
}

/* ---------------- 初始化 ---------------- */
async function init() {
  loading.value = true
  try {
    const opt = await getWorkOptions()
    options.value = opt || {}
    if (opt?.workTypes?.length) workTypes.value = opt.workTypes
    styleOptions.value = opt?.styleOptions || []

    if (props.workId) {
      const d = await getWorkDetail(props.workId)
      form.workType = d.workType || 'IMAGE'
      form.title = d.title || ''
      form.theme = d.theme || ''
      form.style = d.style || ''
      form.shotLevel = d.shotLevel || ''
      form.description = d.description || ''
      form.content = d.content || ''
      const assets = d.assets || []
      if (form.workType === 'IMAGE') {
        imageFiles.value = assets.map((a) => ({ url: a.url, status: 'done', isImage: true }))
      } else if (form.workType === 'VIDEO' && assets.length) {
        video.url = assets[0].url
        video.duration = assets[0].duration
        video.sizeBytes = assets[0].sizeBytes
        video.coverUrl = assets[0].coverUrl || ''
      }
    }
  } catch (e) {
    // 拦截器已提示
  } finally {
    loading.value = false
  }
}

onMounted(init)
</script>

<style scoped lang="scss">
.save {
  font-size: 14px;
  color: #5b4be8;

  &.disabled {
    color: #c8c9cc;
  }
}

.type-row {
  display: flex;
  gap: 8px;
  padding: 12px 14px;

  .type-item {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 10px 0;
    border: 1px solid #ebedf0;
    border-radius: 8px;
    font-size: 12px;
    color: #646566;
    transition: all 0.15s;

    .van-icon {
      font-size: 18px;
    }

    &.active {
      border-color: #5b4be8;
      color: #5b4be8;
      background: #f7f5ff;
    }
  }
}

.chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  padding: 10px 14px;

  .chip {
    font-size: 11.5px;
    color: #5b4be8;
    background: #f0edff;
    border-radius: 20px;
    padding: 4px 10px;
  }
}

.uploader-box {
  padding: 12px 14px;
}

.hidden-input {
  display: none;
}

.pick {
  border: 1px dashed #dcdee0;
  border-radius: 8px;
  padding: 22px 10px;
  text-align: center;
  color: #969799;

  .pick-icon {
    font-size: 26px;
    color: #c8c9cc;
  }

  .pick-text {
    font-size: 13px;
    color: #323233;
    margin-top: 6px;
  }
}

.pick-tip {
  font-size: 11px;
  color: #969799;
  line-height: 1.6;
  margin-top: 8px;
}

.video-item {
  .video-player {
    width: 100%;
    border-radius: 8px;
    background: #000;
    max-height: 220px;
  }

  .video-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    font-size: 11.5px;
    color: #969799;
    margin-top: 8px;

    .link {
      color: #5b4be8;
    }

    .ml-auto {
      margin-left: auto;
    }
  }

  .cover-tip {
    margin-top: 6px;
    padding: 6px 8px;
    border-radius: 6px;
    background: #fff8e6;
    color: #b8860b;
    font-size: 11px;
    line-height: 1.6;
  }
}

.progress {
  margin-top: 10px;

  .progress-tip {
    font-size: 11px;
    color: #969799;
    margin-top: 4px;
  }
}

.tips {
  padding: 4px 24px 0;
  font-size: 11.5px;
  color: #969799;
  line-height: 1.8;

  p {
    margin: 2px 0;
  }
}

.footer {
  padding: 18px 16px calc(18px + env(safe-area-inset-bottom, 0px));
}
</style>

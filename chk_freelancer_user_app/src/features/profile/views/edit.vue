<template>
  <div class="profile-edit-page">
    <van-nav-bar title="编辑资料" left-text="返回" left-arrow @click-left="$emit('back')" />

    <div v-if="loading" class="empty-wrap">
      <van-skeleton title :row="6" />
    </div>

    <div v-else-if="error" class="empty-wrap">
      <van-empty image="error" description="资料加载失败">
        <van-button type="primary" size="small" round @click="loadProfile">重新加载</van-button>
      </van-empty>
    </div>

    <template v-else>
      <!-- 只读：金牌等级 / 评分 / 认证状态 -->
      <div class="readonly-card">
        <div class="sec-title">平台认证（只读）</div>
        <div class="readonly-row">
          <div class="item">
            <div class="v">{{ profile.levelText }}</div>
            <div class="k">金牌等级</div>
          </div>
          <div class="item">
            <div class="v">{{ profile.creditScore ?? '—' }}</div>
            <div class="k">信誉分</div>
          </div>
          <div class="item">
            <div class="v">{{ realNameText }}</div>
            <div class="k">实名认证</div>
          </div>
        </div>
        <div class="readonly-tip">等级与评分由好评持续累积提升，影响佣金与派单权重</div>
      </div>

      <van-form class="edit-form" @submit="onSave">
        <div class="form-card avatar-card" @click="pickAvatar">
          <div class="field-label">头像</div>
          <img v-if="avatarUrl" class="avatar-preview" :src="avatarUrl" />
          <div v-else class="avatar-placeholder">点击上传</div>
          <div class="field-tip">支持 jpg / png / webp，不超过 2MB</div>
          <input
            ref="fileInput"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            @change="onPickFile"
          />
        </div>

        <div class="form-card">
          <van-field
            v-model="form.nickname"
            label="昵称"
            placeholder="2-20 字"
            maxlength="20"
            :rules="[
              { required: true, message: '请输入昵称' },
              { validator: (v) => v.trim().length >= 2 && v.trim().length <= 20, message: '昵称需为 2-20 字' }
            ]"
          />
        </div>

        <div class="form-card">
          <div class="field-label">擅长题材<span class="field-sub">（最多选 5 个）</span></div>
          <van-checkbox-group v-model="form.styleTags" direction="horizontal" class="tag-group">
            <van-checkbox
              v-for="t in profile.styleTagOptions"
              :key="t"
              :name="t"
              checked-color="#5b4be8"
              shape="square"
            >{{ t }}</van-checkbox>
          </van-checkbox-group>
        </div>

        <div class="form-card">
          <van-field
            v-model="form.intro"
            label="简介"
            type="textarea"
            rows="3"
            autosize
            maxlength="200"
            show-word-limit
            placeholder="介绍你的画风经验、产能与交付习惯（200 字内）"
          />
        </div>

        <div style="padding: 4px 16px 24px">
          <van-button type="primary" block round native-type="submit" :loading="saving">保存</van-button>
        </div>
      </van-form>
    </template>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { showSuccessToast, showToast } from 'vant'
import { getProfileInfo, updateProfile, uploadAvatar } from '../api'

const emit = defineEmits(['back', 'saved'])

const loading = ref(true)
const error = ref(false)
const saving = ref(false)
const profile = ref({})
const form = reactive({ nickname: '', styleTags: [], intro: '' })
const avatarUrl = ref('')
const fileInput = ref(null)

const realNameText = computed(() => {
  const map = { PASSED: '已认证', PENDING: '审核中', NONE: '未认证' }
  return map[profile.value.realNameStatus] || '未认证'
})

async function loadProfile() {
  loading.value = true
  error.value = false
  try {
    const data = await getProfileInfo()
    profile.value = data || {}
    form.nickname = data.nickname || ''
    form.styleTags = Array.isArray(data.styleTags) ? [...data.styleTags] : []
    form.intro = data.intro || ''
    avatarUrl.value = data.avatar || ''
  } catch (e) {
    error.value = true
  } finally {
    loading.value = false
  }
}

function pickAvatar() {
  fileInput.value && fileInput.value.click()
}

/** 头像选择后立即上传，成功即时回显并通知我的页刷新（DEMA5：只校验图片类型/大小，不再要求先填昵称） */
function onPickFile(e) {
  const file = e.target.files && e.target.files[0]
  e.target.value = ''
  if (!file) return
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    showToast('仅支持 jpg / png / webp 图片')
    return
  }
  if (file.size > 2 * 1024 * 1024) {
    showToast('头像不能超过 2MB')
    return
  }
  doUpload(file)
}

async function doUpload(file) {
  try {
    const data = await uploadAvatar(file)
    avatarUrl.value = data.avatarUrl
    showSuccessToast('头像已更新')
    emit('saved')
  } catch (e) {
    // 失败提示由 request 拦截器统一 toast
  }
}

async function onSave() {
  if (form.styleTags.length > 5) {
    showToast('擅长题材最多选 5 个')
    return
  }
  saving.value = true
  try {
    await updateProfile({
      nickname: form.nickname.trim(),
      styleTags: [...form.styleTags],
      intro: form.intro || ''
    })
    showSuccessToast('资料已保存')
    emit('saved')
    emit('back')
  } catch (e) {
    // 失败提示由 request 拦截器统一 toast
  } finally {
    saving.value = false
  }
}

loadProfile()
</script>

<style scoped lang="scss">
.profile-edit-page {
  min-height: 100vh;
  background: #f7f8fa;
  padding-bottom: 24px;
}

.empty-wrap {
  padding-top: 80px;
  text-align: center;
}

.readonly-card,
.form-card {
  margin: 12px 16px 0;
  background: #fff;
  border-radius: 10px;
  padding: 14px;
}

.sec-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 10px;
}

.readonly-row {
  display: flex;
  gap: 8px;

  .item {
    flex: 1;
    background: #f7f8fa;
    border-radius: 7px;
    padding: 8px 0;
    text-align: center;

    .v {
      font-size: 15px;
      font-weight: 600;
      color: #5b4be8;
    }

    .k {
      font-size: 10.5px;
      color: #969799;
      margin-top: 2px;
    }
  }
}

.readonly-tip {
  font-size: 10.5px;
  color: #969799;
  margin-top: 8px;
}

.field-label {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 10px;
}

.field-sub {
  font-size: 10.5px;
  font-weight: 400;
  color: #969799;
}

.field-tip {
  font-size: 10.5px;
  color: #969799;
  margin-top: 6px;
}

.avatar-placeholder {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  border: 1px dashed #c8c9cc;
  color: #969799;
  display: grid;
  place-items: center;
  font-size: 12px;
}

.avatar-preview {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}

.tag-group {
  row-gap: 8px;

  :deep(.van-checkbox) {
    margin-right: 8px;
  }
}
</style>

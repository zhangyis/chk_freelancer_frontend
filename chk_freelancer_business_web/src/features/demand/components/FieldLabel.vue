<template>
  <span class="field-label">
    {{ text }}
    <el-tooltip v-if="tip" :content="tip" placement="top" effect="dark" :show-after="120">
      <el-icon class="tip-icon"><QuestionFilled /></el-icon>
    </el-tooltip>
  </span>
</template>

<script setup>
import { QuestionFilled } from '@element-plus/icons-vue'

defineProps({
  text: { type: String, required: true },
  /** 一句话字段说明，鼠标悬停显示 */
  tip: { type: String, default: '' }
})
</script>

<style scoped lang="scss">
.field-label {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.tip-icon {
  font-size: 13px;
  color: #b4b9c9;
  cursor: help;

  &:hover {
    color: #4b7bec;
  }
}
</style>

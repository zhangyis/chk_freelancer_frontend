<template>
  <div class="err">
    <el-result icon="warning" title="无权访问" sub-title="当前角色没有该页面的权限，请联系企业主账号调整角色">
      <template #extra>
        <el-button type="primary" @click="$router.push('/dashboard')">返回工作台</el-button>
      </template>
    </el-result>
  </div>
</template>

<script setup>
</script>

<style scoped>
.err {
  height: 100vh;
  display: grid;
  place-items: center;
  background: #f5f6fa;
}
</style>

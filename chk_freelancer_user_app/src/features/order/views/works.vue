<template>
  <div>
    <div class="page-head">
      <div class="title">我的作品</div>
      <div class="sub">作品集是企业筛选你的第一依据，直接影响接单成功率</div>
    </div>

    <van-tabs v-model:active="tab" sticky>
      <van-tab title="图片" />
      <van-tab title="视频" />
      <van-tab title="剧本" />
      <van-tab title="整包" />
    </van-tabs>

    <div class="empty-wrap">
      <van-empty description="作品接口待实现">
        <div class="hint">
          <p>作品的几个约束：</p>
          <ul>
            <li>视频单条不超过 10 秒，长片用「镜头组」拼成一场戏</li>
            <li>整包 = 作品集打包直购，需求方可直接下单</li>
            <li>上传后需审核通过才会展示给企业</li>
          </ul>
          <p class="api">GET /api/user/work/page</p>
        </div>
      </van-empty>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
const tab = ref(0)
</script>

<style scoped lang="scss">
.hint {
  text-align: left;
  font-size: 12px;
  color: #969799;
  line-height: 1.9;

  ul {
    padding-left: 18px;
    margin: 6px 0;
  }

  .api {
    font-family: Consolas, monospace;
    color: #5b4be8;
    background: #f0edff;
    border-radius: 4px;
    padding: 3px 8px;
    display: inline-block;
    font-size: 11px;
  }
}
</style>

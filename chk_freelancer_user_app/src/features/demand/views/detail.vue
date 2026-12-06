<template>
  <div class="detail-page">
    <van-nav-bar title="需求详情" left-text="返回" left-arrow @click-left="$emit('back')" />

    <div v-if="loading" class="empty-wrap">
      <van-skeleton title :row="6" />
    </div>

    <div v-else-if="error" class="empty-wrap">
      <van-empty image="error" description="详情加载失败">
        <van-button type="primary" size="small" round @click="load">重新加载</van-button>
      </van-empty>
    </div>

    <div v-else-if="!d" class="empty-wrap">
      <van-empty description="需求不存在或已下架" />
    </div>

    <div v-else class="detail-body">
      <div class="card">
        <div class="d-head">
          <div class="d-title">{{ d.title }}</div>
          <div class="d-no">{{ d.demandNo }}</div>
        </div>
        <div class="d-tags tag-row">
          <span class="tag">{{ deliverTypeText(d) }}</span>
          <span v-if="d.theme" class="tag">{{ d.theme }}</span>
          <span v-if="d.style" class="tag">{{ d.style }}</span>
          <span class="tag status">{{ demandStatusText(d.status) }}</span>
        </div>
        <!-- 交付类型说明（O6）：Boss 反馈只看「画面 / 合成」分不清这单到底要交什么 -->
        <div v-if="d.deliverTypeNote" class="d-type-note">
          <van-icon name="info-o" />
          <span>{{ d.deliverTypeNote }}</span>
        </div>
      </div>

      <div class="card">
        <div class="sec-title">镜头配比与预算</div>
        <div class="metric-grid">
          <div class="metric">
            <div class="mv">{{ d.shotTotal }}</div>
            <div class="mk">镜头总数</div>
          </div>
          <div class="metric">
            <div class="mv">{{ money(d.budgetMin) }} – {{ money(d.budgetMax) }}</div>
            <div class="mk">预算区间</div>
          </div>
          <div class="metric">
            <div class="mv">{{ d.deliveryDays }}</div>
            <div class="mk">交期（天）</div>
          </div>
          <div class="metric">
            <div class="mv">{{ granularityText(d) }}</div>
            <div class="mk">验收粒度</div>
          </div>
        </div>
        <div class="shot-mix">
          <span>A 级 {{ d.shotA }}</span>
          <span>B 级 {{ d.shotB }}</span>
          <span>C 级 {{ d.shotC }}</span>
        </div>
      </div>

      <div v-if="d.background" class="card">
        <div class="sec-title">需求背景</div>
        <div class="d-text">{{ d.background }}</div>
      </div>

      <div class="card">
        <div class="sec-title">制作要求</div>
        <van-cell-group inset>
          <van-cell v-if="d.referenceDrama" title="参考剧目" :value="d.referenceDrama" />
          <van-cell v-if="d.targetPlatform" title="投放平台" :value="d.targetPlatform" />
          <van-cell v-if="d.aspectRatio" title="画面比例" :value="d.aspectRatio" />
          <van-cell v-if="d.resolution" title="分辨率" :value="d.resolution" />
          <van-cell v-if="d.episodeCount" title="集数" :value="d.episodeCount" />
          <van-cell v-if="d.episodeDuration" title="单集时长" :value="d.episodeDuration" />
          <van-cell title="署名要求" :value="d.signatureRequired ? '需要署名' : '无'" />
          <van-cell title="保密要求" :value="d.confidential ? '需保密' : '无'" />
          <van-cell title="IP 授权" :value="d.ipAuthorized ? '已授权' : '无'" />
          <van-cell v-if="d.filingStatus" title="备案状态" :value="d.filingStatus" />
        </van-cell-group>
        <div v-if="d.forbiddenElements" class="d-text forbid">禁忌元素：{{ d.forbiddenElements }}</div>
      </div>

      <div v-if="shotPlans.length" class="card">
        <div class="sec-title">镜头参考价</div>
        <div v-for="(p, i) in shotPlans" :key="i" class="plan-row">
          <span class="plv">{{ p.shotLevel }} 级 · {{ p.quantity }} 镜</span>
          <span class="plp">{{ money(p.refPrice) }}/镜</span>
          <span class="pla">{{ money(p.amount) }}</span>
        </div>
      </div>

      <div v-if="baselines.length" class="card">
        <div class="sec-title">一致性基准（对齐画风）</div>
        <div v-for="(b, i) in baselines" :key="i" class="base-row">
          <van-icon name="description" />
          <div class="base-info">
            <div class="bn">{{ b.name || b.fileType }}</div>
            <div v-if="b.remark" class="br">{{ b.remark }}</div>
          </div>
          <a v-if="b.fileUrl" :href="b.fileUrl" target="_blank" class="bl">查看</a>
        </div>
      </div>
    </div>

    <div v-if="d && d.status === 'RECRUITING'" class="apply-bar">
      <van-button type="primary" block round @click="$emit('go-apply', d.id)">立即报价</van-button>
    </div>
    <div v-else-if="d" class="apply-bar">
      <van-button type="primary" block round disabled>当前状态不可报价</van-button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { getDemandDetail } from '@/features/demand/api'
import {
  money, demandStatusText, deliverTypeText, granularityText
} from '@/shared/format'

const props = defineProps({ demandId: { type: [Number, String], required: true } })
defineEmits(['back', 'go-apply'])

const loading = ref(false)
const error = ref(false)
const d = ref(null)

const shotPlans = computed(() => d.value?.shotPlans || [])
const baselines = computed(() => d.value?.baselines || [])

async function load() {
  loading.value = true
  error.value = false
  try {
    d.value = await getDemandDetail(props.demandId)
  } catch (err) {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.detail-page {
  min-height: 100vh;
  padding-bottom: calc(76px + env(safe-area-inset-bottom, 0px));
  background: #f7f8fa;
}

.detail-body {
  padding: 12px 0 4px;
}

.d-head {
  .d-title {
    font-size: 16px;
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

.d-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 10px;

  .tag {
    font-size: 11px;
    color: #646566;
    background: #f7f8fa;
    border-radius: 3px;
    padding: 2px 7px;

    &.status {
      color: #5b4be8;
      background: #f0edff;
    }
  }
}

.d-type-note {
  display: flex;
  gap: 4px;
  align-items: flex-start;
  margin-top: 8px;
  padding: 6px 8px;
  border-radius: 4px;
  background: #faf9ff;
  font-size: 11.5px;
  color: #646566;
  line-height: 1.5;

  .van-icon {
    margin-top: 1px;
    color: #5b4be8;
  }
}

.sec-title {
  font-size: 13.5px;
  font-weight: 600;
  margin-bottom: 12px;
  padding-left: 8px;
  border-left: 3px solid #5b4be8;
}

.metric-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;

  .metric {
    background: #faf9ff;
    border-radius: 8px;
    padding: 10px 12px;

    .mv {
      font-size: 14px;
      font-weight: 600;
      color: #323233;
    }

    .mk {
      font-size: 11px;
      color: #969799;
      margin-top: 3px;
    }
  }
}

.shot-mix {
  display: flex;
  gap: 14px;
  margin-top: 12px;
  font-size: 12px;
  color: #646566;
}

.d-text {
  font-size: 13px;
  color: #646566;
  line-height: 1.8;
  white-space: pre-wrap;

  &.forbid {
    margin-top: 10px;
    color: #ee0a24;
  }
}

.plan-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  font-size: 12.5px;
  border-bottom: 1px solid #f2f3f5;

  &:last-child {
    border-bottom: none;
  }

  .plv {
    flex: 1;
    color: #323233;
  }

  .plp {
    color: #969799;
    margin-right: 12px;
  }

  .pla {
    color: #ee0a24;
    font-weight: 600;
  }
}

.base-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid #f2f3f5;

  &:last-child {
    border-bottom: none;
  }

  .base-info {
    flex: 1;

    .bn {
      font-size: 13px;
      color: #323233;
    }

    .br {
      font-size: 11px;
      color: #969799;
      margin-top: 2px;
    }
  }

  .bl {
    font-size: 12px;
    color: #5b4be8;
    text-decoration: none;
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

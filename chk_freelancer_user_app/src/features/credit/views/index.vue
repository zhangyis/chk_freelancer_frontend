<template>
  <div class="credit">
    <van-nav-bar title="信誉分" left-arrow fixed placeholder @click-left="back" />

    <!-- 概览：分数 / 等级 / 进度 -->
    <div class="hero">
      <div class="hero-top">
        <div>
          <div class="score">{{ o.creditScore ?? '—' }}</div>
          <div class="score-label">当前信誉分（{{ o.creditMin ?? 0 }} - {{ o.creditMax ?? 150 }}）</div>
        </div>
        <div class="lv">{{ o.levelText || '青铜' }}</div>
      </div>
      <van-progress :percentage="o.progress || 0" :show-pivot="false" stroke-width="6" color="#ffffff" track-color="rgba(255,255,255,.28)" />
      <div class="next">
        <span v-if="o.nextLevelText">
          距 {{ o.nextLevelText }} 还差 <b>{{ o.nextLevelNeed ?? 0 }}</b> 分
        </span>
        <span v-else>已是最高等级</span>
      </div>
    </div>

    <!-- 接单资格：低于门槛直接展示原因 -->
    <div class="card apply" :class="{ blocked: o.canApply === false }">
      <van-icon :name="o.canApply === false ? 'warning-o' : 'passed'" class="apply-icon" />
      <div class="apply-body">
        <div class="apply-title">
          接单资格：{{ o.canApply === false ? '暂不可报价接单' : '可正常报价接单' }}
        </div>
        <div class="apply-desc">
          {{ o.applyBlockReason || `信誉分门槛 ${o.applyMin ?? 80} 分，你已达到，可正常投递报价` }}
        </div>
      </div>
    </div>

    <!-- 本月加 / 扣分 -->
    <div class="card month">
      <div class="m-item">
        <div class="m-v plus">{{ fmtSign(o.monthPlus) }}</div>
        <div class="m-k">本月加分</div>
      </div>
      <div class="m-item">
        <div class="m-v minus">{{ fmtSign(o.monthMinus) }}</div>
        <div class="m-k">本月扣分</div>
      </div>
      <div class="m-item">
        <div class="m-v">{{ (o.rules || []).length }}</div>
        <div class="m-k">规则条数</div>
      </div>
    </div>

    <!-- OPT5：治理入口（举报进度 / 申诉倒计时） -->
    <div class="card links">
      <button type="button" class="link" @click="router.push('/reports')">
        <van-icon name="warning-o" />
        我的举报
      </button>
      <span class="divider" />
      <button type="button" class="link" @click="router.push('/appeals')">
        <van-icon name="shield-o" />
        争议与申诉
      </button>
    </div>

    <!-- 规则 -->
    <van-cell-group inset title="加扣分规则">
      <van-cell v-for="(r, i) in o.rules || []" :key="i" :title="r.title" :label="r.desc" :value="r.scoreText" />
    </van-cell-group>

    <!-- 流水 -->
    <van-cell-group inset title="信誉分流水">
      <van-tabs v-model:active="sourceTab" sticky @change="reload">
        <van-tab v-for="t in SOURCE_TABS" :key="t.value" :title="t.label" :name="t.value" />
      </van-tabs>

      <div v-if="loading && list.length === 0" class="empty-wrap">
        <van-skeleton title :row="2" v-for="n in 3" :key="n" />
      </div>

      <div v-else-if="error" class="empty-wrap">
        <van-empty image="error" description="加载失败，请重试">
          <van-button type="primary" size="small" round @click="reload">重新加载</van-button>
        </van-empty>
      </div>

      <div v-else-if="list.length === 0" class="empty-wrap">
        <van-empty image="search" description="还没有信誉分变动记录" />
      </div>

      <van-list v-else v-model:loading="loading" :finished="finished" finished-text="没有更多了" @load="load">
        <div v-for="row in list" :key="row.id" class="log">
          <div class="log-main">
            <div class="log-title">{{ row.sourceText }}</div>
            <div class="log-remark">{{ row.remark || '—' }}</div>
            <div v-if="row.refTitle" class="log-ref" @click="openRef(row)">
              <van-icon name="link-o" />
              <span>{{ row.refTypeText }}：{{ row.refTitle }}</span>
            </div>
            <div class="log-time">{{ row.createdTime || '' }}</div>
          </div>
          <div class="log-side">
            <div class="log-delta" :class="row.changeScore >= 0 ? 'plus' : 'minus'">{{ fmtSign(row.changeScore) }}</div>
            <div class="log-after">余 {{ row.afterScore ?? '—' }}</div>
          </div>
        </div>
      </van-list>
    </van-cell-group>

    <div class="foot-tip">信誉分影响作品曝光、等级展示与接单资格，履约与优质作品会持续加分。</div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getCreditOverview, getCreditPage } from '@/features/credit/api'

const router = useRouter()

/** 流水来源筛选：空串=全部；其余与服务端 source 一致 */
const SOURCE_TABS = [
  { label: '全部', value: '' },
  { label: '加分', value: 'GOOD_WORK' },
  { label: '违规扣分', value: 'VIOLATION' },
  { label: '申诉回滚', value: 'APPEAL_REVOKE' },
  { label: '信誉恢复', value: 'RECOVER' },
  { label: '订单履约', value: 'ARCHIVE' }
]

const o = ref({})
const sourceTab = ref('')
const list = ref([])
const pageNum = ref(1)
const loading = ref(false)
const finished = ref(false)
const error = ref(false)

function back() {
  if (window.history.length > 1) router.back()
  else router.replace('/profile')
}

/** 关联对象跳转（OPT5）：作品 → 我的作品、订单 → 订单详情、举报工单 → 举报详情 */
function openRef(row) {
  if (!row.refPath) return
  router.push(row.refPath)
}

function fmtSign(v) {
  const n = Number(v || 0)
  return n > 0 ? `+${n}` : `${n}`
}

async function loadOverview() {
  try {
    o.value = (await getCreditOverview()) || {}
  } catch (e) {
    // 概览失败不阻断流水，页面保留占位
  }
}

async function load() {
  loading.value = true
  try {
    const res = await getCreditPage({ pageNum: pageNum.value, pageSize: 10, source: sourceTab.value })
    const rows = res?.list || []
    list.value = pageNum.value === 1 ? rows : list.value.concat(rows)
    finished.value = list.value.length >= Number(res?.total || 0) || rows.length === 0
    pageNum.value += 1
    error.value = false
  } catch (e) {
    error.value = true
    finished.value = true
  } finally {
    loading.value = false
  }
}

function reload() {
  pageNum.value = 1
  list.value = []
  finished.value = false
  error.value = false
  load()
}

onMounted(() => {
  loadOverview()
  reload()
})
</script>

<style scoped lang="scss">
.credit {
  padding-bottom: 24px;
  background: #f7f8fa;
  min-height: 100vh;
}

.hero {
  background: linear-gradient(150deg, #5b4be8, #7a6bff);
  color: #fff;
  padding: 18px 18px 16px;

  .hero-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 12px;
  }

  .score {
    font-size: 40px;
    font-weight: 700;
    line-height: 1;
  }

  .score-label {
    font-size: 11px;
    opacity: 0.82;
    margin-top: 6px;
  }

  .lv {
    background: rgba(255, 255, 255, 0.22);
    border-radius: 4px;
    padding: 3px 10px;
    font-size: 12.5px;
    font-weight: 600;
  }

  .next {
    font-size: 11.5px;
    opacity: 0.88;
    margin-top: 9px;

    b {
      font-size: 13px;
    }
  }
}

.card {
  background: #fff;
  border-radius: 10px;
  margin: 10px 12px 0;
  padding: 13px 14px;
}

.apply {
  display: flex;
  gap: 10px;
  align-items: flex-start;

  .apply-icon {
    font-size: 19px;
    color: #07c160;
    margin-top: 1px;
  }

  .apply-title {
    font-size: 13.5px;
    font-weight: 600;
  }

  .apply-desc {
    font-size: 11.5px;
    color: #969799;
    margin-top: 4px;
    line-height: 1.5;
  }

  &.blocked {
    .apply-icon {
      color: #ee0a24;
    }

    .apply-title {
      color: #ee0a24;
    }
  }
}

.month {
  display: flex;

  .m-item {
    flex: 1;
    text-align: center;

    .m-v {
      font-size: 16px;
      font-weight: 600;

      &.plus {
        color: #ee0a24;
      }

      &.minus {
        color: #07c160;
      }
    }

    .m-k {
      font-size: 10.5px;
      color: #969799;
      margin-top: 3px;
    }
  }
}

.empty-wrap {
  padding: 18px 0;
}

.links {
  display: flex;
  align-items: center;
  padding: 10px 6px;

  .link {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    background: none;
    border: none;
    font-size: 13px;
    color: #5b4be8;
    padding: 4px 0;
  }

  .divider {
    width: 1px;
    height: 14px;
    background: #ebedf0;
  }
}

.log {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 11px 16px;
  border-bottom: 1px solid #f2f3f5;

  &:last-child {
    border-bottom: none;
  }

  .log-main {
    flex: 1;
    min-width: 0;
  }

  .log-title {
    font-size: 13px;
    font-weight: 500;
  }

  .log-remark {
    font-size: 11.5px;
    color: #646566;
    margin-top: 3px;
    line-height: 1.5;
  }

  .log-ref {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-top: 4px;
    font-size: 11.5px;
    color: #5b4be8;
    max-width: 100%;

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .log-time {
    font-size: 10.5px;
    color: #c8c9cc;
    margin-top: 4px;
  }

  .log-side {
    text-align: right;
    flex-shrink: 0;

    .log-delta {
      font-size: 15px;
      font-weight: 600;

      &.plus {
        color: #ee0a24;
      }

      &.minus {
        color: #07c160;
      }
    }

    .log-after {
      font-size: 10.5px;
      color: #969799;
      margin-top: 4px;
    }
  }
}

.foot-tip {
  font-size: 10.5px;
  color: #969799;
  padding: 14px 16px 0;
  line-height: 1.6;
}
</style>

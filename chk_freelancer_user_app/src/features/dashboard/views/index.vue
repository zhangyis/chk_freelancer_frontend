<template>
  <div class="dash-page">
    <van-nav-bar title="经营看板" left-text="返回" left-arrow @click-left="$emit('back')" />

    <!-- 时间范围：近 7 / 30 / 90 天，切换即重算（服务端白名单，前端只传天数） -->
    <div class="range">
      <button
        v-for="r in RANGES"
        :key="r.value"
        type="button"
        class="range-item"
        :class="{ on: days === r.value }"
        @click="switchRange(r.value)"
      >
        {{ r.label }}
      </button>
    </div>

    <div v-if="loading && !o" class="empty-wrap">
      <van-skeleton title :row="4" v-for="n in 3" :key="n" />
    </div>

    <div v-else-if="error && !o" class="empty-wrap">
      <van-empty image="error" description="看板加载失败，请稍后重试">
        <van-button type="primary" size="small" round @click="load">重新加载</van-button>
      </van-empty>
    </div>

    <template v-else-if="o">
      <div v-if="o.empty" class="empty-tip">
        还没有经营数据，先按下面的建议跑起来；有数据后这里会自动出现指标、趋势与作品表现。
      </div>

      <!-- 曝光 / 互动 -->
      <section class="card hero">
        <div class="hero-label">
          曝光 / 浏览
          <span class="hero-badge">累计</span>
        </div>
        <div class="hero-big">{{ num(m.viewCount) }}</div>
        <div class="hero-sub">
          在架作品 {{ num(m.onlineWorkCount) }} · 全部作品 {{ num(m.workCount) }}
        </div>

        <div class="hero-grid">
          <div class="hg-item">
            <div class="v">{{ num(m.likeCount) }}</div>
            <div class="k">点赞</div>
          </div>
          <div class="hg-item">
            <div class="v">{{ num(m.collectCount) }}</div>
            <div class="k">收藏</div>
          </div>
          <div class="hg-item">
            <div class="v">{{ num(m.commentCount) }}</div>
            <div class="k">评论</div>
          </div>
          <div class="hg-item">
            <div class="v brand">{{ num(m.interactionCount) }}</div>
            <div class="k">互动合计</div>
          </div>
        </div>
        <div class="hero-tip">互动为所选区间内新增，浏览为作品累计数</div>
      </section>

      <!-- 转化与收入 -->
      <section class="card funnel">
        <div class="f-item">
          <div class="v">{{ num(m.applyCount) }}</div>
          <div class="k">报价数</div>
        </div>
        <div class="f-item">
          <div class="v">{{ num(m.orderCount) }}</div>
          <div class="k">中标数</div>
        </div>
        <div class="f-item">
          <div class="v">{{ rate(m.dealRate) }}</div>
          <div class="k">成交率</div>
        </div>
        <div class="f-item wide">
          <div class="v income">{{ money(m.settledIncome) }}</div>
          <div class="k">已结算收入（到账）</div>
        </div>
      </section>

      <!-- 信誉分 -->
      <section class="card credit">
        <div class="c-top">
          <div>
            <div class="c-score">{{ m.creditScore ?? '—' }}<em>分</em></div>
            <div class="c-level">{{ m.levelText || '青铜' }}</div>
          </div>
          <div class="c-next">
            <template v-if="m.nextLevelText">
              距 {{ m.nextLevelText }} 还差 <b>{{ m.nextLevelNeed }}</b> 分
            </template>
            <template v-else>已是最高等级</template>
          </div>
        </div>
        <van-progress
          :percentage="m.progress || 0"
          :show-pivot="false"
          stroke-width="6"
          color="#6a5cff"
          track-color="#eeecfb"
        />
        <div class="c-tip">信誉分影响曝光、等级展示与接单资格，履约与优质作品会持续加分</div>
      </section>

      <!-- 趋势 -->
      <section class="card chart">
        <div class="sec-head">
          <div class="sec-title">每日收入</div>
          <div class="sec-range">{{ o.startDate }} ~ {{ o.endDate }}</div>
        </div>
        <TrendLine :data="incomeSeries" color="#12b76a" :formatter="money" aria-label="每日收入趋势" />

        <div class="sec-head gap">
          <div class="sec-title">每日接单量</div>
          <div class="sec-range">{{ totalOrders }} 单</div>
        </div>
        <TrendLine :data="orderSeries" color="#6a5cff" :formatter="num" aria-label="每日接单量趋势" />
      </section>

      <!-- 作品表现 Top5 -->
      <section class="card works">
        <div class="sec-head">
          <div class="sec-title">作品表现 Top5</div>
          <div class="sec-range">按区间互动排序</div>
        </div>

        <div v-if="!works.length" class="mini-empty">还没有作品，去「我的作品」上传第一件吧</div>

        <ul v-else class="work-list">
          <li v-for="(w, i) in works" :key="w.workId" class="work-item">
            <span class="rank" :class="{ top: i === 0 }">{{ i + 1 }}</span>
            <img v-if="w.coverUrl" class="cover" :src="w.coverUrl" alt="" />
            <div v-else class="cover cover-empty"><van-icon name="photo-o" /></div>

            <div class="w-main">
              <div class="w-title">
                {{ w.title }}
                <span v-if="w.status !== 'PASSED'" class="w-state">{{ statusText(w.status) }}</span>
              </div>
              <div class="w-meta">
                浏览 {{ num(w.viewCount) }} · 赞 {{ num(w.likeCount) }} · 藏 {{ num(w.collectCount) }} · 评
                {{ num(w.commentCount) }}
              </div>
              <div class="w-bar">
                <i :style="{ width: barWidth(w) }" />
              </div>
            </div>
          </li>
        </ul>
      </section>

      <!-- 需求偏好分布 -->
      <section class="card prefs">
        <div class="sec-head">
          <div class="sec-title">需求偏好分布</div>
          <div class="sec-range">我报价过的题材</div>
        </div>

        <div v-if="!prefs.length" class="mini-empty">所选区间还没有报价记录，报价后即可看到题材偏好</div>

        <div v-else class="pref-list">
          <div v-for="t in prefs" :key="t.theme" class="pref-item">
            <span class="p-name">{{ t.themeText }}</span>
            <span class="p-track"><i :style="{ width: `${t.percent || 0}%` }" /></span>
            <span class="p-val">{{ num(t.count) }} · {{ t.percent || 0 }}%</span>
          </div>
        </div>
      </section>

      <!-- 空数据引导 -->
      <section v-if="hints.length" class="card hints">
        <div class="sec-title">怎么把数据跑起来</div>
        <p v-for="(h, i) in hints" :key="i" class="hint-line">
          <van-icon name="arrow" />
          <span>{{ h }}</span>
        </p>
      </section>

      <div class="caliber">
        <div class="caliber-title">口径说明</div>
        <p>{{ o.caliber }}</p>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { showToast } from 'vant'
import TrendLine from '@/features/dashboard/components/TrendLine.vue'
import { getDashboardOverview } from '@/features/dashboard/api'
import { money } from '@/shared/format'

defineEmits(['back'])

/** 区间白名单，与服务端一致；非法值服务端会回落 7 天，前端不做二次计算 */
const RANGES = [
  { label: '近 7 天', value: 7 },
  { label: '近 30 天', value: 30 },
  { label: '近 90 天', value: 90 }
]

const days = ref(7)
const o = ref(null)
const loading = ref(false)
const error = ref(false)

const m = computed(() => o.value?.metrics || {})
const works = computed(() => o.value?.topWorks || [])
const prefs = computed(() => o.value?.preferences || [])
const hints = computed(() => o.value?.emptyHints || [])

/** 图表数据：服务端已按日补 0 铺满区间，这里只做字段映射 */
const incomeSeries = computed(() => (o.value?.trend || []).map((p) => ({ date: p.date, value: p.income })))
const orderSeries = computed(() => (o.value?.trend || []).map((p) => ({ date: p.date, value: p.orderCount })))
const totalOrders = computed(() => (o.value?.trend || []).reduce((sum, p) => sum + Number(p.orderCount || 0), 0))

const STATUS_TEXT = {
  PASSED: '在架',
  PENDING: '待审',
  DRAFT: '草稿',
  REJECTED: '已驳回',
  OFF: '已下架'
}

function num(v) {
  return Number(v || 0).toLocaleString('zh-CN')
}

function rate(v) {
  return `${Number(v || 0).toFixed(1)}%`
}

function statusText(s) {
  return STATUS_TEXT[s] || s || '-'
}

/** 作品条：以 Top5 里的最大互动为基准，全为 0 时不画条（避免看起来像满格） */
const maxScore = computed(() => Math.max(0, ...works.value.map((w) => Number(w.score || 0))))

function barWidth(w) {
  const max = maxScore.value
  if (!max) return '0%'
  return `${Math.max(4, Math.round((Number(w.score || 0) * 100) / max))}%`
}

async function load() {
  loading.value = true
  error.value = false
  try {
    o.value = (await getDashboardOverview({ days: days.value })) || null
  } catch (e) {
    error.value = true
    if (o.value) showToast('刷新失败，展示的是上一次数据')
  } finally {
    loading.value = false
  }
}

function switchRange(v) {
  if (days.value === v) return
  days.value = v
  load()
}

onMounted(load)
</script>

<style scoped lang="scss">
.dash-page {
  min-height: 100vh;
  padding-bottom: 28px;
  background: var(--fl-bg);
}

.range {
  display: flex;
  gap: 8px;
  padding: 10px var(--fl-gutter) 2px;

  .range-item {
    flex: 1;
    padding: 8px 0;
    border: 1px solid var(--fl-line);
    border-radius: 999px;
    background: var(--fl-card);
    font-family: inherit;
    font-size: 12.5px;
    color: var(--fl-ink-2);
    transition: all 0.18s ease;

    &.on {
      border-color: transparent;
      background: var(--fl-soft);
      color: var(--fl-brand);
      font-weight: 600;
    }
  }
}

.empty-wrap {
  padding: 18px var(--fl-gutter);
}

.empty-tip {
  margin: 10px var(--fl-gutter) 0;
  padding: 10px 12px;
  border-radius: var(--fl-r-sm);
  background: #fff8ec;
  color: #a26a13;
  font-size: 11.5px;
  line-height: 1.6;
}

.card {
  margin: 10px var(--fl-gutter) 0;
  padding: 14px;
  background: var(--fl-card);
  border-radius: var(--fl-r);
  box-shadow: var(--fl-shadow-sm);
}

/* -------------------------------------------------- 曝光 / 互动 */
.hero {
  .hero-label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: var(--fl-ink-3);
  }

  .hero-badge {
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--fl-soft);
    color: var(--fl-brand);
    font-size: 10px;
  }

  .hero-big {
    margin-top: 4px;
    font-size: 34px;
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.8px;
    color: var(--fl-ink);
    font-variant-numeric: tabular-nums;
  }

  .hero-sub {
    margin-top: 3px;
    font-size: 11px;
    color: var(--fl-ink-3);
  }

  .hero-grid {
    display: flex;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid var(--fl-line);

    .hg-item {
      flex: 1;
      text-align: center;

      .v {
        font-size: 16px;
        font-weight: 600;
        color: var(--fl-ink);
        font-variant-numeric: tabular-nums;

        &.brand {
          color: var(--fl-brand);
        }
      }

      .k {
        margin-top: 3px;
        font-size: 10.5px;
        color: var(--fl-ink-3);
      }
    }
  }

  .hero-tip {
    margin-top: 10px;
    font-size: 10px;
    color: #b9bacb;
  }
}

/* -------------------------------------------------- 转化与收入 */
.funnel {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 0;

  .f-item {
    flex: 0 0 33.33%;
    text-align: center;

    .v {
      font-size: 17px;
      font-weight: 600;
      color: var(--fl-ink);
      font-variant-numeric: tabular-nums;

      &.income {
        font-size: 19px;
        color: var(--fl-success);
      }
    }

    .k {
      margin-top: 3px;
      font-size: 10.5px;
      color: var(--fl-ink-3);
    }

    &.wide {
      flex: 1 1 100%;
      padding-top: 10px;
      border-top: 1px solid var(--fl-line);
    }
  }
}

/* -------------------------------------------------- 信誉 */
.credit {
  .c-top {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
  }

  .c-score {
    font-size: 24px;
    font-weight: 700;
    line-height: 1;
    color: var(--fl-ink);

    em {
      font-style: normal;
      font-size: 11px;
      font-weight: 400;
      color: var(--fl-ink-3);
      margin-left: 2px;
    }
  }

  .c-level {
    margin-top: 5px;
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    background: linear-gradient(135deg, #ffe3a1, #ffc766);
    color: #7a5410;
    font-size: 10.5px;
    font-weight: 600;
  }

  .c-next {
    font-size: 11px;
    color: var(--fl-ink-3);

    b {
      color: var(--fl-brand);
      font-size: 13px;
    }
  }

  .c-tip {
    margin-top: 9px;
    font-size: 10px;
    color: #b9bacb;
    line-height: 1.6;
  }
}

/* -------------------------------------------------- 图表 */
.sec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;

  &.gap {
    margin-top: 16px;
  }
}

.sec-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--fl-ink);
}

.sec-range {
  font-size: 10.5px;
  color: var(--fl-ink-3);
  font-variant-numeric: tabular-nums;
}

/* -------------------------------------------------- 作品 Top5 */
.work-list {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}

.work-item {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 0;

  & + .work-item {
    border-top: 1px solid var(--fl-line);
  }

  .rank {
    width: 16px;
    flex-shrink: 0;
    text-align: center;
    font-size: 12px;
    font-weight: 700;
    color: var(--fl-ink-3);
    font-variant-numeric: tabular-nums;

    &.top {
      color: #ff8a3d;
    }
  }

  .cover {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    border-radius: 8px;
    object-fit: cover;
    background: var(--fl-soft-2);

    &.cover-empty {
      display: grid;
      place-items: center;
      color: #c9cad9;
      font-size: 18px;
    }
  }

  .w-main {
    flex: 1;
    min-width: 0;
  }

  .w-title {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 13px;
    color: var(--fl-ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .w-state {
    flex-shrink: 0;
    padding: 0 5px;
    border-radius: 4px;
    background: #fff2e6;
    color: #b76b17;
    font-size: 9.5px;
    line-height: 1.6;
  }

  .w-meta {
    margin-top: 3px;
    font-size: 10.5px;
    color: var(--fl-ink-3);
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .w-bar {
    margin-top: 6px;
    height: 3px;
    border-radius: 2px;
    background: var(--fl-line);
    overflow: hidden;

    i {
      display: block;
      height: 100%;
      border-radius: 2px;
      background: var(--fl-grad-cta);
      transition: width 0.3s ease;
    }
  }
}

/* -------------------------------------------------- 偏好 */
.pref-list {
  margin-top: 10px;
}

.pref-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;

  .p-name {
    width: 62px;
    flex-shrink: 0;
    font-size: 12px;
    color: var(--fl-ink-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .p-track {
    flex: 1;
    height: 6px;
    border-radius: 3px;
    background: var(--fl-soft-2);
    overflow: hidden;

    i {
      display: block;
      height: 100%;
      border-radius: 3px;
      background: linear-gradient(90deg, #8f6bff, #c084fc);
      min-width: 3px;
      transition: width 0.3s ease;
    }
  }

  .p-val {
    width: 62px;
    flex-shrink: 0;
    text-align: right;
    font-size: 10.5px;
    color: var(--fl-ink-3);
    font-variant-numeric: tabular-nums;
  }
}

/* -------------------------------------------------- 空态引导 / 口径 */
.mini-empty {
  padding: 16px 0 6px;
  font-size: 11.5px;
  color: var(--fl-ink-3);
  text-align: center;
}

.hints {
  .hint-line {
    display: flex;
    align-items: flex-start;
    gap: 5px;
    margin: 8px 0 0;
    font-size: 11.5px;
    line-height: 1.6;
    color: var(--fl-ink-2);

    .van-icon {
      margin-top: 3px;
      color: var(--fl-brand);
      font-size: 10px;
    }
  }
}

.caliber {
  padding: 14px var(--fl-gutter) 0;

  .caliber-title {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--fl-ink-3);
    margin-bottom: 4px;
  }

  p {
    margin: 0;
    font-size: 10px;
    line-height: 1.7;
    color: #b9bacb;
  }
}
</style>

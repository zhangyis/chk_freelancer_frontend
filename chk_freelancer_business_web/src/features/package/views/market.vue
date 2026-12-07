<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">整包市集</div>
        <div class="sub">整包卖的是「这一套风格」，支付即成立，不走申请与资格审核</div>
      </div>
    </div>

    <div class="page-card mb12">
      <div class="filter-bar" style="margin-bottom: 0">
        <el-select v-model="query.theme" placeholder="全部题材" clearable style="width: 130px" @change="reload">
          <el-option v-for="t in filters.themes" :key="t" :label="t" :value="t" />
        </el-select>
        <el-select v-model="query.style" placeholder="全部画风" clearable style="width: 130px" @change="reload">
          <el-option v-for="s in filters.styles" :key="s" :label="s" :value="s" />
        </el-select>
        <el-input v-model="query.keyword" placeholder="搜索整包名称" clearable style="width: 200px" @keyup.enter="reload" />
        <el-select v-model="query.sort" placeholder="默认排序" clearable style="width: 130px" @change="reload">
          <el-option label="销量优先" value="sales" />
          <el-option label="价格从低到高" value="price_asc" />
          <el-option label="价格从高到低" value="price_desc" />
        </el-select>
        <el-button :icon="Search" @click="reload">查询</el-button>
      </div>
    </div>

    <div v-loading="loading">
      <div class="pkg-grid">
        <div v-for="p in list" :key="p.id" class="pkg-card">
          <div class="cover">
            <img v-if="p.coverUrl" :src="p.coverUrl" @error="hideImg" />
            <div v-else class="ph">暂无封面</div>
            <div class="sold">已售 {{ p.soldCount }}<span v-if="p.stockTotal > 0"> · 剩 {{ p.stockLeft }}</span></div>
            <div v-if="soldOut(p)" class="soldout-mask">已售完</div>
          </div>
          <div class="body">
            <div class="name">{{ p.name }}</div>
            <div class="creator">
              <el-tag size="small" effect="plain" :type="p.creatorLevel === 'GOLD' ? 'warning' : 'info'">
                {{ p.creatorName }}
              </el-tag>
              <span class="rate">好评 {{ p.goodReviewRate || 0 }}%</span>
            </div>
            <div class="desc">{{ p.contentDesc }}</div>
            <div class="specs">
              <span>{{ p.shotCount }} 镜</span>
              <span v-if="p.shotA || p.shotB || p.shotC">A{{ p.shotA }} / B{{ p.shotB }} / C{{ p.shotC }}</span>
              <span>{{ p.deliveryDays }} 天</span>
              <span>返工 {{ p.reworkLimit }} 次</span>
              <span>{{ p.style || '不限画风' }}</span>
            </div>
            <div class="foot">
              <div class="price">{{ money(p.price) }}</div>
              <el-button
                type="primary"
                size="small"
                v-perm="'quote.approve'"
                :disabled="soldOut(p)"
                @click="openBuy(p)"
              >
                {{ soldOut(p) ? '已售完' : '直接购买' }}
              </el-button>
            </div>
            <div v-if="p.stockTotal > 0" class="stock-line">
              可售 {{ p.stockTotal }} 份 · 剩余 {{ p.stockLeft }} 份（售罄自动下架）
            </div>
          </div>
        </div>
      </div>
      <el-empty v-if="!list.length && !loading" description="暂无在售整包" />
    </div>

    <div class="pager">
      <el-pagination
        v-model:current-page="query.pageNum"
        v-model:page-size="query.pageSize"
        :total="total"
        layout="total, prev, pager, next"
        @change="load"
      />
    </div>

    <!-- 购买确认 -->
    <el-dialog v-model="buyVisible" title="确认购买整包" width="520px">
      <div v-if="current" class="buy-dialog">
        <div class="row">
          <span>整包</span><b>{{ current.name }}</b>
        </div>
        <div class="row">
          <span>包含</span><b>{{ current.shotCount }} 镜 · 返工 {{ current.reworkLimit }} 次</b>
        </div>
        <div class="row">
          <span>交付周期</span><b>{{ current.deliveryDays }} 天</b>
        </div>
        <div class="row">
          <span>验收方式</span><b>整批一次性（全部合格才结算）</b>
        </div>
        <div class="row">
          <span>可售库存</span>
          <b v-if="current.stockTotal > 0">{{ current.stockLeft }} / {{ current.stockTotal }} 份</b>
          <b v-else>不限量</b>
        </div>
        <div v-if="current.sampleUrl" class="row">
          <span>样片预览</span>
          <b><el-link type="primary" :href="current.sampleUrl" target="_blank">打开样片</el-link></b>
        </div>
        <div class="row total">
          <span>支付金额</span><b class="price">{{ money(current.price) }}</b>
        </div>

        <el-form label-width="80px" class="mt12">
          <el-form-item label="项目名">
            <el-input v-model="buyForm.title" :placeholder="current.name" />
          </el-form-item>
          <el-form-item label="备注">
            <el-input v-model="buyForm.remark" type="textarea" :rows="2" placeholder="给接单人的说明" />
          </el-form-item>
        </el-form>

        <el-alert type="warning" :closable="false" show-icon>
          <template #title>
            整包支付即成立，无需创作者二次确认；资金进入托管，验收通过后解冻。
          </template>
        </el-alert>
      </div>
      <template #footer>
        <el-button @click="buyVisible = false">取消</el-button>
        <el-button type="primary" :loading="buying" @click="doBuy">确认支付 {{ money(current?.price) }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { getPackagePage, getPackageFilters, buyPackage } from '@/features/package/api'
import { money } from '@/utils/format'

const router = useRouter()
const loading = ref(false)
const buying = ref(false)
const list = ref([])
const total = ref(0)
const filters = ref({ themes: [], styles: [] })
const buyVisible = ref(false)
const current = ref(null)

const query = reactive({ pageNum: 1, pageSize: 12, theme: '', style: '', keyword: '', sort: '' })

/** PKG1：库存为 0 即视为已售完（后端售罄同时会置 SOLD_OUT 并下架） */
function soldOut(p) {
  return p.stockTotal > 0 && Number(p.stockLeft || 0) <= 0
}
const buyForm = reactive({ title: '', remark: '' })

function hideImg(e) {
  e.target.style.display = 'none'
}

async function load() {
  loading.value = true
  try {
    const data = await getPackagePage(query)
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}

function reload() {
  query.pageNum = 1
  load()
}

function openBuy(p) {
  current.value = p
  buyForm.title = ''
  buyForm.remark = ''
  buyVisible.value = true
}

async function doBuy() {
  if (soldOut(current.value)) {
    ElMessage.warning('该整包已售完，无法下单')
    return
  }
  buying.value = true
  try {
    const res = await buyPackage({
      packageId: current.value.id,
      title: buyForm.title || current.value.name,
      remark: buyForm.remark
    })
    ElMessage.success(`下单成功，订单号 ${res.orderNo}`)
    buyVisible.value = false
    router.push(`/order/detail/${res.orderId}`)
  } finally {
    buying.value = false
  }
}

onMounted(async () => {
  filters.value = await getPackageFilters()
  load()
})
</script>

<style scoped lang="scss">
.mb12 {
  margin-bottom: 12px;
}

.pkg-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 14px;
}

.soldout-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 2px;
}

.stock-line {
  margin-top: 6px;
  font-size: 12px;
  color: #909399;
}

.pkg-card {
  background: #fff;
  border: 1px solid #eef0f5;
  border-radius: 10px;
  overflow: hidden;
  transition: all 0.15s;

  &:hover {
    border-color: #d8d2fb;
    box-shadow: 0 3px 16px rgba(91, 75, 232, 0.08);
  }

  .cover {
    position: relative;
    height: 150px;
    background: #f2f3f8;
    display: grid;
    place-items: center;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .ph {
      font-size: 12px;
      color: #b6bccb;
    }

    .sold {
      position: absolute;
      right: 8px;
      top: 8px;
      background: rgba(0, 0, 0, 0.45);
      color: #fff;
      font-size: 10.5px;
      border-radius: 4px;
      padding: 1px 6px;
    }
  }

  .body {
    padding: 12px 14px 14px;
  }

  .name {
    font-size: 14px;
    font-weight: 600;
    margin-bottom: 6px;
  }

  .creator {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;

    .rate {
      font-size: 11px;
      color: #a0a6b8;
    }
  }

  .desc {
    font-size: 11.5px;
    color: #8d94a6;
    line-height: 1.6;
    height: 36px;
    overflow: hidden;
    margin-bottom: 8px;
  }

  .specs {
    display: flex;
    gap: 10px;
    font-size: 11px;
    color: #a0a6b8;
    margin-bottom: 10px;
  }

  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;

    .price {
      font-size: 18px;
      font-weight: 600;
      color: #5b4be8;
    }
  }
}

.pager {
  display: flex;
  justify-content: center;
  margin-top: 18px;
}

.buy-dialog {
  .row {
    display: flex;
    justify-content: space-between;
    padding: 7px 0;
    font-size: 13px;
    border-bottom: 1px dashed #f4f5f9;

    span {
      color: #8d94a6;
    }

    &.total {
      border-bottom: none;
      padding-top: 10px;

      .price {
        color: #5b4be8;
        font-size: 18px;
      }
    }
  }
}

.mt12 {
  margin-top: 12px;
}
</style>

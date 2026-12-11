<template>
  <div class="wallet-page">
    <van-nav-bar title="钱包与结算" left-text="返回" left-arrow @click-left="$emit('back')" />

    <div v-if="walletLoading" class="empty-wrap">
      <van-skeleton title :row="4" />
    </div>

    <div v-else-if="walletError" class="empty-wrap">
      <van-empty image="error" description="钱包加载失败">
        <van-button type="primary" size="small" round @click="loadWallet">重新加载</van-button>
      </van-empty>
    </div>

    <template v-else>
      <div class="wallet-card">
        <div class="w-main">
          <div class="w-label">可提现余额</div>
          <div class="w-balance">{{ money(wallet.balance) }}</div>
        </div>
        <div class="w-sub">
          <div class="w-item">
            <div class="v">{{ money(wallet.frozenAmount) }}</div>
            <div class="k">冻结中</div>
          </div>
          <div class="w-item">
            <div class="v">{{ money(wallet.totalIncome) }}</div>
            <div class="k">累计收入</div>
          </div>
        </div>
        <van-button type="primary" block round class="w-btn" @click="openWithdraw">
          申请提现（双人复核后打款）
        </van-button>
        <div class="w-tip">单元内素材全部验收通过即解冻该段资金；提现需两位复核人审批。</div>
      </div>

      <div v-if="showWithdraw" class="card">
        <div class="sec-title">提现申请</div>
        <van-field
          v-model="withdrawForm.amount"
          type="number"
          inputmode="decimal"
          label="提现金额"
          placeholder="不超过可提现余额"
          suffix="元"
        />
        <van-field
          v-model="withdrawForm.bankInfo"
          label="收款账户"
          type="textarea"
          rows="2"
          autosize
          maxlength="200"
          placeholder="开户行 / 银行卡号（200 字内）"
        />
        <div class="wd-actions">
          <van-button size="small" plain round @click="showWithdraw = false">取消</van-button>
          <van-button
            size="small"
            type="primary"
            round
            :loading="withdrawing"
            :disabled="withdrawing"
            @click="onWithdraw"
          >
            提交申请
          </van-button>
        </div>
      </div>

      <van-tabs v-model:active="listTab" sticky @change="reloadList">
        <van-tab title="资金流水" />
        <van-tab title="提现记录" />
      </van-tabs>

      <!-- 四态 -->
      <div v-if="listLoading" class="empty-wrap">
        <van-skeleton title :row="3" v-for="n in 3" :key="n" class="sk" />
      </div>
      <div v-else-if="listError" class="empty-wrap">
        <van-empty image="error" description="加载失败，请重试">
          <van-button type="primary" size="small" round @click="reloadList">重新加载</van-button>
        </van-empty>
      </div>
      <div v-else-if="list.length === 0" class="empty-wrap">
        <van-empty image="search" :description="listTab === 0 ? '暂无资金流水' : '暂无提现记录'" />
      </div>
      <div v-else class="list">
        <template v-if="listTab === 0">
          <div v-for="t in list" :key="t.id" class="card tx-card">
            <div class="tx-head">
              <span class="tx-type">{{ bizTypeText(t.bizType) }}</span>
              <span class="tx-amount" :class="t.direction === 'IN' ? 'in' : 'out'">
                {{ t.direction === 'IN' ? '+' : '-' }}{{ money(t.amount, false) }}
              </span>
            </div>
            <div class="tx-no">{{ t.transactionNo }}</div>
            <div class="tx-foot">
              <span>{{ statusText(t.status) }}</span>
              <span>{{ datetime(t.createdTime) }}</span>
            </div>
            <div v-if="t.remark" class="tx-remark">{{ t.remark }}</div>
          </div>
        </template>

        <template v-else>
          <div v-for="w in list" :key="w.id" class="card tx-card">
            <div class="tx-head">
              <span class="tx-type">提现 {{ w.withdrawNo }}</span>
              <span class="tx-amount out">-{{ money(w.amount, false) }}</span>
            </div>
            <div class="tx-no">{{ w.bankInfo }}</div>
            <div class="tx-foot">
              <span>{{ withdrawStatusText(w.status) }}</span>
              <span>{{ datetime(w.createdTime) }}</span>
            </div>
          </div>
        </template>

        <div class="more">
          <van-button v-if="pageNum < pages" block plain type="primary" round :loading="loadingMore" @click="loadMore">
            加载更多
          </van-button>
          <div v-else class="no-more">— 已显示全部 —</div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { showToast } from 'vant'
import { getWallet, getWalletTransactions, getWalletWithdrawals, applyWithdraw } from '@/features/wallet/api'
import { money, datetime } from '@/shared/format'

const emit = defineEmits(['back'])

const wallet = reactive({ balance: 0, frozenAmount: 0, totalIncome: 0 })
const walletLoading = ref(false)
const walletError = ref(false)

const showWithdraw = ref(false)
const withdrawing = ref(false)
const withdrawForm = reactive({ amount: '', bankInfo: '' })

const listTab = ref(0)
const listLoading = ref(false)
const listError = ref(false)
const loadingMore = ref(false)
const list = ref([])
const pageNum = ref(1)
const pageSize = 10
const total = ref(0)

const pages = computed(() => Math.ceil(total.value / pageSize))

const BIZ_TYPES = {
  ESCROW_IN: '托管入账',
  RELEASE: '结算解冻',
  REFUND: '退款',
  WITHDRAW: '提现'
}

function bizTypeText(v) {
  return BIZ_TYPES[v] || v || '-'
}

function statusText(v) {
  const map = { SUCCESS: '成功', PENDING: '处理中', FAILED: '失败' }
  return map[v] || v || '-'
}

function withdrawStatusText(v) {
  const map = {
    APPLYING: '审核中',
    FIRST_PASS: '一审通过',
    PASSED: '二审通过',
    PAID: '已打款',
    REJECTED: '已驳回'
  }
  return map[v] || v || '-'
}

async function loadWallet() {
  walletLoading.value = true
  walletError.value = false
  try {
    const d = await getWallet()
    wallet.balance = d?.balance ?? 0
    wallet.frozenAmount = d?.frozenAmount ?? 0
    wallet.totalIncome = d?.totalIncome ?? 0
  } catch (err) {
    walletError.value = true
  } finally {
    walletLoading.value = false
  }
}

function openWithdraw() {
  withdrawForm.amount = ''
  withdrawForm.bankInfo = ''
  showWithdraw.value = true
}

async function onWithdraw() {
  if (withdrawing.value) return
  const amount = Number(withdrawForm.amount)
  if (!amount || amount <= 0) {
    showToast('请填写提现金额')
    return
  }
  if (wallet.balance != null && amount > Number(wallet.balance)) {
    showToast('提现金额不能超过可提现余额')
    return
  }
  if (!withdrawForm.bankInfo || !withdrawForm.bankInfo.trim()) {
    showToast('请填写收款账户信息')
    return
  }
  withdrawing.value = true
  try {
    await applyWithdraw({ amount, bankInfo: withdrawForm.bankInfo.trim() })
    showToast('提现申请已提交，等待复核')
    showWithdraw.value = false
    loadWallet()
    reloadList()
  } catch (err) {
    // 拦截器已提示
  } finally {
    withdrawing.value = false
  }
}

async function loadList() {
  listLoading.value = true
  listError.value = false
  try {
    const params = { pageNum: pageNum.value, pageSize }
    const data =
      listTab.value === 0
        ? await getWalletTransactions(params)
        : await getWalletWithdrawals(params)
    list.value = data?.list || []
    total.value = data?.total || 0
  } catch (err) {
    listError.value = true
  } finally {
    listLoading.value = false
  }
}

function reloadList() {
  pageNum.value = 1
  loadList()
}

async function loadMore() {
  if (loadingMore.value || pageNum.value >= pages.value) return
  loadingMore.value = true
  try {
    const next = pageNum.value + 1
    const params = { pageNum: next, pageSize }
    const data =
      listTab.value === 0
        ? await getWalletTransactions(params)
        : await getWalletWithdrawals(params)
    list.value = list.value.concat(data?.list || [])
    pageNum.value = next
    total.value = data?.total || total.value
  } catch (err) {
    // 拦截器已提示
  } finally {
    loadingMore.value = false
  }
}

onMounted(() => {
  loadWallet()
  loadList()
})
</script>

<style scoped lang="scss">
.wallet-page {
  min-height: 100vh;
  padding-bottom: calc(76px + env(safe-area-inset-bottom, 0px));
  background: #f7f8fa;
}

.wallet-card {
  background: linear-gradient(150deg, #5b4be8, #7a6bff);
  margin: 12px;
  border-radius: 12px;
  padding: 18px 16px 14px;
  color: #fff;

  .w-label {
    font-size: 12px;
    opacity: 0.8;
  }

  .w-balance {
    font-size: 30px;
    font-weight: 600;
    margin-top: 4px;
  }

  .w-sub {
    display: flex;
    gap: 10px;
    margin-top: 14px;

    .w-item {
      flex: 1;
      background: rgba(255, 255, 255, 0.14);
      border-radius: 8px;
      padding: 8px 10px;

      .v {
        font-size: 14px;
        font-weight: 600;
      }

      .k {
        font-size: 10.5px;
        opacity: 0.78;
        margin-top: 2px;
      }
    }
  }

  .w-btn {
    margin-top: 14px;
    --van-button-primary-background: #fff;
    --van-button-primary-border-color: #fff;
    --van-button-primary-color: #5b4be8;
  }

  .w-tip {
    font-size: 10.5px;
    opacity: 0.78;
    margin-top: 10px;
    line-height: 1.6;
  }
}

.sec-title {
  font-size: 13.5px;
  font-weight: 600;
  margin-bottom: 12px;
  padding-left: 8px;
  border-left: 3px solid #5b4be8;
}

.wd-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}

.list {
  padding: 12px 0 20px;
}

.tx-card {
  .tx-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }

  .tx-type {
    font-size: 13.5px;
    font-weight: 600;
  }

  .tx-amount {
    font-size: 15px;
    font-weight: 600;

    &.in {
      color: #07c160;
    }

    &.out {
      color: #323233;
    }
  }

  .tx-no {
    font-size: 11px;
    color: #969799;
    font-family: Consolas, monospace;
    margin-top: 4px;
  }

  .tx-foot {
    display: flex;
    justify-content: space-between;
    margin-top: 8px;
    font-size: 11px;
    color: #969799;
  }

  .tx-remark {
    margin-top: 6px;
    font-size: 11.5px;
    color: #646566;
    line-height: 1.6;
  }
}

.more {
  padding: 8px 16px 0;
}

.no-more {
  text-align: center;
  color: #c8c9cc;
  font-size: 11px;
  padding: 14px 0;
}

.sk {
  margin-bottom: 12px;
}
</style>

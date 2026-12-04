import request from '@/utils/request'

/** 我的钱包：可提现余额 / 冻结金额 / 累计收入 */
export const getWallet = () => request.post('/wallet')

/** 我的资金流水：{ pageNum, pageSize, bizType, status } */
export const getWalletTransactions = (params) => request.post('/wallet/transactions', params || {})

/** 我的提现申请：{ pageNum, pageSize, status } */
export const getWalletWithdrawals = (params) => request.post('/wallet/withdrawals', params || {})

/** 申请提现：{ amount, bankInfo }，双人复核后打款 */
export const applyWithdraw = (data) => request.post('/wallet/withdraw', data)

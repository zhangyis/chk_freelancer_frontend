import request from '@/utils/request'

/**
 * 财务三页（backend 9902，契约 D1-08 · 六，均只读）
 * 列表为 POST + JSON body（SOP §3.7：除详情 GET 外全部 POST），分页/筛选参数放 body。
 */
export const pageServiceFee = (data) => request.post('/api/backend/finance/service-fee/page', data)

export const pageTransaction = (data) => request.post('/api/backend/finance/transaction/page', data)

export const pageInvoice = (data) => request.post('/api/backend/finance/invoice/page', data)

export const FINANCE_STATUS_OPTIONS = [
  { value: 'WAIT', label: '待结算' },
  { value: 'SETTLED', label: '已结算' },
  { value: 'PAID', label: '已打款' }
]

export const TRANSACTION_STATUS_OPTIONS = [
  { value: 'SUCCESS', label: '成功' },
  { value: 'PENDING', label: '处理中' },
  { value: 'FAILED', label: '失败' }
]

export const INVOICE_STATUS_OPTIONS = [
  { value: 'APPLYING', label: '申请中' },
  { value: 'ISSUED', label: '已开具' },
  { value: 'REJECTED', label: '已驳回' }
]

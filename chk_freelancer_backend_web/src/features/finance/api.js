import axios from 'axios'
import request, { getToken } from '@/utils/request'

/**
 * 财务三页（backend 9902，契约 D1-08 · 六，均只读）
 * 列表为 POST + JSON body（SOP §3.7：除详情 GET 外全部 POST），分页/筛选参数放 body。
 */
export const pageServiceFee = (data) => request.post('/api/backend/finance/service-fee/page', data)

export const pageTransaction = (data) => request.post('/api/backend/finance/transaction/page', data)

export const pageInvoice = (data) => request.post('/api/backend/finance/invoice/page', data)

/* ============ OPT9：财务对账中心（跨企业） ============ */
const RECON = '/api/backend/finance/recon'

export const getReconSummary = (params) => request.post(`${RECON}/summary`, params || {})

export const generateBills = (params) => request.post(`${RECON}/bill/generate`, params || {})

export const getBillPage = (params) => request.post(`${RECON}/bill/page`, params || {})

export const receiveBill = (data) => request.post(`${RECON}/bill/receive`, data)

export const getFlowPage = (params) => request.post(`${RECON}/flow/page`, params || {})

export const getReconInvoicePage = (params) => request.post(`${RECON}/invoice/page`, params || {})

export const updateInvoiceStatus = (data) => request.post(`${RECON}/invoice/status`, data)

export function uploadVoucher(file) {
  const form = new FormData()
  form.append('file', file)
  return request.post(`${RECON}/invoice/voucher`, form)
}

export const getDiffList = (params) => request.post(`${RECON}/diff/list`, params || {})

/** 凭证：后端 302 到 OSS 签名地址，需带 token，所以拿 blob 再打开 */
export async function openVoucher(filename) {
  const resp = await axios.get(`${RECON}/voucher/${encodeURIComponent(filename)}`, {
    responseType: 'blob',
    headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {}
  })
  const url = URL.createObjectURL(resp.data)
  window.open(url, '_blank')
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

/** 导出 Excel：下载要原始响应（统一拦截器会把 blob 当业务包解析），故单建请求 */
export async function exportRecon(params = {}) {
  const token = getToken()
  const resp = await axios.post(`${RECON}/export`, params, {
    responseType: 'blob',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  })
  const month = params.month || ''
  const url = URL.createObjectURL(new Blob([resp.data]))
  const link = document.createElement('a')
  link.href = url
  link.download = `财务对账${month ? '-' + month : ''}.xlsx`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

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
  { value: 'APPLYING', label: '未开' },
  { value: 'ISSUED', label: '已开' },
  { value: 'SENT', label: '已寄出' },
  { value: 'REJECTED', label: '已驳回' }
]

export const BILL_STATUS_OPTIONS = [
  { value: 'UNRECEIVED', label: '未收' },
  { value: 'PARTIAL', label: '部分收款' },
  { value: 'RECEIVED', label: '已收' }
]

export const DIFF_TYPE_OPTIONS = [
  { value: 'UNRECEIVED_OVERDUE', label: '应收未收超期' },
  { value: 'AMOUNT_MISMATCH', label: '金额不一致' },
  { value: 'REFUND_NOT_OFFSET', label: '退款未冲销' }
]

export const RECEIVE_METHOD_OPTIONS = [
  { value: 'TRANSFER', label: '对公转账' },
  { value: 'OFFSET', label: '抵扣' },
  { value: 'CHECK', label: '支票' },
  { value: 'OTHER', label: '其他' }
]

import axios from 'axios'
import request from '@/utils/request'
import { getToken } from '@/utils/auth'

/* ============ 原有：开票与对账（保留，旧页面/其它调用方仍在用） ============ */
export const getOverview = (month) => request.post('/finance/overview', null, { params: { month } })
export const getReconPage = (params) => request.post('/finance/recon', params || {})
export const getSettlementPage = (params) => request.post('/finance/settlements', params || {})
export const getInvoiceQuota = () => request.post('/finance/invoice/quota')
export const applyInvoice = (data) => request.post('/finance/invoice', data)
export const getInvoicePage = (params) => request.post('/finance/invoices', params || {})

/* ============ OPT9：财务对账中心 ============ */
const RECON = '/finance/recon'

/** 月度账单汇总（应收/已收/未收/退款/服务费 + 差异计数） */
export const getReconSummary = (month) => request.post(`${RECON}/summary`, { month })

/** 生成 / 刷新本月账单（需要 finance.edit） */
export const generateBills = (month) => request.post(`${RECON}/bill/generate`, { month })

/** 账单分页 */
export const getBillPage = (params) => request.post(`${RECON}/bill/page`, params || {})

/** 标记收款（需要 finance.edit） */
export const receiveBill = (data) => request.post(`${RECON}/bill/receive`, data)

/** 结算流水分页 */
export const getFlowPage = (params) => request.post(`${RECON}/flow/page`, params || {})

/** 发票分页 */
export const getReconInvoicePage = (params) => request.post(`${RECON}/invoice/page`, params || {})

/** 发票状态管理（需要 finance.edit） */
export const updateInvoiceStatus = (data) => request.post(`${RECON}/invoice/status`, data)

/** 上传发票凭证（multipart，需要 finance.edit）；不手写 Content-Type，由浏览器带 boundary */
export function uploadVoucher(file) {
  const form = new FormData()
  form.append('file', file)
  return request.post(`${RECON}/invoice/voucher`, form)
}

/** 对账差异列表 */
export const getDiffList = (params) => request.post(`${RECON}/diff/list`, params || {})

/** 凭证访问地址（后端 302 到 OSS 签名地址，需带 token，因此走 blob） */
export async function openVoucher(filename) {
  const resp = await axios.get(`/api/business${RECON}/voucher/${encodeURIComponent(filename)}`, {
    responseType: 'blob',
    headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {}
  })
  const url = URL.createObjectURL(resp.data)
  window.open(url, '_blank')
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

/**
 * 导出 Excel（账单 + 流水）
 * 下载必须拿原始响应，不能用统一拦截器（它会把 blob 当业务包解析），所以这里单独建实例。
 */
export async function exportRecon(params = {}) {
  const token = getToken()
  const resp = await axios.post(`/api/business${RECON}/export`, params, {
    responseType: 'blob',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  })
  const month = params.month || ''
  saveBlob(resp.data, `财务对账${month ? '-' + month : ''}.xlsx`)
}

/** 把 blob 存成本地文件 */
function saveBlob(blob, filename) {
  const url = URL.createObjectURL(new Blob([blob]))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

/* ============ 状态字典（与后端枚举一致） ============ */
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

export const INVOICE_STATUS_OPTIONS = [
  { value: 'APPLYING', label: '未开' },
  { value: 'ISSUED', label: '已开' },
  { value: 'SENT', label: '已寄出' },
  { value: 'REJECTED', label: '已驳回' }
]

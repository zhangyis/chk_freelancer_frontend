import axios from 'axios'
import request, { getToken } from '@/utils/request'

/**
 * 后台「财务 → 个税申报」（ENH3 第 2 批，backend /api/backend/finance/tax/**）
 * 数据来源 pay_settlement：按 settle_time 归入 yyyy-MM 税期，只统计已结算/已打款；
 * 汇总落 pay_tax_period：DRAFT 可重算，DECLARED 冻结。
 */
const TAX = '/api/backend/finance/tax'

/** 税期分页：{ keyword, status: DRAFT|DECLARED|'', year, pageNum, pageSize } */
export const pageTaxPeriods = (data) => request.post(`${TAX}/page`, data)

/** 税期明细：{ period, keyword }（最多 500 位创作者，更多人请导出） */
export const taxPeriodDetail = (data) => request.post(`${TAX}/detail`, data)

/** 生成/刷新税期：{ period: 'yyyy-MM' } */
export const generateTaxPeriod = (data) => request.post(`${TAX}/generate`, data)

/** 标记已申报：{ id, remark } */
export const declareTaxPeriod = (data) => request.post(`${TAX}/declare`, data)

/** 筛选项与计数 */
export const taxOptions = () => request.post(`${TAX}/options`)

/** 状态文案 */
export const TAX_STATUS_TEXT = { DRAFT: '草稿（可重算）', DECLARED: '已申报（冻结）' }

/**
 * 导出 CSV：下载要原始响应（统一拦截器会把 blob 当业务包解析），故单建请求
 */
export async function exportTaxCsv(period) {
  const token = getToken()
  const resp = await axios.post(
    `${TAX}/export`,
    { period },
    {
      responseType: 'blob',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    }
  )
  const url = URL.createObjectURL(new Blob([resp.data], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `个税明细-${period}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

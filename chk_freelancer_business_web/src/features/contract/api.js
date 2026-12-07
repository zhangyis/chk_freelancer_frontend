import axios from 'axios'
import request from '@/utils/request'
import { getToken } from '@/utils/auth'

const CONTRACT = '/contract'

/** 订单合同与验收单汇总（含签署进度、验收单列表） */
export const getOrderContract = (orderId) => request.get(`${CONTRACT}/order/${orderId}`)

/** 在线签署：勾选确认 + 姓名 + 手机号（时间戳与 IP 由后端存证） */
export const signContract = (data) => request.post(`${CONTRACT}/sign`, data)

/** 验收单详情（镜头/版本明细） */
export const getAcceptanceDetail = (id) => request.get(`${CONTRACT}/acceptance/${id}`)

/**
 * 下载合同类文件。
 * 后端优先给 PDF，缺中文字体时降级为可打印 HTML（响应头 X-File-Fallback: html）：
 * HTML 直接新窗口打开让用户「打印 → 另存为 PDF」，PDF 才走浏览器下载。
 */
async function downloadFile(url, fallbackName) {
  const token = getToken()
  const resp = await axios.get(url, {
    responseType: 'blob',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  const fallback = resp.headers?.['x-file-fallback'] === 'html'
  const disposition = resp.headers?.['content-disposition'] || ''
  let filename = fallbackName
  const match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (match) {
    filename = decodeURIComponent(match[1])
  }
  const url0 = URL.createObjectURL(resp.data)
  if (fallback) {
    window.open(url0, '_blank')
    setTimeout(() => URL.revokeObjectURL(url0), 60000)
    return { fallback: true }
  }
  const link = document.createElement('a')
  link.href = url0
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url0), 10000)
  return { fallback: false }
}

/** 下载服务协议（pdf=false 时直接要可打印 HTML） */
export const downloadContract = (id, pdf = true) =>
  downloadFile(`/api/business${CONTRACT}/${id}/file?pdf=${pdf}`, '服务协议.pdf')

/** 下载验收单 */
export const downloadAcceptance = (id, pdf = true) =>
  downloadFile(`/api/business${CONTRACT}/acceptance/${id}/file?pdf=${pdf}`, '验收单.pdf')

/** 导出争议证据包（zip：时间轴 + 交付记录 + 合同 + 验收单） */
export async function exportEvidencePackage(orderId) {
  const token = getToken()
  const resp = await axios.post(
    `/api/business${CONTRACT}/evidence/export`,
    { orderId },
    {
      responseType: 'blob',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    }
  )
  const url0 = URL.createObjectURL(resp.data)
  const link = document.createElement('a')
  link.href = url0
  link.download = `订单${orderId}-争议证据包.zip`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url0), 10000)
}

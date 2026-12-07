import axios from 'axios'
import request from '@/utils/request'
import { getToken } from '@/utils/request'

const CONTRACT = '/contract'

/** 我的订单合同与验收单（含签署进度） */
export const getOrderContract = (orderId) => request.get(`${CONTRACT}/order/${orderId}`)

/** 创作者签署：勾选确认 + 姓名 + 手机号（时间戳与 IP 由后端存证） */
export const signContract = (data) => request.post(`${CONTRACT}/sign`, data)

/** 验收单详情 */
export const getAcceptanceDetail = (id) => request.get(`${CONTRACT}/acceptance/${id}`)

/**
 * 下载文件：PDF 直接下载；后端缺中文字体时返回可打印 HTML（响应头 X-File-Fallback: html），
 * 移动端浏览器直接新窗口打开，让用户「分享/打印」存档。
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
  if (match) filename = decodeURIComponent(match[1])
  const blobUrl = URL.createObjectURL(resp.data)
  if (fallback) {
    window.open(blobUrl, '_blank')
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000)
    return { fallback: true }
  }
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000)
  return { fallback: false }
}

/** 下载服务协议 */
export const downloadContract = (id, pdf = true) =>
  downloadFile(`/api/user${CONTRACT}/${id}/file?pdf=${pdf}`, '服务协议.pdf')

/** 下载验收单 */
export const downloadAcceptance = (id, pdf = true) =>
  downloadFile(`/api/user${CONTRACT}/acceptance/${id}/file?pdf=${pdf}`, '验收单.pdf')

/** 导出争议证据包（zip） */
export async function exportEvidencePackage(orderId) {
  const token = getToken()
  const resp = await axios.post(
    `/api/user${CONTRACT}/evidence/export`,
    { orderId },
    {
      responseType: 'blob',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    }
  )
  const blobUrl = URL.createObjectURL(resp.data)
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = `订单${orderId}-争议证据包.zip`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000)
}

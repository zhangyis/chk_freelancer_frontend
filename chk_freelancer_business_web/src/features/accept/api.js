import axios from 'axios'
import request from '@/utils/request'
import { getToken } from '@/utils/auth'

/** 验收面板：单元、镜头、已解锁金额、自动验收倒计时 */
export const getPanel = (orderId, unitId) =>
  request.get(`/accept/panel/${orderId}`, { params: { unitId } })

/** 单镜通过 / 需修改 */
export const acceptShot = (data) => request.post('/accept/shot', data)

/** 批量验收，不传 shotIds 则处理该单元全部待验收镜头 */
export const batchAccept = (data) => request.post('/accept/batch', data)

/** 按集成片：整集验收（pass=true 通过并结算本集 / pass=false 驳回占 1 次返工） */
export const acceptEpisode = (data) => request.post('/accept/episode', data)

/** 免费次数用尽后：PAID 付费返工 / ACCEPT 接受交付 */
export const reworkDecision = (data) => request.post('/accept/rework-decision', data)

/** 自动验收延期，仅一次 +3 天 */
export const extendAutoAccept = (data) => request.post('/accept/extend', data)

/** 该单元最近一次整包交付（ZIP），无则返回 null */
export const getDeliverPackage = (orderId, unitId) =>
  request.get(`/order/${orderId}/unit/${unitId}/package/latest`)

/* ==================== OPT3：交付版本 vs 返工追溯 ==================== */

/** 镜头交付版本历史（v1/v2/v3…，含每版文件、提交人、验收结论） */
export const getShotVersions = (shotId) => request.post('/accept/shot/versions', { shotId })

/** 新旧版本对比：fromVersion/toVersion 缺省时后端取「最新 vs 上一版」 */
export const compareShotVersions = (data) => request.post('/accept/shot/compare', data)

/** 返工记录（按轮次：谁、何时、哪一镜、意见、免费/付费） */
export const getReworkRecords = (orderId, unitId) =>
  request.post('/accept/rework/records', { orderId, unitId })

/**
 * 下载交付包 ZIP（B26）
 * 二进制流不走统一 JSON 拦截器，单独用 axios 带 token 请求，再由前端触发保存。
 */
export async function downloadDeliverPackage(orderId, unitId, packageId, fallbackName) {
  const resp = await axios.get(
    `/api/business/order/${orderId}/unit/${unitId}/package/${packageId}/download`,
    {
      responseType: 'blob',
      timeout: 600000,
      headers: { Authorization: `Bearer ${getToken()}` }
    }
  )
  let filename = fallbackName || `order-${orderId}-unit-${unitId}-deliver.zip`
  const disposition = resp.headers?.['content-disposition'] || ''
  const match = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
  if (match && match[1]) {
    try {
      filename = decodeURIComponent(match[1])
    } catch (e) {
      // 文件名解析失败用兜底名
    }
  }
  const url = URL.createObjectURL(new Blob([resp.data], { type: 'application/zip' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

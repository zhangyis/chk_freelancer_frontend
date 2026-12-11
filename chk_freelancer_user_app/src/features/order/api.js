import request from '@/utils/request'

/** 我的订单分页：{ pageNum, pageSize, status } */
export const getOrderPage = (params) => request.post('/order/page', params || {})

/** 订单详情：含交付单元、镜头清单与流转记录 */
export const getOrderDetail = (id) => request.get(`/order/${id}`)

/** C 端待办数：待确认 / 进行中 / 待交付单元 */
export const getOrderTodo = () => request.post('/order/todo')

/** 确认接单：待创作者确认 → 创作中 */
export const confirmOrder = (id) => request.post(`/order/${id}/confirm`)

/**
 * 按交付单元提交镜头（含返工重交，只重做被标记镜头）
 * { unitId, shots: [{ shotId, previewUrl, originUrl, videoUrl, duration }] }
 */
export const deliverOrder = (id, data) => request.post(`/order/${id}/deliver`, data)

/**
 * 整包交付（B26）：上传单元 ZIP（内含 manifest.csv/json）
 * 后端解压 + 按清单校验，校验不通过返回 problems 问题清单（不改动业务数据）
 */
export const uploadDeliverPackage = (orderId, unitId, file, manifest) => {
  const form = new FormData()
  form.append('file', file)
  if (manifest) form.append('manifest', manifest)
  return request.post(`/order/${orderId}/unit/${unitId}/package`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 600000
  })
}

/** 该单元历史交付包 */
export const getDeliverPackages = (orderId, unitId) =>
  request.get(`/order/${orderId}/unit/${unitId}/packages`)

/**
 * 交付页返工概览（OPT3）
 * 返回被驳回镜头清单（含驳回原因、被驳次数）与本单元版本历史（每版文件/时间/验收结论）
 */
export const getReworkOverview = (orderId, unitId) =>
  request.post(`/order/${orderId}/unit/${unitId}/rework`)

/* ==================== DEMA2：按集成片 · 整集交付 ==================== */

/**
 * 上传整集成片 / 附件：返回 { url, fileName, size, duration }
 * 按集订单没有镜头，一集上传一个成片（mp4/mov），时长由后端解析
 */
export const uploadEpisodeFile = (orderId, unitId, file, kind = 'video', onProgress) => {
  const form = new FormData()
  form.append('file', file)
  form.append('kind', kind)
  return request.post(`/order/${orderId}/unit/${unitId}/episode-file`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 600000,
    onUploadProgress: onProgress
  })
}

/**
 * 整集交付：{ unitId, version, videoUrl, previewUrl, originUrl, duration, remark }
 * 一集一个交付单元，驳回后重交同一集；version 为该集当前版本号（仅用于幂等键）
 */
export const deliverEpisode = (orderId, data) => request.post(`/order/${orderId}/deliver-episode`, data)

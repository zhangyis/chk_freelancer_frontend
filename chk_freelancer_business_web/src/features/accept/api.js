import request from '@/utils/request'

/** 验收面板：单元、镜头、已解锁金额、自动验收倒计时 */
export const getPanel = (orderId, unitId) =>
  request.get(`/accept/panel/${orderId}`, { params: { unitId } })

/** 单镜通过 / 需修改 */
export const acceptShot = (data) => request.post('/accept/shot', data)

/** 批量验收，不传 shotIds 则处理该单元全部待验收镜头 */
export const batchAccept = (data) => request.post('/accept/batch', data)

/** 免费次数用尽后：PAID 付费返工 / ACCEPT 接受交付 */
export const reworkDecision = (data) => request.post('/accept/rework-decision', data)

/** 自动验收延期，仅一次 +3 天 */
export const extendAutoAccept = (data) => request.post('/accept/extend', data)

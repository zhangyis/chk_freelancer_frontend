import request from '@/utils/request'

export const getPackagePage = (params) => request.post('/package/page', params || {})
export const getPackageFilters = () => request.post('/package/filters')
export const getPackageDetail = (id) => request.get(`/package/${id}`)

/** 直接购买：支付即成立，无需二次确认 */
export const buyPackage = (data) => request.post('/package/buy', data)

import request from '@/utils/request'

export const getArchivePage = (params) => request.post('/archive/page', params || {})
export const getArchiveDetail = (id) => request.get(`/archive/${id}`)
export const submitReview = (data) => request.post('/archive/review', data)
export const authorizeCase = (data) => request.post('/archive/authorize', data)

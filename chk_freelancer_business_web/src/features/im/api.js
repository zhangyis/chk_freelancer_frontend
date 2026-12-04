import request from '@/utils/request'

export const getSessions = () => request.post('/im/sessions')
export const openSession = (data) => request.post('/im/open', data)
export const getChat = (sessionId) => request.get(`/im/chat/${sessionId}`)
export const sendMessage = (data) => request.post('/im/send', data)
export const getPendingPriceChange = () => request.post('/im/pending-price-change')

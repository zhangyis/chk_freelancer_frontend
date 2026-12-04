import request from '@/utils/request'

export const getOverview = (month) => request.post('/finance/overview', null, { params: { month } })
export const getReconPage = (params) => request.post('/finance/recon', params || {})
export const getSettlementPage = (params) => request.post('/finance/settlements', params || {})
export const getInvoiceQuota = () => request.post('/finance/invoice/quota')
export const applyInvoice = (data) => request.post('/finance/invoice', data)
export const getInvoicePage = (params) => request.post('/finance/invoices', params || {})

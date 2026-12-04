import request from '@/utils/request'

export const getEnterprise = () => request.post('/enterprise')
export const updateEnterprise = (data) => request.put('/enterprise', data)
export const submitVerify = () => request.post('/enterprise/verify')
export const getVerifyLogs = () => request.post('/enterprise/verify-logs')
export const getMembers = () => request.post('/enterprise/members/query')
export const addMember = (data) => request.post('/enterprise/members', data)
export const updateMemberRole = (id, data) => request.put(`/enterprise/members/${id}`, data)
export const removeMember = (id) => request.delete(`/enterprise/members/${id}`)

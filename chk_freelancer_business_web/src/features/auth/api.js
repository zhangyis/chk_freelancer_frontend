import request from '@/utils/request'

export const login = (data) => request.post('/auth/login', data)
export const logout = () => request.post('/auth/logout')
export const getCurrent = () => request.get('/auth/current')
export const changePassword = (data) => request.post('/auth/password', data)
export const getRoles = () => request.post('/auth/roles')

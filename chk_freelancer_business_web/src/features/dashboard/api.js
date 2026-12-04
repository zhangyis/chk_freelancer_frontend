import request from '@/utils/request'

export const getDashboard = () => request.post('/dashboard')

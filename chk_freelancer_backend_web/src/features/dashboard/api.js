import request from '@/utils/request'

/**
 * 经营数据看板（O16，只读）
 * 服务端聚合，前端只传统计区间；statRange 白名单 TODAY / D7 / D30。
 */
export const fetchDashboardOverview = (statRange) =>
  request.post('/api/backend/dashboard/overview', { statRange })

export const DASHBOARD_RANGES = [
  { value: 'TODAY', label: '今日' },
  { value: 'D7', label: '近7日' },
  { value: 'D30', label: '近30日' }
]

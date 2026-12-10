import request from '@/utils/request'

/**
 * 后台「运营与系统 → 榜单与活动」（ENH3 第 2 批，backend /api/backend/ops/rank/**）
 * 一个页面两组数据：
 *  - 榜单配置：只存规则（对象/周期/口径/权重/取数上限/启停/排序），名次由 C 端实时聚合；
 *  - 运营活动：时间窗 + 上下线，未开始/进行中/已结束 由后端按时间实时判定。
 */
const RANK = '/api/backend/ops/rank'

/* ---------------------------- 榜单配置 ---------------------------- */

/** 分页：{ keyword, rankType: CREATOR|ENTERPRISE|'', enabled: 1|0|null, pageNum, pageSize } */
export const pageRanks = (data) => request.post(`${RANK}/page`, data)

/** 新增/编辑：{ id?, rankName, rankType, cycle, metric, weight, topLimit, sort, enabled, remark } */
export const saveRank = (data) => request.post(`${RANK}/save`, data)

/** 启停：{ id, enabled } */
export const toggleRank = (data) => request.post(`${RANK}/toggle`, data)

/** 删除：{ id }（逻辑删除） */
export const deleteRank = (data) => request.post(`${RANK}/delete`, data)

/* ---------------------------- 运营活动 ---------------------------- */

/** 分页：{ keyword, status: ONLINE|OFFLINE|'', activityType, pageNum, pageSize } */
export const pageActivities = (data) => request.post(`${RANK}/activity/page`, data)

/** 新增/编辑：{ id?, activityName, activityType, startTime, endTime, jumpUrl, rewardDesc, sort, remark } */
export const saveActivity = (data) => request.post(`${RANK}/activity/save`, data)

/** 上下线：{ id, status: 'ONLINE' | 'OFFLINE' } */
export const changeActivityStatus = (data) => request.post(`${RANK}/activity/status`, data)

/** 删除：{ id }（在线活动需先下线） */
export const deleteActivity = (data) => request.post(`${RANK}/activity/delete`, data)

/* ---------------------------- 选项 ---------------------------- */

/** 字典 + 计数：榜单对象/周期/口径/活动类型/活动状态 + 启用停用、在跑活动数 */
export const rankOptions = () => request.post(`${RANK}/options`)

/** 榜单阶段标签配色 */
export const PHASE_TAG = {
  ONGOING: 'success',
  NOT_START: 'warning',
  ENDED: 'info',
  OFFLINE: 'info'
}

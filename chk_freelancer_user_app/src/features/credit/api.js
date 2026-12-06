import request from '@/utils/request'

/**
 * 我的信誉分（U4）
 * <p>
 * 分数、等级、接单门槛、加减分封顶、规则文案全部由服务端下发（读 cfg_work_rule），
 * 前端不写死任何分值，运营改配置后页面自动跟随。
 */

/** 概览：{ creditScore, level, levelText, progress, nextLevelNeed, applyMin, canApply, applyBlockReason, monthPlus, monthMinus, rules, recentLogs } */
export const getCreditOverview = () => request.post('/credit/overview')

/** 流水分页：{ pageNum, pageSize, source } */
export const getCreditPage = (params) => request.post('/credit/page', params)

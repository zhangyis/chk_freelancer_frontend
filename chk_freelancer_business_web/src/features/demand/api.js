import request from '@/utils/request'

/** 发布页下拉选项 */
export const getOptions = () => request.post('/demand/options')

/** 实时试算：镜头配比 -> 总价 / 最短工期 / 单元数 */
export const estimate = (data) => request.post('/demand/estimate', data)

/** 保存需求，draft=true 存草稿 */
export const saveDemand = (data) => request.post('/demand', data)

export const getDemandPage = (params) => request.post('/demand/page', params || {})

export const getDemandDetail = (id) => request.get(`/demand/${id}`)

export const closeDemand = (id) => request.post(`/demand/${id}/close`)

export const copyDemand = (id) => request.post(`/demand/${id}/copy`)

export const deleteDemand = (id) => request.delete(`/demand/${id}`)

/**
 * 一键复刻发布（OPT2）：复制原需求字段新开一张草稿，标题加后缀，草稿态不直接发布
 * 返回新草稿 ID，前端跳编辑页让用户确认标题后再发布
 */
export const replicateDemand = (id, titleSuffix) => request.post(`/demand/${id}/replicate`, { titleSuffix })

/* ==================== 需求模板（OPT2） ==================== */

/** 保存模板：id 为空新建，有值改名 / 改可见范围 / 覆盖内容 */
export const saveDemandTemplate = (data) => request.post('/demand/template', data)

/** 可见模板分页：只返回本企业内本人可见 + 企业共享 */
export const getTemplatePage = (params) => request.post('/demand/template/page', params || {})

/** 从模板取数回填：返回四步表单字段 + 不可回填项提示，并累加使用次数 */
export const fillTemplate = (id) => request.post(`/demand/template/${id}/fill`)

/** 删除模板 */
export const deleteTemplate = (id) => request.post(`/demand/template/${id}/delete`)

/**
 * 未处理申请总数（B22 角标）：复用 /apply/stat，不传 demandId 即按当前企业全量统计
 * 返回 { pending, passed, rejected, assigned, total }
 */
export const getApplyStat = () => request.post('/apply/stat')

/* ==================== 匹配度与定向邀约（OPT1） ==================== */

/**
 * 匹配创作者 TopN：{ demandId, topN }
 * 返回 [{ creatorId, nickname, levelDesc, styleTags, matchScore, matchReasons, capacityTip,
 *        inviteStatus, inviteStatusDesc, inviteable }]
 */
export const getMatchCreators = (params) => request.post('/match/creators', params || {})

/** 定向邀约：{ demandId, creatorIds: [], note } -> { invited, skipped } */
export const inviteCreators = (data) => request.post('/match/invite', data)

/** 某需求的邀约列表：{ demandId } -> [{ id, nickname, statusDesc, respondNote, ... }] */
export const getDemandInvites = (params) => request.post('/match/invites', params || {})

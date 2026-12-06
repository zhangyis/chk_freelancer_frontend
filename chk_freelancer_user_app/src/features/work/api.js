import request from '@/utils/request'

/** 发布页选项与上限（作品类型、画风候选、视频/图片/文案限制），无入参 */
export const getWorkOptions = () => request.post('/work/options')

/** 我的作品分页（POST body）：{ pageNum, pageSize, workType, status } */
export const getWorkPage = (params) => request.post('/work/page', params)

/**
 * 作品广场分页（O1）：{ pageNum, pageSize, workType, sort }
 * 只返回已通过审核的作品；sort=latest（默认）/ hot（点赞×1+收藏×2+评论×3）
 */
export const getWorkSquare = (params) => request.post('/work/square', params)

/** 作品详情：含素材列表与剧本文案正文 */
export const getWorkDetail = (id) => request.get(`/work/detail/${id}`)

/** 新建作品 */
export const createWork = (data) => request.post('/work/create', data)

/** 编辑作品（素材整体覆盖，编辑后重新进入待审核） */
export const updateWork = (data) => request.post('/work/update', data)

/** 删除作品（逻辑删除） */
export const deleteWork = (id) => request.post('/work/delete', { id })

/* -------------------- U2 互动：点赞 / 收藏 / 评论 -------------------- */

/** 点赞 / 取消点赞（切换）：返回 { liked, likeCount, collected, collectCount, commentCount } */
export const toggleWorkLike = (workId) => request.post('/work/like', { workId })

/** 收藏 / 取消收藏（切换） */
export const toggleWorkCollect = (workId) => request.post('/work/collect', { workId })

/** 当前作品互动状态与计数（详情页刷新用） */
export const getWorkInteraction = (workId) => request.post('/work/state', { workId })

/** 评论分页：{ workId, pageNum, pageSize }，只返回正常状态评论 */
export const getWorkCommentPage = (params) => request.post('/work/comment/page', params)

/** 发表评论：{ workId, content, parentId? } */
export const addWorkComment = (data) => request.post('/work/comment/add', data)

/** 删除自己的评论 */
export const deleteWorkComment = (id) => request.post('/work/comment/delete', { id })

/**
 * 上传素材
 * kind=video（mp4/mov，≤60s、≤200MB）| image（jpg/jpeg/png/webp，≤10MB）
 * 大文件上传必须关掉 20s 默认超时，否则手机网络下必超时
 */
export const uploadWorkFile = (file, kind, onProgress) => {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('kind', kind)
  return request.post('/work/upload', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 0,
    onUploadProgress: (e) => {
      if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100))
    }
  })
}

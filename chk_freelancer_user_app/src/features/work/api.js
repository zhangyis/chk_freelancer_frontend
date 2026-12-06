import request from '@/utils/request'

/** 发布页选项与上限（作品类型、画风候选、视频/图片/文案限制），无入参 */
export const getWorkOptions = () => request.post('/work/options')

/** 我的作品分页（POST body）：{ pageNum, pageSize, workType, status } */
export const getWorkPage = (params) => request.post('/work/page', params)

/** 作品详情：含素材列表与剧本文案正文 */
export const getWorkDetail = (id) => request.get(`/work/detail/${id}`)

/** 新建作品 */
export const createWork = (data) => request.post('/work/create', data)

/** 编辑作品（素材整体覆盖，编辑后重新进入待审核） */
export const updateWork = (data) => request.post('/work/update', data)

/** 删除作品（逻辑删除） */
export const deleteWork = (id) => request.post('/work/delete', { id })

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

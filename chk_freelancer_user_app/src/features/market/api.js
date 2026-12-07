import request from '@/utils/request'

/**
 * C 端 · 我的整包（PKG1）
 * 发布选项 / 列表 / 详情 / 保存 / 提交审核 / 下架 一律 POST（SOP §3.7）。
 */

/** 发布选项与统计：题材/画风/交付类型/状态字典 + 各状态数量 + 累计销量与收入 */
export const getPackageOptions = () => request.post('/package/options')

/** 我的整包分页：{ pageNum, pageSize, status, keyword } */
export const getPackagePage = (params) => request.post('/package/page', params)

/** 我的整包详情（编辑回显）：{ id } */
export const getPackageDetail = (id) => request.post('/package/detail', { id })

/** 保存（新建/编辑）：draft=true 存草稿，false 直接提交审核 */
export const savePackage = (data) => request.post('/package/save', data)

/** 提交审核：{ id } */
export const submitPackage = (id) => request.post('/package/submit', { id })

/** 下架：{ id } */
export const offlinePackage = (id) => request.post('/package/offline', { id })

/**
 * 上传素材（复用 C 端作品素材存储：封面=image，样片=video/image）
 * 大文件必须关掉默认 20s 超时，否则手机网络下必超时
 */
export const uploadPackageFile = (file, kind, onProgress) => {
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

/** 展示状态 → tag 文案与颜色（与后端 displayStatus 一一对应） */
export const STATUS_META = {
  DRAFT: { text: '草稿', color: '#8a8f99', bg: 'rgba(138,143,153,.12)' },
  PENDING: { text: '待审核', color: '#d98a00', bg: 'rgba(217,138,0,.12)' },
  ON: { text: '在售', color: '#12a15c', bg: 'rgba(18,161,92,.12)' },
  SOLD_OUT: { text: '已售完', color: '#c0392b', bg: 'rgba(192,57,43,.12)' },
  OFF: { text: '已下架', color: '#8a8f99', bg: 'rgba(138,143,153,.12)' },
  REJECTED: { text: '已驳回', color: '#c0392b', bg: 'rgba(192,57,43,.12)' }
}

export const money = (v) => `¥${Number(v || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

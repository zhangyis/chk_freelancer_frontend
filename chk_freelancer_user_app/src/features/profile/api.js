import request from '@/utils/request'

/** 我的资料：含只读字段（等级/评分/认证）与题材白名单 options */
export const getProfileInfo = () => request.get('/profile/info')

/** 更新资料：{ nickname, styleTags, intro }；styleTags 缺省=不修改，空数组=清空 */
export const updateProfile = (data) => request.post('/profile/update', data)

/** 上传头像：multipart 图片（jpg/png/webp，≤2MB），返回 { avatarUrl } */
export const uploadAvatar = (file) => {
  const fd = new FormData()
  fd.append('file', file)
  return request.post('/profile/avatar', fd, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

/**
 * JWT 过期判断（只读 payload，不做签名校验——签名由服务端负责）。
 *
 * 用途：admin 路由守卫在「token 存在但已过期」时直接跳登录页，
 * 避免带着过期 token 进入业务页、页面再逐接口 401（表现为白屏 + 一串错误文案）。
 */

/** base64url 解码（兼容 -/_ 与缺失 padding） */
function decodeBase64Url(input) {
  const b64 = String(input).replace(/-/g, '+').replace(/_/g, '/')
  const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : ''
  const binary = atob(b64 + pad)
  // atob 得到的是 latin1 二进制串，按 UTF-8 还原（payload 里可能有中文/emoji）
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder('utf-8').decode(bytes)
}

/**
 * 取 exp（秒级时间戳）。
 * 非标准 JWT（如演示模式下的任意字符串）返回 null，交给后端 401 兜底，避免误判把用户挡在门外。
 */
export function getJwtExp(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const payload = JSON.parse(decodeBase64Url(parts[1]))
    const exp = Number(payload?.exp)
    return Number.isFinite(exp) && exp > 0 ? exp : null
  } catch (e) {
    return null
  }
}

/** 是否已过期（skewSeconds 为提前量，默认 0） */
export function isTokenExpired(token, skewSeconds = 0) {
  const exp = getJwtExp(token)
  if (!exp) return false
  return Date.now() >= (exp - skewSeconds) * 1000
}

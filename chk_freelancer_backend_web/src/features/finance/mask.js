/**
 * 财务页敏感字段展示层脱敏（与 common/security/DesensitizeUtils SEC1 规则对齐）：
 * 邮箱用户名保留前 2 位、域名保留；手机号前 3 后 4；银行账号保留后 4 位。
 * 说明：税号（taxNo）与统一社会信用代码同属企业公开信息，SEC1 明确不脱敏。
 * 发票字段 bankInfo/addressInfo 为「文本 + 账号/电话」混合串，按规则对其中数字段脱敏，
 * 已是脱敏形态（含 *）的片段保持原样，避免二次打码。
 */

export function maskEmail(v) {
  if (!v) return '-'
  const s = String(v)
  const at = s.indexOf('@')
  if (at <= 0) return '***'
  const name = s.slice(0, at)
  const domain = s.slice(at)
  const keep = name.length <= 2 ? name : name.slice(0, 2)
  return keep + '****' + domain
}

/** 手机号（11 位 1[3-9] 开头）保留前 3 后 4 */
export function maskMobileInText(v) {
  if (!v) return '-'
  return String(v).replace(/(1[3-9]\d)\d{4}(\d{4})/g, '$1****$2')
}

/** 银行账号：连续 8~19 位数字保留后 4 位，其余打星；含 * 的已脱敏片段不动 */
export function maskBankInfo(v) {
  if (!v) return '-'
  return String(v).replace(/\d{8,19}/g, (digits) => '*'.repeat(digits.length - 4) + digits.slice(-4))
}

/** 地址与电话文本：手机号脱敏 */
export function maskAddressInfo(v) {
  if (!v) return '-'
  return maskMobileInText(v)
}

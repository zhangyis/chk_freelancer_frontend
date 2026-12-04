/**
 * SEC1 脱敏规则的前端展示层实现（与 common/security/DesensitizeUtils 对齐）：
 * mobile 保留前 3 后 4；证件号保留前 3 后 4（中间打星至 15 位左右）；
 * 银行卡保留后 4 位。creditCode（统一社会信用代码）为企业公开信息，SEC1 明确不脱敏。
 */
export function maskMobile(v) {
  if (!v) return '-'
  const s = String(v)
  if (s.length < 7) return s.slice(0, 2) + '****'
  return s.slice(0, 3) + '****' + s.slice(-4)
}

export function maskIdCard(v) {
  if (!v) return '-'
  const s = String(v)
  if (s.length <= 8) return s.slice(0, 2) + '****'
  return s.slice(0, 3) + '***********' + s.slice(-4)
}

export function maskBankCard(v) {
  if (!v) return '-'
  const s = String(v)
  return '**** **** **** ' + s.slice(-4)
}

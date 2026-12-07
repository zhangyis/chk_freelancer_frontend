import qrcode from 'qrcode-generator'

/**
 * H5 分享工具（O15）
 * <p>
 * 链接统一走 hash 路由：`http://<host>/#/share/work/:id`。
 * 之所以用 hash 而不是 history：微信内置浏览器打开静态托管页面时，history 路径会被服务端
 * 当成真实文件请求（没有 rewrite 就 404 白屏），hash 只在客户端生效，任何静态服务器都能打开。
 */

/** 应用根地址：origin + pathname（去掉 index.html，保留尾部斜杠，与 dev / 静态托管都能拼出正确链接） */
function appBase() {
  const { origin, pathname } = window.location
  let path = pathname || '/'
  path = path.replace(/index\.html$/i, '')
  if (!path.endsWith('/')) path += '/'
  return origin + path
}

/**
 * 生成分享链接
 *
 * @param {'work'|'demand'|'author'} type 分享类型
 * @param {string|number} id 业务 ID
 * @returns {string} 形如 http://host/#/share/work/123
 */
export function shareUrl(type, id) {
  return `${appBase()}#/share/${type}/${id}`
}

/** 生成二维码 SVG（前端生成，不依赖任何外部接口；微信内离线也能显示） */
export function qrSvg(text, cellSize = 6, margin = 2) {
  if (!text) return ''
  // typeNumber=0 → 按内容长度自动选版本；纠错级别 M 在「屏幕扫码」场景下容错与密度较均衡
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  return qr.createSvgTag({ cellSize, margin, scalable: true })
}

/** 复制文本：优先 Clipboard API，微信/老 WebView 回退到临时 textarea + execCommand */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch (e) {
    /* 落到下面的兜底方案 */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:-1000px;left:-1000px;opacity:0;'
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch (e) {
    return false
  }
}

/**
 * 动态设置 H5 分享元信息（O15）
 * <p>
 * 微信内打开的是 SPA，index.html 里的 title/description 是全局的；
 * 落地页拿到数据后要按当前作品/需求改写，否则一屏分享卡全是「辰汇客 · 接单」。
 */
export function setShareMeta(title, description) {
  if (title) document.title = title
  const metas = [
    ['name', 'description'],
    ['property', 'og:title'],
    ['property', 'og:description']
  ]
  metas.forEach(([attr, key]) => {
    const value = key.endsWith('title') ? title : description
    if (!value) return
    let el = document.head.querySelector(`meta[${attr}="${key}"]`)
    if (!el) {
      el = document.createElement('meta')
      el.setAttribute(attr, key)
      document.head.appendChild(el)
    }
    el.setAttribute('content', value)
  })
}

/**
 * 辰汇客·接单 —— 原生壳桥接层（B9）
 *
 * 职责：把 Capacitor 原生能力（状态栏 / 返回键 / 相机相册 / 文件上传 /
 * 微信授权 code）收敛到一处，业务页面只调本模块，不直接 import 插件，
 * 便于 H5 浏览器环境与 App 壳环境共用同一套代码。
 *
 * 设计约束：
 * 1. 所有插件用动态 import + isNative() 守卫，H5 浏览器（5175）下不会因
 *    插件未实现而报错，行为与纯 H5 一致（可继续用 <input type=file>）。
 * 2. 接口一律走 request 实例的相对地址 /api/user，由 vite(5175) 代理到
 *    9903；真机联调用 capacitor.config 的 server.url 指向 dev server，
 *    不硬编码后端 IP。
 * 3. 仅做能力预留，不造假数据：文件上传接口 /file/upload 待后端实现。
 */
import { Capacitor } from '@capacitor/core'
import request from '@/utils/request'

/** 是否运行在原生壳（iOS/Android WebView）内 */
export function isNative() {
  return Capacitor.isNativePlatform()
}

/** 平台标识：'ios' | 'android' | 'web' */
export function getPlatform() {
  return Capacitor.getPlatform()
}

/* ------------------------------ 状态栏 ------------------------------ */
/**
 * 状态栏：浅底深字、不叠加在 WebView 上，配合 viewport-fit=cover 与
 * env(safe-area-inset-top) 让顶部内容不被状态栏遮挡。H5 下空操作。
 */
export async function initStatusBar() {
  if (!isNative()) return
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar')
    await StatusBar.setOverlaysWebView({ overlay: false })
    await StatusBar.setStyle({ style: Style.Light })
    if (getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#ffffff' })
    }
  } catch (e) {
    console.warn('[native] 状态栏初始化跳过：', e?.message)
  }
}

/* ------------------------------ 返回键 ------------------------------ */
const TAB_ROOTS = ['/hall', '/orders', '/works', '/profile', '/login']

/**
 * Android 返回键 / 手势返回。
 * - 非 tab 根页：优先 vue-router 回退，无历史则回大厅；
 * - tab 根页/登录页：退出 App（Capacitor 添加监听后系统默认退出行为被覆盖，
 *   需显式 exitApp）。
 * iOS 无物理返回键， Capacitor 不触发 backButton，本监听自然不生效。
 */
export function registerBackButton(router) {
  if (!isNative()) return
  import('@capacitor/app')
    .then(({ App: CapApp }) => {
      CapApp.addListener('backButton', async ({ canGoBack }) => {
        const path = router.currentRoute.value?.path
        const isRoot = TAB_ROOTS.includes(path)
        if (!isRoot) {
          const hasHistory = canGoBack || !!router.options.history.state?.back
          if (hasHistory) router.back()
          else router.replace('/hall')
          return
        }
        try {
          await CapApp.exitApp()
        } catch (_) {
          /* web 环境无 exitApp，忽略 */
        }
      })
    })
    .catch((e) => console.warn('[native] 返回键监听跳过：', e?.message))
}

/* --------------------------- 相机 / 相册 --------------------------- */
/**
 * 拍照或从相册选图，返回 { webPath, path, format }。
 * resultType=Uri 避免大 base64 撑爆 WebView 内存；大图走本地 uri。
 * @param {'camera'|'gallery'} source 来源
 * @param {number} quality  JPEG 质量 0-100
 */
export async function takePhoto({ source = 'camera', quality = 80 } = {}) {
  if (!isNative()) throw new Error('拍照/相册仅在 App 壳内可用')
  const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera')
  const photo = await Camera.getPhoto({
    quality,
    allowEditing: false,
    resultType: CameraResultType.Uri,
    source: source === 'gallery' ? CameraSource.Photos : CameraSource.Camera,
    correctOrientation: true,
    saveToGallery: false
  })
  return { webPath: photo.webPath, path: photo.path, format: photo.format }
}

/* --------------------------- 文件上传 --------------------------- */
/**
 * 交付作品上传（能力预留）。
 * 后端 user 服务暂未提供 /file/upload，本方法按约定先写好：
 * 把原生 uri / 本地 Blob 组装 FormData，经 request 实例 POST 到
 * /api/user/file/upload（相对路径 → vite 代理 → 9903），token 由拦截器统一带上。
 * 接口就绪后业务页 fill previewUrl = 返回的 url 即可，无需改本方法。
 *
 * @param {string} webPath takePhoto 返回的 webPath，或 blob: / data: url
 * @param {string} filename 上传文件名
 * @returns {Promise<{url: string}>}
 */
export async function uploadDeliverFile(webPath, filename = `deliver-${Date.now()}.jpg`) {
  const resp = await fetch(webPath)
  const blob = await resp.blob()
  const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')
  const form = new FormData()
  form.append('file', blob, filename.endsWith(`.${ext}`) ? filename : `${filename}.${ext}`)
  return request.post('/file/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

/* ------------------------- 微信 SDK 集成位 ------------------------- */
/**
 * 微信授权 code 集成位（对齐 B8 登录页 wechatCode 预留）。
 * 资质/sdk 到位后：App 壳内调起微信开放平台授权，拿到 code 后调用
 * emitWechatCode(code)，已订阅的页面（登录页）即可拿 code 走
 * /auth/wechat/login。H5 环境不接入，保持 B8 的「请在 App 内使用」提示。
 */
let wechatCodeSubscriber = null

export function subscribeWechatCode(handler) {
  wechatCodeSubscriber = handler
  return () => {
    if (wechatCodeSubscriber === handler) wechatCodeSubscriber = null
  }
}

export function emitWechatCode(code) {
  if (typeof wechatCodeSubscriber === 'function') wechatCodeSubscriber(code)
  else console.warn('[native] 微信 code 无订阅者，已忽略：', code ? '有值' : '空')
}

// 暴露到 window，便于原生壳授权回调（Universal Link / scheme）直接注入
if (typeof window !== 'undefined') {
  window.__CHK_NATIVE__ = {
    isNative,
    getPlatform,
    emitWechatCode,
    takePhoto,
    uploadDeliverFile
  }
}

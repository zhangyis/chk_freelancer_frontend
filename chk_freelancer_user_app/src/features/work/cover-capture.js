/**
 * 视频封面兜底截帧（U8）
 *
 * 服务端已用 OSS 截帧生成封面（/work/upload 返回 coverUrl）；这里只处理「服务端没截出非空帧」
 * 的情况：在浏览器端用 <video> + canvas 抽 0 / 0.5 / 1.0 秒三帧，做同样的空白检测
 * （亮度方差 + 均值），取到第一张非空帧就返回 JPEG Blob。
 *
 * 阈值与服务端 cfg_work_rule 的 video.cover.blank.* 默认值同口径（50 / 8 / 247）：
 * 前端只做兜底，判定略粗不影响结果 —— 真正落库的封面仍会被后台人工审核看到。
 */

/** 抽样网格边长（与服务端 ImageBlankInspector 一致的量级） */
const SAMPLE_GRID = 32

/** 截帧时间点（秒） */
const SEEK_POINTS = [0, 0.5, 1.0]

/** 空白帧阈值（mirror：video.cover.blank.var.threshold / mean.min / mean.max） */
const BLANK_RULE = { variance: 50, meanMin: 8, meanMax: 247 }

/** canvas 输出宽度（像素，与 video.cover.width 视觉一致，固定 480 足够列表/详情用） */
const COVER_WIDTH = 480

/** 单帧分析超时（毫秒）：移动端某些机型 seeked 事件不触发，超时即跳到下一个时间点 */
const SEEK_TIMEOUT_MS = 1500

const LUMA_R = 0.299
const LUMA_G = 0.587
const LUMA_B = 0.114

/**
 * 从本地视频文件截取一张非空封面
 *
 * @param {File|Blob} file 用户刚选的视频
 * @returns {Promise<Blob|null>} JPEG Blob；全部空白/浏览器不支持则 null
 */
export async function captureVideoCover(file) {
  if (!file || typeof document === 'undefined') return null
  const objectUrl = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.preload = 'auto'
  video.muted = true
  video.playsInline = true
  video.src = objectUrl

  try {
    await once(video, 'loadeddata', SEEK_TIMEOUT_MS * 2)
    const width = COVER_WIDTH
    const height = Math.max(1, Math.round((video.videoHeight / (video.videoWidth || 1)) * width))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    for (const point of SEEK_POINTS) {
      const ok = await seekTo(video, point)
      if (!ok) continue
      try {
        ctx.drawImage(video, 0, 0, width, height)
      } catch (e) {
        // 跨域/解码未完成时 drawImage 会抛，直接放弃这一帧
        continue
      }
      const imageData = ctx.getImageData(0, 0, width, height)
      if (isBlank(imageData)) continue
      return await toBlob(canvas)
    }
    return null
  } catch (e) {
    return null
  } finally {
    video.removeAttribute('src')
    video.load?.()
    URL.revokeObjectURL(objectUrl)
  }
}

/** 跳到指定秒并等 seeked（带超时兜底） */
function seekTo(video, seconds) {
  return new Promise((resolve) => {
    // iOS 对 currentTime=0 可能不触发 seeked，用极小偏移绕开
    const target = seconds === 0 ? 0.01 : seconds
    let settled = false
    const done = (ok) => {
      if (settled) return
      settled = true
      video.removeEventListener('seeked', onSeeked)
      clearTimeout(timer)
      resolve(ok)
    }
    const onSeeked = () => done(true)
    const timer = setTimeout(() => done(false), SEEK_TIMEOUT_MS)
    video.addEventListener('seeked', onSeeked, { once: true })
    try {
      video.currentTime = Math.min(target, (video.duration || target) - 0.01)
    } catch (e) {
      done(false)
    }
  })
}

/** 按抽样网格计算亮度均值/方差，判定是否空白帧 */
function isBlank(imageData) {
  const { data, width, height } = imageData
  const stepX = Math.max(1, Math.floor(width / SAMPLE_GRID))
  const stepY = Math.max(1, Math.floor(height / SAMPLE_GRID))
  let sum = 0
  let squareSum = 0
  let count = 0
  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      const i = (y * width + x) * 4
      const luma = LUMA_R * data[i] + LUMA_G * data[i + 1] + LUMA_B * data[i + 2]
      sum += luma
      squareSum += luma * luma
      count++
    }
  }
  if (!count) return true
  const mean = sum / count
  const variance = Math.max(0, squareSum / count - mean * mean)
  return variance < BLANK_RULE.variance || mean < BLANK_RULE.meanMin || mean > BLANK_RULE.meanMax
}

function toBlob(canvas) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.85)
  })
}

function once(target, event, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (fn, arg) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      target.removeEventListener(event, onEvent)
      target.removeEventListener('error', onError)
      fn(arg)
    }
    const onEvent = () => finish(resolve)
    const onError = () => finish(reject, new Error('video load failed'))
    const timer = setTimeout(() => finish(reject, new Error('video load timeout')), timeoutMs)
    target.addEventListener(event, onEvent, { once: true })
    target.addEventListener('error', onError, { once: true })
  })
}

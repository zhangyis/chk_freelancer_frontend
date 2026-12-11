/**
 * 内容类型（DEMA13）—— 图片 / 视频 / 镜头 / 文案
 *
 * 背景：以前全平台只有一个口径「镜头」，按「张」发布的图片需求，订单单元和页面里
 * 仍然写着「镜头进度 / 3 镜」，是错的。现在内容类型由**后端**按「外包模式 + 交付类型 +
 * 素材单位」推导（`ContentTypeEnum`），接口随需求/订单下发 `contentType`、
 * `contentTypeDesc`、`contentUnit`、`progressTitle`。
 *
 * 前端只做两件事：
 * 1. 优先用后端下发的字段；
 * 2. 后端没下发（老接口 / 缓存页 / 演示数据）时，用 `resolveContentType` 走同一套兜底规则，
 *    保证页面绝不会因为缺字段又退回「镜头」。
 *
 * 禁止在业务页面里再写死「镜头 / 镜」这种量词，一律从这里取。
 *
 * @author xc
 */

/** 四种内容类型：编码 / 中文 / 量词 / 进度标题 / 数量标题 */
export const CONTENT_TYPES = {
  IMAGE: { code: 'IMAGE', label: '图片', unit: '张', progressTitle: '图片进度', quantityTitle: '图片数量' },
  VIDEO: { code: 'VIDEO', label: '视频', unit: '条', progressTitle: '视频进度', quantityTitle: '视频数量' },
  SHOT: { code: 'SHOT', label: '镜头', unit: '镜', progressTitle: '镜头进度', quantityTitle: '镜头数量' },
  TEXT: { code: 'TEXT', label: '文案', unit: '篇', progressTitle: '文案进度', quantityTitle: '文案数量' }
}

/** 下拉/筛选用的选项（顺序：图片、视频、镜头、文案） */
export const CONTENT_TYPE_OPTIONS = [
  CONTENT_TYPES.IMAGE,
  CONTENT_TYPES.VIDEO,
  CONTENT_TYPES.SHOT,
  CONTENT_TYPES.TEXT
].map((t) => ({ value: t.code, label: t.label, unit: t.unit }))

/**
 * 按「交付类型」兜底推导，规则与后端 `ContentTypeEnum.fromDeliverType` 逐条一致：
 * IMAGE/SETTING→图片，VIDEO/PACKAGE→视频，STORYBOARD→镜头，SCRIPT/VOICE→文案，其他→图片
 */
export function fromDeliverType(deliverType) {
  switch (deliverType) {
    case 'IMAGE':
    case 'SETTING':
      return 'IMAGE'
    case 'VIDEO':
    case 'PACKAGE':
      return 'VIDEO'
    case 'STORYBOARD':
      return 'SHOT'
    case 'SCRIPT':
    case 'VOICE':
      return 'TEXT'
    default:
      return 'IMAGE'
  }
}

/** 素材单位 → 内容类型（按素材模式）：IMAGE→图片、VIDEO→视频、SHOT→镜头 */
function fromMaterialUnit(unit) {
  switch (unit) {
    case 'IMAGE':
      return 'IMAGE'
    case 'VIDEO':
      return 'VIDEO'
    case 'SHOT':
      return 'SHOT'
    default:
      return null
  }
}

/**
 * 兜底推导（无后端字段时）：与后端 `ContentTypeEnum.derive` 等价
 * 文案类优先；按素材且填了素材单位就看单位；其余按交付类型。
 */
export function deriveContentType({ outsourceMode, deliverType, materialUnit } = {}) {
  if (deliverType === 'SCRIPT' || deliverType === 'VOICE') return 'TEXT'
  const mode = outsourceMode || 'MATERIAL'
  if (mode === 'MATERIAL') {
    const byUnit = fromMaterialUnit(materialUnit)
    if (byUnit) return byUnit
  }
  return fromDeliverType(deliverType)
}

/** 取内容类型编码：优先后端字段，其次兜底推导，最后按图片 */
export function resolveContentType(source) {
  if (!source) return 'IMAGE'
  const code = source.contentType
  if (code && CONTENT_TYPES[code]) return code
  return deriveContentType(source)
}

/** 取类型完整信息对象 */
export function contentTypeInfo(source) {
  return CONTENT_TYPES[resolveContentType(source)]
}

/** 类型中文名：图片 / 视频 / 镜头 / 文案 */
export function contentTypeLabel(source) {
  return contentTypeInfo(source).label
}

/** 量词：张 / 条 / 镜 / 篇 */
export function contentUnit(source) {
  return contentTypeInfo(source).unit
}

/** 进度标题：图片进度 / 视频进度 / 镜头进度 / 文案进度 */
export function progressTitle(source) {
  return contentTypeInfo(source).progressTitle
}

/**
 * 带数量的展示文案：`12 张` / `10 集（按集）`
 * @param {number} count 数量
 * @param {object} source 需求/订单对象
 */
export function quantityLabel(count, source) {
  return `${count == null ? 0 : count} ${contentUnit(source)}`
}

/**
 * 后台菜单
 * 全部菜单项已按原型搭好，除工作台外均指向统一占位页，
 * 等 chk_freelancer_backend 对应接口实现后逐个替换 component 即可。
 */
export const menuRoutes = [
  {
    path: '/dashboard',
    meta: { title: '工作台', icon: 'DataBoard' },
    component: () => import('@/features/dashboard/views/index.vue')
  },
  {
    // O16：经营数据看板（admin 全角色可见，只读）
    path: '/dashboard/overview',
    meta: { title: '数据看板', icon: 'TrendCharts' },
    component: () => import('@/features/dashboard/views/overview.vue')
  },
  {
    // BOSS 2026-12-11：菜单「用户」改为「用户管理」，并排到「审核中心」前面
    meta: { title: '用户管理', icon: 'User' },
    children: [
      // ENH2：用户管理（C 端创作者 / B 端企业，禁用解禁）
      { path: '/user/list', meta: { title: '用户管理', icon: 'UserFilled' }, component: () => import('@/features/user/views/list.vue') },
      { path: '/user/credit', meta: { title: '信誉分管理', icon: 'Medal' }, component: () => import('@/features/credit/views/list.vue') },
      // CR5：企业信用（动态信用分/等级/成长值 + 流水 + 人工调整 + 创作者评价雇主）
      { path: '/user/credit-enterprise', meta: { title: '企业信用', icon: 'Histogram' }, component: () => import('@/features/credit/views/enterprise.vue') },
      // ENH2：黑名单（账号/企业，原因+期限+移除）
      { path: '/user/black', meta: { title: '黑名单', icon: 'CircleClose' }, component: () => import('@/features/blacklist/views/list.vue') }
    ]
  },
  {
    meta: { title: '审核中心', icon: 'Stamp' },
    children: [
      { path: '/audit/subject', meta: { title: '企业入驻', icon: 'OfficeBuilding' }, component: () => import('@/features/enterprise/views/list.vue') },
      { path: '/audit/work', meta: { title: '作品审核', icon: 'Picture' }, component: () => import('@/features/work/views/list.vue') },
      { path: '/audit/package', meta: { title: '整包审核', icon: 'GoodsFilled' }, component: () => import('@/features/package/views/list.vue') },
      { path: '/audit/demand', meta: { title: '需求审核', icon: 'Document' }, component: () => import('@/features/demand/views/list.vue') },
      { path: '/audit/ip', meta: { title: 'IP 授权核验', icon: 'Key' }, component: () => import('@/features/ip/views/list.vue') },
      { path: '/audit/report', meta: { title: '举报处理', icon: 'Warning' }, component: () => import('@/features/report/views/list.vue') },
      { path: '/audit/appeal', meta: { title: '申诉复核', icon: 'ChatDotSquare' }, component: () => import('@/features/report/views/appeal.vue') },
      { path: '/audit/risk', meta: { title: '刷分检测', icon: 'DataAnalysis' }, component: () => import('@/features/risk/views/list.vue') }
    ]
  },
  {
    meta: { title: '交易', icon: 'Tickets' },
    children: [
      { path: '/order', meta: { title: '订单管理', icon: 'Files' }, component: () => import('@/features/order/views/list.vue') },
      { path: '/dispute', meta: { title: '争议中心', icon: 'ChatLineSquare' }, component: () => import('@/features/order/views/dispute.vue') }
    ]
  },
  {
    meta: { title: '财务', icon: 'Money' },
    children: [
      // OPT9：财务对账中心（月度账单 / 流水 / 发票 / 差异 / 导出）
      { path: '/finance/recon', meta: { title: '财务对账', icon: 'Money' }, component: () => import('@/features/finance/views/recon.vue') },
      { path: '/finance/service-fee', meta: { title: '平台服务费', icon: 'Coin' }, component: () => import('@/features/finance/views/service-fee.vue') },
      { path: '/finance/settlement', meta: { title: '结算流水', icon: 'Wallet' }, component: () => import('@/features/finance/views/transaction.vue') },
      { path: '/finance/invoice', meta: { title: '发票列表', icon: 'Tickets' }, component: () => import('@/features/finance/views/invoice.vue') },
      { path: '/finance/tax', meta: { title: '个税申报', icon: 'CreditCard' }, component: () => import('@/features/tax/views/list.vue') }
    ]
  },
  {
    meta: { title: '运营与系统', icon: 'Setting' },
    children: [
      { path: '/ops/style', meta: { title: '画风词库', icon: 'Brush' }, component: () => import('@/features/style/views/list.vue') },
      { path: '/ops/rank', meta: { title: '榜单与活动', icon: 'Trophy' }, component: () => import('@/features/rank/views/list.vue') },
      { path: '/system/config', meta: { title: '系统配置', icon: 'Setting' }, component: () => import('@/features/cfg/views/config.vue') },
      { path: '/system/dict', meta: { title: '数据字典', icon: 'Collection' }, component: () => import('@/features/cfg/views/dict.vue') },
      { path: '/system/notify', meta: { title: '通知模板', icon: 'Bell' }, component: () => import('@/features/cfg/views/notify.vue') },
      { path: '/system/mq', meta: { title: 'MQ 配置', icon: 'Connection' }, component: () => import('@/features/mq/views/config.vue') },
      { path: '/system/mq-message', meta: { title: '消息记录', icon: 'Message' }, component: () => import('@/features/mq/views/message.vue') },
      // ENH2：角色与权限（管理员账号 + 角色权限点）
      { path: '/system/role', meta: { title: '角色与权限', icon: 'Lock' }, component: () => import('@/features/system/views/role.vue') },
      { path: '/system/log', meta: { title: '操作日志', icon: 'Memo' }, component: () => import('@/features/auditlog/views/list.vue') }
    ]
  }
]

/**
 * 详情页等不在侧边菜单展示的路由（挂到登录后布局下，但不进 Sidebar 菜单）。
 */
export const extraRoutes = [
  {
    // U3b 指令里给的作品审核路径；菜单入口是「审核中心 → 作品审核（/audit/work）」，此处为同页别名，避免出现两个同名菜单
    path: '/system/work-audit',
    meta: { title: '作品审核' },
    component: () => import('@/features/work/views/list.vue')
  },
  {
    path: '/audit/subject/detail/:id',
    meta: { title: '企业详情' },
    component: () => import('@/features/enterprise/views/detail.vue')
  },
  {
    path: '/audit/demand/detail/:id',
    meta: { title: '需求详情' },
    component: () => import('@/features/demand/views/detail.vue')
  },
  {
    path: '/order/detail/:id',
    meta: { title: '订单详情' },
    component: () => import('@/features/order/views/detail.vue')
  },
  {
    path: '/dispute/detail/:id',
    meta: { title: '争议详情' },
    component: () => import('@/features/order/views/dispute-detail.vue')
  }
]

export function flatRoutes(list) {
  const result = []
  list.forEach((item) => {
    if (item.component) result.push(item)
    if (item.children) result.push(...flatRoutes(item.children))
  })
  return result
}

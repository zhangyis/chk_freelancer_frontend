/**
 * 菜单与路由配置
 * 侧边栏按 perm 自动过滤：没有权限的分组和菜单项不渲染。
 * hidden: true 的页面不进菜单，只能通过跳转进入（详情页等）。
 */
export const menuRoutes = [
  {
    path: '/dashboard',
    name: 'Dashboard',
    meta: { title: '工作台', icon: 'HomeFilled' },
    component: () => import('@/features/dashboard/views/index.vue')
  },
  {
    meta: { title: '需求管理', icon: 'Document' },
    children: [
      {
        path: '/demand/market',
        name: 'Market',
        meta: { title: '整包市集', icon: 'Goods' },
        component: () => import('@/features/package/views/market.vue')
      },
      {
        path: '/demand/create',
        name: 'DemandCreate',
        meta: { title: '发布需求', icon: 'EditPen', perm: 'demand.publish' },
        component: () => import('@/features/demand/views/create.vue')
      },
      {
        path: '/demand/list',
        name: 'DemandList',
        meta: { title: '我的需求', icon: 'List', perm: 'demand.view' },
        component: () => import('@/features/demand/views/index.vue')
      }
    ]
  },
  {
    meta: { title: '接单与履约', icon: 'Tickets' },
    children: [
      {
        path: '/apply',
        name: 'Apply',
        meta: { title: '接单申请', icon: 'UserFilled', perm: 'quote.view' },
        component: () => import('@/features/apply/views/index.vue')
      },
      {
        path: '/order',
        name: 'Order',
        meta: { title: '订单管理', icon: 'Files', perm: 'order.view' },
        component: () => import('@/features/order/views/index.vue')
      },
      {
        path: '/accept',
        name: 'Accept',
        meta: { title: '逐镜验收', icon: 'View', perm: 'order.accept' },
        component: () => import('@/features/accept/views/index.vue')
      },
      {
        path: '/im',
        name: 'Im',
        meta: { title: '消息', icon: 'ChatDotRound', perm: 'im.use' },
        component: () => import('@/features/im/views/index.vue')
      }
    ]
  },
  {
    meta: { title: '售后与档案', icon: 'FolderOpened' },
    children: [
      {
        path: '/dispute',
        name: 'Dispute',
        meta: { title: '争议处理', icon: 'Warning', perm: 'dispute.create' },
        component: () => import('@/features/dispute/views/index.vue')
      },
      {
        path: '/archive',
        name: 'Archive',
        meta: { title: '项目档案', icon: 'Folder', perm: 'archive.view' },
        component: () => import('@/features/archive/views/index.vue')
      }
    ]
  },
  {
    meta: { title: '企业中心', icon: 'OfficeBuilding' },
    children: [
      {
        path: '/enterprise',
        name: 'Enterprise',
        meta: { title: '企业资料', icon: 'Postcard' },
        component: () => import('@/features/enterprise/views/index.vue')
      },
      {
        // CR5：我的信用（动态信用分/等级/成长值 + 涨跌明细 + 收到的评价与回复）
        path: '/enterprise/credit',
        name: 'EnterpriseCredit',
        meta: { title: '我的信用', icon: 'Medal' },
        component: () => import('@/features/credit/views/index.vue')
      },
      {
        // OPT6：成员管理（邀请/停用/移除/详情），权限点 member.manage
        path: '/enterprise/members',
        name: 'EnterpriseMembers',
        meta: { title: '成员管理', icon: 'User', perm: 'member.manage' },
        component: () => import('@/features/enterprise/views/members.vue')
      },
      {
        // OPT6：角色与权限点自定义，权限点 role.manage
        path: '/enterprise/roles',
        name: 'EnterpriseRoles',
        meta: { title: '角色权限', icon: 'Lock', perm: 'role.manage' },
        component: () => import('@/features/enterprise/views/roles.vue')
      },
      {
        path: '/finance',
        name: 'Finance',
        meta: { title: '财务对账', icon: 'Money', perm: 'finance.view' },
        component: () => import('@/features/finance/views/index.vue')
      }
    ]
  }
]

/** 不进菜单的页面 */
export const hiddenRoutes = [
  {
    path: '/demand/detail/:id',
    name: 'DemandDetail',
    meta: { title: '需求详情' },
    component: () => import('@/features/demand/views/detail.vue')
  },
  {
    path: '/order/detail/:id',
    name: 'OrderDetail',
    meta: { title: '订单详情' },
    component: () => import('@/features/order/views/detail.vue')
  },
  {
    path: '/accept/:orderId',
    name: 'AcceptPanel',
    meta: { title: '逐镜验收' },
    component: () => import('@/features/accept/views/index.vue')
  },
  {
    // O7：消息中心（顶栏铃铛进入，不进菜单）
    path: '/notification',
    name: 'Notification',
    meta: { title: '消息中心' },
    component: () => import('@/features/notification/views/index.vue')
  }
]

/** 把菜单树拍平成路由（只取有 component 的叶子） */
export function flatRoutes(list) {
  const result = []
  list.forEach((item) => {
    if (item.component) {
      result.push(item)
    }
    if (item.children) {
      result.push(...flatRoutes(item.children))
    }
  })
  return result
}

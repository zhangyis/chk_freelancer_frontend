<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">{{ route.meta?.title || '待实现' }}</div>
        <div class="sub">{{ info.desc }}</div>
      </div>
    </div>

    <div class="page-card">
      <el-result icon="info" :title="`${route.meta?.title || '该模块'}尚未接入`">
        <template #sub-title>
          <div class="tip">
            <p>前端骨架已就绪，等待 <b>chk_freelancer_backend</b> 提供接口：</p>
            <p class="mono">{{ info.api }}</p>
            <p>实现后把本页替换为真实列表即可，菜单、路由、布局都不用改。</p>
          </div>
        </template>
      </el-result>

      <el-divider content-position="left">该模块在需求文档里的要点</el-divider>
      <ul class="points">
        <li v-for="(p, i) in info.points" :key="i">{{ p }}</li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

/**
 * 每个模块说明它对应哪些接口、要满足什么规则，
 * 让后续接接口的人不用回翻文档。
 */
const MODULES = {
  '/audit/subject': {
    api: 'GET /api/admin/enterprise/page  POST /api/admin/enterprise/{id}/audit',
    desc: '企业主体审核：工商四要素核验、对公打款验证、关联主体识别',
    points: [
      '审核通过后企业才能发布需求、对公付款、开专票',
      '关键工商信息（信用代码 / 法人）变更后需重新审核',
      '审核记录要留痕：谁在什么时候把状态从 A 改到 B'
    ]
  },
  '/audit/work': {
    api: 'GET /api/admin/work/page  POST /api/admin/work/{id}/audit',
    desc: '作品审核：内容安全、版权、AI 痕迹',
    points: ['作品是创作者接单的门面，审核不通过要给明确原因', '同一作品被多次举报需自动下架待复核']
  },
  '/audit/demand': {
    api: 'GET /api/admin/demand/page  POST /api/admin/demand/{id}/audit',
    desc: '需求审核：敏感词、联系方式拦截、IP 授权有效性',
    points: ['改编类需求必须有 IP 授权，否则驳回', '需求审核不阻塞已发布需求的正常履约']
  },
  '/audit/ip': {
    api: 'GET /api/admin/ip/page',
    desc: 'IP 授权核验：原著授权书、授权范围、有效期',
    points: ['授权范围要覆盖平台实际使用场景', '过期授权需提醒需求方续期']
  },
  '/audit/report': {
    api: 'GET /api/admin/report/page',
    desc: '举报处理：抄袭、盗图、违规内容',
    points: ['举报成立按质量欺诈处理，扣信用分并限流', '同一创作者多次被举报需人工复核']
  },
  '/order': {
    api: 'GET /api/admin/order/page  GET /api/admin/order/{id}',
    desc: '订单管理：全平台订单查询、人工干预、异常订单处理',
    points: ['平台不主动干预履约，只在争议或超期时介入', '所有人工干预都要写订单日志']
  },
  '/dispute': {
    api: 'GET /api/admin/dispute/page  POST /api/admin/dispute/{id}/mediate',
    desc: '争议中心：三阶段处理（协商 → 调解 → 仲裁）',
    points: [
      '第一阶段由双方自行沟通 48h，平台不提前介入',
      '调解以需求单约定、一致性基准、逐镜批注、IM 记录为依据',
      '裁决即执行，结果影响双方信用分'
    ]
  },
  '/finance/settle': {
    api: 'GET /api/admin/settlement/page  POST /api/admin/settlement/{id}/confirm',
    desc: '结算审核：按交付单元逐笔结算，含代扣个税',
    points: ['免佣期服务费恒为 0，只代扣个税', '结算金额 = 单元金额 − 服务费 − 个税']
  },
  '/finance/withdraw': {
    api: 'GET /api/admin/withdraw/page  POST /api/admin/withdraw/{id}/review',
    desc: '提现审核：首次提现与大额提现需人工复核',
    points: ['资金动作必须双人复核，单人无法完成打款', '复核记录要能追溯到具体操作人']
  },
  '/finance/refund': {
    api: 'GET /api/admin/refund/page  POST /api/admin/refund/{id}/approve',
    desc: '退款审批：按责任归属走退款矩阵',
    points: ['质量问题按问题单元退款', '逾期未交付，未交付单元全额退', '抄袭侵权全额退并封禁']
  },
  '/finance/tax': {
    api: 'GET /api/admin/tax/page',
    desc: '个税申报：劳务报酬代扣明细与完税凭证',
    points: ['申报口径以财务确认的税务方案为准', '创作者可在 C 端下载完税凭证']
  },
  '/user/list': {
    api: 'GET /api/admin/user/page',
    desc: '用户管理：需求方与接单方账号、信誉、封禁',
    points: ['封禁要区分临时限流与永久封禁', '信誉分变动全部走流水表']
  },
  '/user/black': {
    api: 'GET /api/admin/blacklist/page',
    desc: '黑名单：恶意退款、抄袭、骚扰',
    points: ['黑名单用户不能再发需求或接单', '解封需二次审核']
  },
  '/ops/style': {
    api: 'GET /api/admin/dict/page',
    desc: '画风词库：画风、题材、平台的字典维护',
    points: ['字典变更不影响已生成的订单快照']
  },
  '/ops/rank': {
    api: 'GET /api/admin/rank/page',
    desc: '榜单与活动：创作者榜单、冷启动补贴活动',
    points: ['榜单口径要防止刷单', '补贴发放走财务审批']
  },
  '/system/role': {
    api: 'GET /api/admin/role/page  PUT /api/admin/role/{id}/perms',
    desc: '角色与权限矩阵：后台 RBAC',
    points: ['资金类权限单独成组，默认不授予客服', '权限变更需记录操作日志']
  },
  '/system/log': {
    api: 'GET /api/admin/log/page',
    desc: '操作日志：后台所有写操作留痕',
    points: ['日志不可删除，只可归档', '按操作人、模块、时间检索']
  }
}

const info = computed(() => {
  return MODULES[route.path] || { api: '待定', desc: '该模块尚未实现', points: [] }
})
</script>

<style scoped lang="scss">
.tip {
  font-size: 12.5px;
  color: #6b7280;
  line-height: 1.9;

  .mono {
    color: #2563eb;
    background: #f2f6ff;
    border-radius: 4px;
    padding: 3px 8px;
    display: inline-block;
    font-size: 11.5px;
  }
}

.points {
  margin: 0;
  padding-left: 18px;
  font-size: 12.5px;
  line-height: 2;
  color: #4b5162;
}
</style>

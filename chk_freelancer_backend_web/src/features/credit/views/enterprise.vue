<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">企业信用</div>
        <div class="sub">
          动态信用 = 资质认证 + 真实交易 + 口碑评价｜初始 {{ rules.initScore ?? 100 }} 分，
          A+ ≥ {{ rules.levelApMin ?? 95 }}、A ≥ {{ rules.levelAMin ?? 85 }}、B ≥ {{ rules.levelBMin ?? 70 }}、C ≥
          {{ rules.levelCMin ?? 50 }}、其余 D｜分数 0-100 兜底，等级由分数派生，成长值只增不减
        </div>
        <div class="sub tip">
          分数唯一真源 dem_enterprise.credit_score，每次变动写一条流水（dem_enterprise_credit_log）；算分失败只记日志，不影响订单/评价主流程
        </div>
      </div>
      <div class="head-actions">
        <el-button :loading="loading" @click="loadCurrent">刷新</el-button>
        <el-button @click="openRules">查看规则</el-button>
      </div>
    </div>

    <div class="page-card">
      <el-tabs v-model="tab" @tab-change="onTabChange">
        <!-- ============================================ 企业信用列表 -->
        <el-tab-pane label="企业信用" name="enterprise">
          <el-form inline class="filter">
            <el-form-item label="关键字">
              <el-input
                v-model="query.keyword"
                placeholder="企业名称 / 简称 / 信用代码"
                clearable
                style="width: 250px"
                @keyup.enter="searchEnterprise(1)"
                @clear="searchEnterprise(1)"
              />
            </el-form-item>
            <el-form-item label="等级">
              <el-select v-model="query.level" placeholder="全部" clearable style="width: 120px" @change="searchEnterprise(1)">
                <el-option v-for="o in levelOptions" :key="o.code" :label="o.text" :value="o.code" />
              </el-select>
            </el-form-item>
            <el-form-item label="状态">
              <el-select v-model="query.status" placeholder="全部" clearable style="width: 150px" @change="searchEnterprise(1)">
                <el-option v-for="o in ENT_STATUS_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="分数">
              <el-input-number v-model="query.minScore" :min="0" :max="100" :controls="false" placeholder="下限" style="width: 88px" />
              <span class="range-dash">–</span>
              <el-input-number v-model="query.maxScore" :min="0" :max="100" :controls="false" placeholder="上限" style="width: 88px" />
            </el-form-item>
            <el-form-item label="风险">
              <el-switch v-model="query.riskOnly" active-text="只看 C 级及以下" @change="searchEnterprise(1)" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="searchEnterprise(1)">查询</el-button>
              <el-button @click="resetEnterprise">重置</el-button>
            </el-form-item>
          </el-form>

          <el-result v-if="missed" icon="info" title="接口待实现">
            <template #sub-title>backend 9902 未响应 /api/backend/ops/credit/enterprise/page，请确认服务已启动。</template>
          </el-result>

          <template v-else>
            <el-table v-loading="loading" :data="rows" border stripe>
              <el-table-column label="企业" min-width="200" show-overflow-tooltip>
                <template #default="{ row }">
                  <el-link type="primary" @click="openDetail(row)">{{ row.entName || '-' }}</el-link>
                  <div v-if="row.shortName" class="sub-text">{{ row.shortName }}</div>
                </template>
              </el-table-column>
              <el-table-column label="信用分" width="150">
                <template #default="{ row }">
                  <div class="score-cell">
                    <b class="score-num">{{ row.creditScore ?? '-' }}</b>
                    <el-progress
                      :percentage="Number(row.creditScore) || 0"
                      :stroke-width="5"
                      :show-text="false"
                      :color="scoreColor(row.creditScore)"
                      class="score-bar"
                    />
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="等级" width="90" align="center">
                <template #default="{ row }">
                  <el-tag :type="LEVEL_TAG[row.level] || 'info'" effect="dark" round>{{ row.levelText || row.level || '-' }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column label="成长值" width="95" align="right">
                <template #default="{ row }">
                  <span class="mono">{{ row.growthValue ?? 0 }}</span>
                </template>
              </el-table-column>
              <el-table-column label="近 30 天变动" width="150">
                <template #default="{ row }">
                  <div>
                    <span :class="deltaClass(row.change30d)">{{ deltaText(row.change30d) }}</span>
                    <span class="sub-text"> / {{ row.changeCount30d ?? 0 }} 笔</span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="风险" width="100" align="center">
                <template #default="{ row }">
                  <el-tag :type="RISK_TAG[row.riskTag] || 'info'" effect="plain" size="small">
                    {{ row.riskText || RISK_TEXT[row.riskTag] || '-' }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="主体状态" width="110">
                <template #default="{ row }">
                  <el-tag :type="ENT_STATUS_TAG[row.status] || 'info'" effect="plain" size="small">
                    {{ row.statusText || row.status || '-' }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="联系人" width="150">
                <template #default="{ row }">
                  <div>{{ row.contactName || '-' }}</div>
                  <div class="sub-text">{{ row.contactMobile || '-' }}</div>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="150" fixed="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click="openDetail(row)">详情</el-button>
                  <el-button link type="primary" @click="openAdjust(row)">调整</el-button>
                </template>
              </el-table-column>
            </el-table>

            <div class="pager">
              <el-pagination
                v-model:current-page="query.pageNum"
                v-model:page-size="query.pageSize"
                :total="total"
                :page-sizes="[10, 20, 50]"
                layout="total, sizes, prev, pager, next, jumper"
                @current-change="loadEnterprise"
                @size-change="searchEnterprise(1)"
              />
            </div>
          </template>
        </el-tab-pane>

        <!-- ============================================ 变动明细 -->
        <el-tab-pane label="变动明细" name="log">
          <el-form inline class="filter">
            <el-form-item label="企业 ID">
              <el-input v-model="logQuery.enterpriseId" placeholder="dem_enterprise.id" clearable style="width: 180px" @keyup.enter="searchLog(1)" />
            </el-form-item>
            <el-form-item label="来源">
              <el-select v-model="logQuery.source" placeholder="全部" clearable style="width: 160px" @change="searchLog(1)">
                <el-option v-for="o in sourceOptions" :key="o.code" :label="o.text" :value="o.code" />
              </el-select>
            </el-form-item>
            <el-form-item label="时间">
              <el-date-picker
                v-model="logRange"
                type="daterange"
                value-format="YYYY-MM-DD"
                start-placeholder="开始"
                end-placeholder="结束"
                style="width: 240px"
                @change="searchLog(1)"
              />
            </el-form-item>
            <el-form-item label="关键字">
              <el-input v-model="logQuery.keyword" placeholder="原因 / 操作人" clearable style="width: 180px" @keyup.enter="searchLog(1)" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="searchLog(1)">查询</el-button>
              <el-button @click="resetLog">重置</el-button>
            </el-form-item>
          </el-form>

          <el-table v-loading="logLoading" :data="logRows" border stripe>
            <el-table-column label="发生时间" width="165">
              <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
            </el-table-column>
            <el-table-column label="企业" min-width="170" show-overflow-tooltip>
              <template #default="{ row }">
                <el-link type="primary" @click="openDetail({ id: row.enterpriseId })">
                  {{ row.enterpriseName || row.enterpriseId }}
                </el-link>
              </template>
            </el-table-column>
            <el-table-column label="来源" width="130">
              <template #default="{ row }">{{ row.sourceText || row.source }}</template>
            </el-table-column>
            <el-table-column label="分数变动" width="150" align="center">
              <template #default="{ row }">
                <span :class="deltaClass(row.delta)">{{ deltaText(row.delta) }}</span>
                <span class="sub-text"> （{{ row.scoreBefore }} → {{ row.scoreAfter }}）</span>
              </template>
            </el-table-column>
            <el-table-column label="成长值" width="130" align="center">
              <template #default="{ row }">
                <span :class="deltaClass(row.growthDelta)">{{ deltaText(row.growthDelta) }}</span>
                <span class="sub-text"> （{{ row.growthAfter }}）</span>
              </template>
            </el-table-column>
            <el-table-column label="原因 / 备注" min-width="220" show-overflow-tooltip>
              <template #default="{ row }">{{ row.reason || '-' }}</template>
            </el-table-column>
            <el-table-column label="操作人" width="130">
              <template #default="{ row }">{{ row.operatorName || '-' }}</template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination
              v-model:current-page="logQuery.pageNum"
              v-model:page-size="logQuery.pageSize"
              :total="logTotal"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next, jumper"
              @current-change="loadLog"
              @size-change="searchLog(1)"
            />
          </div>
        </el-tab-pane>

        <!-- ============================================ 创作者评价 -->
        <el-tab-pane label="创作者评价" name="review">
          <el-form inline class="filter">
            <el-form-item label="企业 ID">
              <el-input v-model="reviewQuery.enterpriseId" placeholder="dem_enterprise.id" clearable style="width: 180px" @keyup.enter="searchReview(1)" />
            </el-form-item>
            <el-form-item label="总分">
              <el-input-number v-model="reviewQuery.minScore" :min="1" :max="5" :controls="false" placeholder="下限" style="width: 80px" />
              <span class="range-dash">–</span>
              <el-input-number v-model="reviewQuery.maxScore" :min="1" :max="5" :controls="false" placeholder="上限" style="width: 80px" />
            </el-form-item>
            <el-form-item label="回复">
              <el-switch v-model="reviewQuery.unreplied" active-text="只看未回复" @change="searchReview(1)" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="searchReview(1)">查询</el-button>
              <el-button @click="resetReview">重置</el-button>
            </el-form-item>
          </el-form>

          <el-alert type="info" :closable="false" show-icon class="mb10">
            <template #title>
              创作者对雇主的五维评价（需求清晰 / 验收公正 / 沟通 / 付款及时 / 配合度），只读；企业可在需求方「我的信用」中回复
            </template>
          </el-alert>

          <el-table v-loading="reviewLoading" :data="reviewRows" border stripe>
            <el-table-column label="评价时间" width="165">
              <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
            </el-table-column>
            <el-table-column label="企业" min-width="150" show-overflow-tooltip>
              <template #default="{ row }">
                <el-link type="primary" @click="openDetail({ id: row.enterpriseId })">
                  {{ row.enterpriseName || row.enterpriseId }}
                </el-link>
              </template>
            </el-table-column>
            <el-table-column label="创作者" width="120">
              <template #default="{ row }">{{ row.creatorName || '-' }}</template>
            </el-table-column>
            <el-table-column label="五维" min-width="230">
              <template #default="{ row }">
                <div class="dim-line">需求清晰 {{ row.scoreClarity }} · 验收公正 {{ row.scoreJustice }} · 沟通 {{ row.scoreComm }}</div>
                <div class="dim-line">付款及时 {{ row.scorePayment }} · 配合度 {{ row.scoreCooperation }}</div>
              </template>
            </el-table-column>
            <el-table-column label="总分" width="90" align="center">
              <template #default="{ row }">
                <b class="total-score">{{ row.totalScore ?? '-' }}</b>
              </template>
            </el-table-column>
            <el-table-column label="标签 / 内容" min-width="240" show-overflow-tooltip>
              <template #default="{ row }">
                <div v-if="row.tags" class="tag-line">{{ row.tags }}</div>
                <div class="sub-text">{{ row.content || '（未填写文字）' }}</div>
              </template>
            </el-table-column>
            <el-table-column label="企业回复" min-width="180" show-overflow-tooltip>
              <template #default="{ row }">
                <span v-if="row.reply">{{ row.reply }}</span>
                <el-tag v-else size="small" type="warning" effect="plain">未回复</el-tag>
              </template>
            </el-table-column>
          </el-table>

          <div class="pager">
            <el-pagination
              v-model:current-page="reviewQuery.pageNum"
              v-model:page-size="reviewQuery.pageSize"
              :total="reviewTotal"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next, jumper"
              @current-change="loadReview"
              @size-change="searchReview(1)"
            />
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- ============================================ 详情抽屉 -->
    <el-drawer v-model="detailVisible" title="企业信用详情" size="760px" :destroy-on-close="true">
      <div v-loading="detailLoading" class="drawer-body">
        <template v-if="detail">
          <div class="d-head">
            <div>
              <div class="d-name">{{ detail.entName }}</div>
              <div class="sub-text">{{ detail.shortName || '-' }} · 企业 ID {{ detail.id }}</div>
            </div>
            <div class="d-score">
              <el-tag :type="LEVEL_TAG[detail.level] || 'info'" effect="dark" round size="large">{{ detail.levelText || detail.level }}</el-tag>
              <b class="d-score-num">{{ detail.creditScore }}</b>
              <span class="d-score-unit">分</span>
            </div>
          </div>

          <div class="d-metrics">
            <div class="dm">
              <span class="dm-k">成长值</span>
              <b class="dm-v">{{ detail.growthValue ?? 0 }}</b>
            </div>
            <div class="dm">
              <span class="dm-k">近 30 天变动</span>
              <b class="dm-v" :class="deltaClass(detail.change30d)">{{ deltaText(detail.change30d) }}</b>
            </div>
            <div class="dm">
              <span class="dm-k">变动笔数</span>
              <b class="dm-v">{{ detail.changeCount30d ?? 0 }}</b>
            </div>
            <div class="dm">
              <span class="dm-k">风险</span>
              <el-tag :type="RISK_TAG[detail.riskTag] || 'info'" effect="plain" size="small">
                {{ detail.riskText || RISK_TEXT[detail.riskTag] || '-' }}
              </el-tag>
            </div>
          </div>

          <el-descriptions :column="2" border size="small" class="mb14">
            <el-descriptions-item label="主体类型">{{ detail.entType === 'PERSONAL' ? '个人' : '企业' }}</el-descriptions-item>
            <el-descriptions-item label="主体状态">
              <el-tag :type="ENT_STATUS_TAG[detail.status] || 'info'" effect="plain" size="small">
                {{ detail.statusText || detail.status }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="统一社会信用代码">{{ detail.creditCode || '—' }}</el-descriptions-item>
            <el-descriptions-item label="法定代表人">{{ detail.legalPerson || '—' }}</el-descriptions-item>
            <el-descriptions-item label="联系人">{{ detail.contactName || '—' }}</el-descriptions-item>
            <el-descriptions-item label="联系电话">{{ detail.contactMobile || '—' }}</el-descriptions-item>
            <el-descriptions-item label="认证通过时间" :span="2">{{ datetime(detail.verifyTime) }}</el-descriptions-item>
          </el-descriptions>

          <div class="d-sec-title">近 30 天来源统计</div>
          <div v-if="(detail.sourceStats || []).length" class="stat-list">
            <div v-for="s in detail.sourceStats" :key="s.source" class="stat-item">
              <span class="si-name">{{ s.sourceText || s.source }}</span>
              <span class="si-count">{{ s.count }} 笔</span>
              <span :class="deltaClass(s.delta)">{{ deltaText(s.delta) }}</span>
            </div>
          </div>
          <div v-else class="empty-line">近 30 天无信用变动</div>

          <div class="d-sec-title">最近 20 条流水</div>
          <el-table :data="detail.recentLogs || []" border size="small">
            <el-table-column label="时间" width="150">
              <template #default="{ row }">{{ datetime(row.createdTime) }}</template>
            </el-table-column>
            <el-table-column label="来源" width="110">
              <template #default="{ row }">{{ row.sourceText || row.source }}</template>
            </el-table-column>
            <el-table-column label="分数" width="120" align="center">
              <template #default="{ row }">
                <span :class="deltaClass(row.delta)">{{ deltaText(row.delta) }}</span>
                <span class="sub-text gap-l">{{ row.scoreBefore }}→{{ row.scoreAfter }}</span>
              </template>
            </el-table-column>
            <el-table-column label="成长值" width="100" align="center">
              <template #default="{ row }">
                <span :class="deltaClass(row.growthDelta)">{{ deltaText(row.growthDelta) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="原因" min-width="180" show-overflow-tooltip>
              <template #default="{ row }">{{ row.reason || '-' }}</template>
            </el-table-column>
          </el-table>
        </template>
      </div>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
        <el-button type="primary" :disabled="!detail" @click="openAdjust(detail)">人工调整</el-button>
      </template>
    </el-drawer>

    <!-- ============================================ 规则对话框 -->
    <el-dialog v-model="rulesVisible" title="企业信用规则" width="760px">
      <div class="rules-head">
        初始分 <b>{{ rules.initScore }}</b> · 区间 {{ rules.minScore }} ~ {{ rules.maxScore }} 分 · 等级阈值 A+
        {{ rules.levelApMin }} / A {{ rules.levelAMin }} / B {{ rules.levelBMin }} / C {{ rules.levelCMin }}
      </div>
      <el-table :data="rules.rules || []" border size="small" max-height="420">
        <el-table-column label="规则键" width="230" prop="ruleKey" />
        <el-table-column label="取值" width="100" prop="ruleValue" align="center" />
        <el-table-column label="说明" min-width="300" prop="ruleDesc" show-overflow-tooltip />
        <el-table-column label="可改" width="70" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.editable ? 'success' : 'info'" effect="plain">
              {{ row.editable ? '可改' : '固定' }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button type="primary" @click="rulesVisible = false">知道了</el-button>
      </template>
    </el-dialog>

    <!-- ============================================ 人工调整 -->
    <el-dialog v-model="adjustVisible" title="人工调整信用分 / 成长值" width="560px" :close-on-click-modal="false">
      <el-alert type="warning" :closable="false" show-icon class="mb12">
        <template #title>
          单次信用分调整 ±50 以内、成长值只能加不能减、原因必填；提交后写一条流水并记入操作日志，不可撤回
        </template>
      </el-alert>
      <el-form ref="adjustRef" :model="adjustForm" :rules="adjustRules" label-width="110px">
        <el-form-item label="企业">
          <span class="mono">{{ adjustForm.entName || '-' }}（ID {{ adjustForm.enterpriseId }}）</span>
        </el-form-item>
        <el-form-item label="当前分数">
          <span class="cur-score">{{ adjustForm.currentScore }}</span>
          <span class="sub-text"> 分 · {{ adjustForm.currentLevel }}</span>
        </el-form-item>
        <el-form-item label="分数变动" prop="delta">
          <el-input-number v-model="adjustForm.delta" :min="-50" :max="50" :step="1" controls-position="right" style="width: 150px" />
          <span class="sub-text" style="margin-left: 8px">正数加分、负数扣分，0 表示只加成长值</span>
        </el-form-item>
        <el-form-item label="成长值变动" prop="growthDelta">
          <el-input-number v-model="adjustForm.growthDelta" :min="0" :max="1000" :step="5" controls-position="right" style="width: 150px" />
          <span class="sub-text" style="margin-left: 8px">只增不减</span>
        </el-form-item>
        <el-form-item label="调整来源" prop="source">
          <el-radio-group v-model="adjustForm.source">
            <el-radio v-for="o in ADJUST_SOURCE_OPTIONS" :key="o.value" :label="o.value">{{ o.label }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="adjustForm.source !== 'MANUAL'" label="严重程度">
          <el-switch v-model="adjustForm.serious" active-text="严重（-10）" inactive-text="一般（-5）" />
          <div class="sub-text">仅对争议判责 / 违规处罚生效；分数变动仍以「分数变动」为准</div>
        </el-form-item>
        <el-form-item label="原因" prop="reason">
          <el-input
            v-model="adjustForm.reason"
            type="textarea"
            :rows="3"
            maxlength="300"
            show-word-limit
            placeholder="必填，将写入信用流水与操作日志，供企业与审计查看"
          />
        </el-form-item>
        <el-form-item label="调整后">
          <span class="after-score">{{ previewAfter }}</span>
          <span class="sub-text"> 分 · {{ previewLevel }}</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="adjustVisible = false">取消</el-button>
        <el-button type="primary" :loading="adjusting" @click="submitAdjust">确认调整</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { reactive, ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  pageEnterpriseCredit,
  enterpriseCreditDetail,
  pageCreditLog,
  getCreditRules,
  adjustEnterpriseCredit,
  pageCreditReview,
  LEVEL_TAG,
  RISK_TAG,
  RISK_TEXT,
  ENT_STATUS_OPTIONS,
  ENT_STATUS_TAG,
  ADJUST_SOURCE_OPTIONS,
  deltaClass,
  deltaText
} from '../enterprise-api'
import { datetime } from '@/utils/format'

const tab = ref('enterprise')

/* ---------------------------------------------------------------- 规则与字典 */

const rules = ref({ rules: [], sources: [], levels: [] })
const rulesVisible = ref(false)

const levelOptions = computed(() =>
  (rules.value.levels || []).length
    ? rules.value.levels
    : [
        { code: 'A+', text: 'A+ 卓越' },
        { code: 'A', text: 'A 优秀' },
        { code: 'B', text: 'B 良好' },
        { code: 'C', text: 'C 关注' },
        { code: 'D', text: 'D 风险' }
      ]
)

const sourceOptions = computed(() => rules.value.sources || [])

function openRules() {
  rulesVisible.value = true
}

async function loadRules() {
  try {
    rules.value = (await getCreditRules()) || {}
  } catch (e) {
    // 规则接口失败不阻断列表：等级/来源下拉退回本地兜底
  }
}

/** 等级由分数派生（与后端 EnterpriseCreditLevelEnum 同口径，仅用于展示预览） */
function levelOf(score) {
  const s = Number(score) || 0
  const r = rules.value || {}
  if (s >= (r.levelApMin ?? 95)) return 'A+'
  if (s >= (r.levelAMin ?? 85)) return 'A'
  if (s >= (r.levelBMin ?? 70)) return 'B'
  if (s >= (r.levelCMin ?? 50)) return 'C'
  return 'D'
}

/** 分数条颜色：与等级一致（红涨绿跌不适用，这里是质量色阶） */
function scoreColor(score) {
  const level = levelOf(score)
  if (level === 'A+' || level === 'A') return '#67c23a'
  if (level === 'B') return '#409eff'
  if (level === 'C') return '#e6a23c'
  return '#f56c6c'
}

/* ---------------------------------------------------------------- 企业列表 */

const query = reactive({ pageNum: 1, pageSize: 10, keyword: '', level: '', status: '', riskOnly: false, minScore: null, maxScore: null })
const rows = ref([])
const total = ref(0)
const loading = ref(false)
const missed = ref(false)

async function loadEnterprise() {
  loading.value = true
  try {
    const data = await pageEnterpriseCredit({
      ...query,
      minScore: query.minScore ?? null,
      maxScore: query.maxScore ?? null
    })
    rows.value = data?.list || data?.records || []
    total.value = data?.total || 0
    missed.value = false
  } catch (e) {
    if (e?.response?.status === 404) missed.value = true
  } finally {
    loading.value = false
  }
}

function searchEnterprise(page = 1) {
  query.pageNum = page
  loadEnterprise()
}

function resetEnterprise() {
  Object.assign(query, { pageNum: 1, keyword: '', level: '', status: '', riskOnly: false, minScore: null, maxScore: null })
  loadEnterprise()
}

/* ---------------------------------------------------------------- 变动明细 */

const logQuery = reactive({ pageNum: 1, pageSize: 10, enterpriseId: '', source: '', keyword: '' })
const logRange = ref([])
const logRows = ref([])
const logTotal = ref(0)
const logLoading = ref(false)

async function loadLog() {
  logLoading.value = true
  try {
    const data = await pageCreditLog({
      ...logQuery,
      enterpriseId: logQuery.enterpriseId || null,
      startTime: logRange.value?.[0] || null,
      endTime: logRange.value?.[1] || null
    })
    logRows.value = data?.list || data?.records || []
    logTotal.value = data?.total || 0
  } finally {
    logLoading.value = false
  }
}

function searchLog(page = 1) {
  logQuery.pageNum = page
  loadLog()
}

function resetLog() {
  Object.assign(logQuery, { pageNum: 1, enterpriseId: '', source: '', keyword: '' })
  logRange.value = []
  loadLog()
}

/* ---------------------------------------------------------------- 创作者评价 */

const reviewQuery = reactive({ pageNum: 1, pageSize: 10, enterpriseId: '', minScore: null, maxScore: null, unreplied: false })
const reviewRows = ref([])
const reviewTotal = ref(0)
const reviewLoading = ref(false)

async function loadReview() {
  reviewLoading.value = true
  try {
    const data = await pageCreditReview({
      ...reviewQuery,
      enterpriseId: reviewQuery.enterpriseId || null,
      minScore: reviewQuery.minScore ?? null,
      maxScore: reviewQuery.maxScore ?? null
    })
    reviewRows.value = data?.list || data?.records || []
    reviewTotal.value = data?.total || 0
  } finally {
    reviewLoading.value = false
  }
}

function searchReview(page = 1) {
  reviewQuery.pageNum = page
  loadReview()
}

function resetReview() {
  Object.assign(reviewQuery, { pageNum: 1, enterpriseId: '', minScore: null, maxScore: null, unreplied: false })
  loadReview()
}

/* ---------------------------------------------------------------- 详情抽屉 */

const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref(null)

async function openDetail(row) {
  detailVisible.value = true
  detailLoading.value = true
  detail.value = null
  try {
    detail.value = await enterpriseCreditDetail(row.id)
  } catch (e) {
    detailVisible.value = false
  } finally {
    detailLoading.value = false
  }
}

/* ---------------------------------------------------------------- 人工调整 */

const adjustVisible = ref(false)
const adjusting = ref(false)
const adjustRef = ref(null)
const adjustForm = reactive({
  enterpriseId: null,
  entName: '',
  currentScore: 100,
  currentLevel: 'A+',
  delta: 0,
  growthDelta: 0,
  source: 'MANUAL',
  serious: false,
  reason: ''
})

const adjustRules = {
  delta: [
    {
      validator: (rule, value, callback) => {
        const d = Number(value) || 0
        const g = Number(adjustForm.growthDelta) || 0
        if (d === 0 && g === 0) return callback(new Error('分数变动与成长值变动不能同时为 0'))
        if (d > 50 || d < -50) return callback(new Error('单次信用分调整不能超过 50 分'))
        callback()
      },
      trigger: 'blur'
    }
  ],
  growthDelta: [
    {
      validator: (rule, value, callback) => (Number(value) < 0 ? callback(new Error('成长值只增不减')) : callback()),
      trigger: 'blur'
    }
  ],
  reason: [
    { required: true, message: '请填写调整原因', trigger: 'blur' },
    { max: 300, message: '原因不能超过 300 字', trigger: 'blur' }
  ]
}

const previewAfter = computed(() => {
  const s = Number(adjustForm.currentScore) || 0
  const after = s + (Number(adjustForm.delta) || 0)
  return Math.min(100, Math.max(0, after))
})

const previewLevel = computed(() => levelOf(previewAfter.value))

function openAdjust(row) {
  if (!row) return
  Object.assign(adjustForm, {
    enterpriseId: row.id,
    entName: row.entName || detail.value?.entName || '',
    currentScore: row.creditScore ?? 100,
    currentLevel: row.levelText || row.level || levelOf(row.creditScore),
    delta: 0,
    growthDelta: 0,
    source: 'MANUAL',
    serious: false,
    reason: ''
  })
  adjustVisible.value = true
}

async function submitAdjust() {
  const valid = await adjustRef.value?.validate().catch(() => false)
  if (!valid) return

  const delta = Number(adjustForm.delta) || 0
  const growthDelta = Number(adjustForm.growthDelta) || 0

  // 二次确认：把「谁、从多少到多少、为什么」在提交前再念一遍
  try {
    await ElMessageBox.confirm(
      `企业：${adjustForm.entName || adjustForm.enterpriseId}\n` +
        `信用分：${adjustForm.currentScore} → ${previewAfter.value}（${delta >= 0 ? '+' : ''}${delta}）\n` +
        `成长值：${growthDelta >= 0 ? '+' : ''}${growthDelta}\n` +
        `来源：${ADJUST_SOURCE_OPTIONS.find((o) => o.value === adjustForm.source)?.label || adjustForm.source}\n` +
        `原因：${adjustForm.reason}\n\n` +
        '提交后写流水并记入操作日志，不可撤回，确认继续？',
      '确认调整信用',
      { type: 'warning', confirmButtonText: '确认调整', cancelButtonText: '再想想', customClass: 'pre-wrap-box' }
    )
  } catch (e) {
    return
  }

  adjusting.value = true
  try {
    const res = await adjustEnterpriseCredit({
      enterpriseId: adjustForm.enterpriseId,
      delta,
      growthDelta,
      source: adjustForm.source,
      serious: adjustForm.source === 'MANUAL' ? false : adjustForm.serious,
      reason: adjustForm.reason
    })
    ElMessage.success(
      res?.message || `已调整：${res?.before ?? '-'} → ${res?.after ?? '-'}（${res?.levelText || res?.level || ''}）`
    )
    adjustVisible.value = false
    loadEnterprise()
    if (detailVisible.value && detail.value?.id === adjustForm.enterpriseId) openDetail({ id: adjustForm.enterpriseId })
    if (tab.value === 'log') loadLog()
  } catch (e) {
    // 400 / 40901 由拦截器统一提示
  } finally {
    adjusting.value = false
  }
}

/* ---------------------------------------------------------------- tab 切换 */

function onTabChange(name) {
  if (name === 'enterprise' && !rows.value.length) loadEnterprise()
  if (name === 'log') loadLog()
  if (name === 'review') loadReview()
}

function loadCurrent() {
  if (tab.value === 'enterprise') loadEnterprise()
  else if (tab.value === 'log') loadLog()
  else loadReview()
}

onMounted(async () => {
  await loadRules()
  await loadEnterprise()
})
</script>

<style scoped lang="scss">
.filter {
  margin-bottom: 4px;
}

.range-dash {
  margin: 0 6px;
  color: #c0c4cc;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}

.sub-text {
  font-size: 12px;
  color: #909399;
  line-height: 1.4;
}

.mono {
  font-family: Consolas, monospace;
}

.gap-l {
  margin-left: 5px;
}

.mb10 {
  margin-bottom: 10px;
}

.mb12 {
  margin-bottom: 12px;
}

.mb14 {
  margin-bottom: 14px;
}

.head-actions {
  display: flex;
  gap: 8px;
}

/* 列表分数列 */
.score-cell {
  display: flex;
  align-items: center;
  gap: 8px;

  .score-num {
    font-size: 16px;
    font-weight: 700;
    min-width: 28px;
    font-variant-numeric: tabular-nums;
  }

  .score-bar {
    flex: 1;
    min-width: 60px;
  }
}

/* 评价五维 */
.dim-line {
  font-size: 12px;
  color: #606266;
  line-height: 1.5;
}

.tag-line {
  font-size: 12px;
  color: #6a5cff;
  margin-bottom: 2px;
}

.total-score {
  font-size: 15px;
  color: #e6a23c;
}

/* 变动色（加分红、扣分绿） */
.delta-plus {
  color: #f56c6c;
  font-weight: 600;
}

.delta-minus {
  color: #67c23a;
  font-weight: 600;
}

/* 抽屉 */
.drawer-body {
  padding: 0 4px 8px;
}

.d-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;

  .d-name {
    font-size: 17px;
    font-weight: 600;
  }

  .d-score {
    display: flex;
    align-items: baseline;
    gap: 6px;

    .d-score-num {
      font-size: 26px;
      font-weight: 700;
      color: #303133;
      font-variant-numeric: tabular-nums;
    }

    .d-score-unit {
      font-size: 12px;
      color: #909399;
    }
  }
}

.d-metrics {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 14px;

  .dm {
    background: #faf9ff;
    border-radius: 8px;
    padding: 10px 12px;

    .dm-k {
      display: block;
      font-size: 12px;
      color: #909399;
    }

    .dm-v {
      display: inline-block;
      margin-top: 4px;
      font-size: 18px;
      font-weight: 600;
      color: #303133;
      font-variant-numeric: tabular-nums;
    }
  }
}

.d-sec-title {
  font-size: 14px;
  font-weight: 600;
  margin: 16px 0 8px;
  padding-left: 8px;
  border-left: 3px solid #6a5cff;
}

.stat-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  .stat-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    border-radius: 999px;
    background: #f7f8fa;
    font-size: 12px;

    .si-name {
      color: #303133;
    }

    .si-count {
      color: #909399;
    }
  }
}

.empty-line {
  font-size: 12px;
  color: #909399;
  padding: 8px 0;
}

/* 规则对话框 */
.rules-head {
  margin-bottom: 12px;
  font-size: 13px;
  color: #606266;
}

/* 调整对话框 */
.cur-score {
  font-size: 16px;
  font-weight: 700;
  color: #303133;
}

.after-score {
  font-size: 16px;
  font-weight: 700;
  color: #6a5cff;
}
</style>

<style lang="scss">
/* ElMessageBox 换行（scoped 打不到弹层） */
.pre-wrap-box .el-message-box__message {
  white-space: pre-wrap;
  line-height: 1.7;
}
</style>

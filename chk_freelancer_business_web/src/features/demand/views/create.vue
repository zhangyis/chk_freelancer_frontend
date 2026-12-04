<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">{{ editing ? '编辑需求' : '发布需求' }}</div>
        <div class="sub">{{ editing ? '修改后保存，正在招募的需求会立即更新' : '需求单做得越结构化，后面的验收争议越少' }}</div>
      </div>
      <el-button text @click="$router.push('/demand/list')">返回列表</el-button>
    </div>

    <el-steps :active="step" align-center finish-status="success" class="steps">
      <el-step title="项目基础" />
      <el-step title="规格与量" />
      <el-step title="一致性基准" />
      <el-step title="交付与商务" />
    </el-steps>

    <el-form ref="formRef" :model="form" label-width="110px" class="page-card form-body">
      <!-- ========== 第一步 ========== -->
      <div v-show="step === 0">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="剧名 / 项目名" prop="title" :rules="req('请填写剧名')">
              <el-input v-model="form.title" placeholder="例如：重生之我在末世当大佬" maxlength="60" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="本次环节" prop="deliverType" :rules="req('请选择环节')">
              <el-select v-model="form.deliverType" placeholder="选择环节" style="width: 100%" @change="onTypeChange">
                <el-option v-for="o in options.deliverTypes" :key="o.code" :label="o.name" :value="o.code" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="题材">
          <el-radio-group v-model="form.themeGroup" class="mb8">
            <el-radio-button value="男频">男频</el-radio-button>
            <el-radio-button value="女频">女频</el-radio-button>
          </el-radio-group>
          <el-select v-model="form.theme" placeholder="选择题材" style="width: 200px; margin-left: 8px">
            <el-option v-for="t in options.themes" :key="t.code" :label="t.name" :value="t.code" />
          </el-select>
        </el-form-item>

        <el-form-item label="目标平台">
          <el-select v-model="form.targetPlatform" placeholder="选择平台" style="width: 240px">
            <el-option v-for="p in options.platforms" :key="p.code" :label="p.name" :value="p.code" />
          </el-select>
        </el-form-item>

        <el-form-item label="项目背景">
          <el-input
            v-model="form.background"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            placeholder="一句话讲清这是什么剧、给谁看、前三集要抓什么"
          />
        </el-form-item>

        <el-form-item label="参考剧集">
          <el-input v-model="form.referenceDrama" placeholder="参考的同类作品，用于对齐预期" />
          <div class="hint">填写参考剧集会视为改编类需求，第四步必须上传 IP 授权证明</div>
        </el-form-item>
      </div>

      <!-- ========== 第二步 ========== -->
      <div v-show="step === 1">
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="画风">
              <el-select v-model="form.style" placeholder="选择画风" style="width: 100%">
                <el-option v-for="s in options.styles" :key="s.code" :label="s.name" :value="s.code" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="画幅">
              <el-select v-model="form.aspectRatio" style="width: 100%">
                <el-option label="9:16 竖屏" value="9:16" />
                <el-option label="16:9 横屏" value="16:9" />
                <el-option label="1:1 方形" value="1:1" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="分辨率">
              <el-select v-model="form.resolution" style="width: 100%">
                <el-option label="1080P" value="1080P" />
                <el-option label="720P" value="720P" />
                <el-option label="4K" value="4K" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="集数">
              <el-input-number v-model="form.episodeCount" :min="1" :max="200" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="单集时长(秒)">
              <el-input-number v-model="form.episodeDuration" :min="15" :max="600" :step="15" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="角色数">
              <el-input-number v-model="form.characterCount" :min="0" :max="200" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-divider content-position="left">镜头配比</el-divider>

        <el-row :gutter="12">
          <el-col :span="8">
            <div class="level-box">
              <div class="lv-head"><b>A 级</b><span>关键情绪 / 特写</span></div>
              <el-input-number v-model="form.shotA" :min="0" :max="9999" controls-position="right" style="width: 100%" @change="recalc" />
              <div class="lv-price">参考 ¥80 / 镜</div>
            </div>
          </el-col>
          <el-col :span="8">
            <div class="level-box">
              <div class="lv-head"><b>B 级</b><span>常规叙事</span></div>
              <el-input-number v-model="form.shotB" :min="0" :max="9999" controls-position="right" style="width: 100%" @change="recalc" />
              <div class="lv-price">参考 ¥45 / 镜</div>
            </div>
          </el-col>
          <el-col :span="8">
            <div class="level-box">
              <div class="lv-head"><b>C 级</b><span>过场 / 空镜</span></div>
              <el-input-number v-model="form.shotC" :min="0" :max="9999" controls-position="right" style="width: 100%" @change="recalc" />
              <div class="lv-price">参考 ¥22 / 镜</div>
            </div>
          </el-col>
        </el-row>

        <el-row :gutter="16" class="mt12">
          <el-col :span="8">
            <el-form-item label="预算下限">
              <el-input-number v-model="form.budgetMin" :min="0" :step="500" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="预算上限">
              <el-input-number v-model="form.budgetMax" :min="0" :step="500" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="期望交期(天)">
              <el-input-number v-model="form.deliveryDays" :min="1" :max="365" style="width: 100%" @change="recalc" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-alert
          v-if="estimateData.tip"
          :type="estimateData.daysReachable === false ? 'warning' : 'info'"
          :closable="false"
          show-icon
          class="mt8"
        >
          <template #title>
            <span v-if="estimateData.shotTotal">
              共 <b>{{ estimateData.shotTotal }}</b> 镜，参考总价 <b>{{ money(estimateData.refAmount) }}</b>，
              预计分 <b>{{ estimateData.unitCount }}</b> 个交付单元。
            </span>
            {{ estimateData.tip }}
          </template>
        </el-alert>
      </div>

      <!-- ========== 第三步 ========== -->
      <div v-show="step === 2">
        <el-alert type="info" :closable="false" show-icon class="mb12">
          <template #title>
            一致性基准是验收判责的唯一客观依据。没有基准，「画风不对」就会变成主观吵架，平台无法裁决。
          </template>
        </el-alert>

        <el-form-item label="基准文件">
          <div class="baseline-list">
            <div v-for="(b, i) in form.baselines" :key="i" class="baseline-item">
              <el-select v-model="b.fileType" style="width: 120px">
                <el-option label="角色设定" value="CHARACTER" />
                <el-option label="画风参考" value="STYLE" />
                <el-option label="素材包" value="MATERIAL" />
              </el-select>
              <el-input v-model="b.name" placeholder="名称（如：主角三视图）" style="width: 180px" />
              <el-input v-model="b.fileUrl" placeholder="文件地址（正式环境走 OSS 上传后回填）" />
              <el-button text type="danger" @click="form.baselines.splice(i, 1)">删除</el-button>
            </div>
            <div class="baseline-actions">
              <el-button :icon="Plus" size="small" @click="addBaseline('CHARACTER')">加角色设定</el-button>
              <el-button :icon="Plus" size="small" @click="addBaseline('STYLE')">加画风参考</el-button>
              <el-button text size="small" @click="fillDemoBaseline">填入演示数据</el-button>
            </div>
            <div class="hint">
              发布时至少要有 1 个「角色设定」或「画风参考」，否则不允许发布。
            </div>
          </div>
        </el-form-item>

        <el-form-item label="色调要求">
          <el-input v-model="form.toneRequirement" placeholder="例如：整体偏冷灰，关键情绪镜头可用血色高光" />
        </el-form-item>

        <el-form-item label="禁用元素">
          <el-input v-model="form.forbiddenElements" placeholder="例如：不得出现真实品牌 logo、现实政治元素" />
        </el-form-item>
      </div>

      <!-- ========== 第四步 ========== -->
      <div v-show="step === 3">
        <el-form-item label="验收粒度" prop="acceptGranularity" :rules="req('请选择验收粒度')">
          <el-radio-group v-model="form.acceptGranularity">
            <el-radio v-for="g in granularityOptions" :key="g.code" :value="g.code" :label="g.code">
              {{ g.name }}
            </el-radio>
          </el-radio-group>
          <div class="hint">
            {{ granularityHint }}
          </div>
        </el-form-item>

        <el-row :gutter="16">
          <el-col :span="8" v-if="form.acceptGranularity === 'RANGE'">
            <el-form-item label="区间大小(镜)">
              <el-input-number v-model="form.rangeSize" :min="10" :max="100" :step="10" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="免费返工次数">
              <el-input-number v-model="form.reworkLimit" :min="1" :max="3" style="width: 100%" />
            </el-form-item>
            <div class="hint" style="margin-top: -14px">
              用尽后需求方只能选「付费返工」或「接受交付」
            </div>
          </el-col>
        </el-row>

        <el-divider content-position="left">交付要求</el-divider>

        <el-form-item label="交付清单">
          <el-input v-model="form.deliverList" type="textarea" :rows="2" placeholder="逐镜 PNG（含分层）+ 角色设定稿 + 每 10 镜一条 10 秒内预览片段" />
        </el-form-item>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="交付格式">
              <el-input v-model="form.fileFormat" placeholder="PNG / PSD 分层" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="授权范围">
              <el-input v-model="form.authorizationScope" placeholder="第一季全渠道信息网络传播权" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-divider content-position="left">商务与合规</el-divider>

        <el-form-item label="署名 / 保密">
          <el-checkbox v-model="form.signatureRequired" :true-value="1" :false-value="0">需要署名</el-checkbox>
          <el-checkbox v-model="form.confidential" :true-value="1" :false-value="0" style="margin-left: 16px">
            保密项目
          </el-checkbox>
        </el-form-item>

        <el-form-item label="IP 授权">
          <el-switch v-model="form.ipAuthorized" :active-value="1" :inactive-value="0" active-text="已有授权" inactive-text="原创" />
          <el-input
            v-if="form.ipAuthorized === 1"
            v-model="form.ipLicenseUrl"
            placeholder="授权证明文件地址"
            style="width: 320px; margin-left: 12px"
          />
          <div class="hint" v-if="form.referenceDrama">
            已填写参考剧集，属于改编类需求，必须提供 IP 授权
          </div>
        </el-form-item>

        <el-form-item label="备案状态">
          <el-input v-model="form.filingStatus" placeholder="例如：已备案（备案号 xxxx）" style="width: 320px" />
        </el-form-item>
      </div>

      <!-- 操作区 -->
      <div class="form-footer">
        <el-button v-if="step > 0" @click="step--">上一步</el-button>
        <el-button v-if="step < 3" type="primary" @click="next">下一步</el-button>

        <template v-if="step === 3">
          <template v-if="editing">
            <el-button :loading="saving" @click="$router.push('/demand/list')">取消</el-button>
            <el-button type="primary" :loading="saving" @click="submit(false)">保存修改</el-button>
          </template>
          <template v-else>
            <el-button :loading="saving" @click="submit(true)">存草稿</el-button>
            <el-button type="primary" :loading="saving" @click="submit(false)">发布需求</el-button>
          </template>
        </template>
      </div>
    </el-form>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { getOptions, estimate, saveDemand, getDemandDetail } from '@/features/demand/api'
import { money } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const editId = ref(route.query.id || null)
const editing = computed(() => !!editId.value)
const formRef = ref()
const step = ref(0)
const saving = ref(false)
const options = ref({ deliverTypes: [], themes: [], styles: [], platforms: [], acceptGranularities: [] })
const estimateData = ref({})
let timer = null

const form = reactive({
  id: null,
  title: '',
  deliverType: 'IMAGE',
  theme: '',
  themeGroup: '男频',
  targetPlatform: '',
  background: '',
  referenceDrama: '',
  style: '',
  aspectRatio: '9:16',
  resolution: '1080P',
  episodeCount: 20,
  episodeDuration: 90,
  shotA: 30,
  shotB: 120,
  shotC: 50,
  characterCount: 6,
  budgetMin: 7600,
  budgetMax: 11200,
  baselines: [],
  toneRequirement: '',
  forbiddenElements: '',
  acceptGranularity: 'RANGE',
  rangeSize: 50,
  reworkLimit: 2,
  deliveryDays: 17,
  deliverList: '',
  fileFormat: '',
  authorizationScope: '',
  signatureRequired: 0,
  confidential: 0,
  ipAuthorized: 0,
  ipLicenseUrl: '',
  filingStatus: ''
})

const req = (msg) => [{ required: true, message: msg, trigger: 'blur' }]

/** 粒度选项按环节过滤：剧本只能整批、图片只能区间/按集、视频三档 */
const granularityOptions = computed(() => {
  const all = options.value.acceptGranularities || []
  const type = form.deliverType
  const allow = {
    SCRIPT: ['WHOLE'],
    IMAGE: ['RANGE', 'EPISODE'],
    SETTING: ['RANGE', 'EPISODE'],
    STORYBOARD: ['RANGE', 'EPISODE'],
    VIDEO: ['ALL', 'EPISODE', 'RANGE'],
    VOICE: ['ALL', 'EPISODE', 'RANGE'],
    PACKAGE: ['ALL']
  }[type] || ['RANGE']
  return all.filter((g) => allow.includes(g.code))
})

const granularityHint = computed(() => {
  const map = {
    RANGE: '每 20-60 镜为一段，该段全部镜头通过即结算该段，接单人可多段并行交付',
    EPISODE: '每集全部镜头通过即结算该集，适合按集排产的项目',
    ALL: '全部镜头通过后一次性结算，适合整片交付',
    WHOLE: '剧本是连续叙事，必须整批验收，拆开判不了好坏'
  }
  return map[form.acceptGranularity] || ''
})

function onTypeChange() {
  // 环节切换后，原粒度可能不再适用，自动落到首个合法项
  const allow = granularityOptions.value.map((g) => g.code)
  if (!allow.includes(form.acceptGranularity)) {
    form.acceptGranularity = allow[0] || 'RANGE'
  }
  recalc()
}

function addBaseline(fileType) {
  form.baselines.push({ fileType, name: '', fileUrl: '', sort: form.baselines.length })
}

function fillDemoBaseline() {
  form.baselines = [
    { fileType: 'CHARACTER', name: '主角·陈默 三视图', fileUrl: '/static/demo/base-char1.png', sort: 1 },
    { fileType: 'CHARACTER', name: '女主·苏晚 三视图', fileUrl: '/static/demo/base-char2.png', sort: 2 },
    { fileType: 'STYLE', name: '画风参考 A', fileUrl: '/static/demo/base-style1.png', sort: 3 }
  ]
  ElMessage.success('已填入演示基准')
}

function recalc() {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    try {
      estimateData.value = await estimate({
        deliverType: form.deliverType,
        shotA: form.shotA,
        shotB: form.shotB,
        shotC: form.shotC,
        deliveryDays: form.deliveryDays,
        acceptGranularity: form.acceptGranularity,
        rangeSize: form.rangeSize
      })
    } catch (e) {
      // 试算是辅助信息，失败不打断填写
    }
  }, 260)
}

async function next() {
  try {
    if (step.value === 0) {
      await formRef.value.validateField(['title', 'deliverType'])
    }
    step.value++
    if (step.value === 1) recalc()
  } catch (e) {
    // 校验未通过，停留在当前步
  }
}

async function submit(draft) {
  if (!draft) {
    try {
      await formRef.value.validate()
    } catch (e) {
      ElMessage.warning('还有必填项未完成，请检查各步骤')
      return
    }
    // 发布前的本地预检，和后端规则对齐
    if (!form.baselines.some((b) => b.fileUrl && ['CHARACTER', 'STYLE'].includes(b.fileType))) {
      ElMessage.warning('请至少上传 1 个角色设定或画风参考，否则无法发布')
      step.value = 2
      return
    }
    if (form.referenceDrama && (form.ipAuthorized !== 1 || !form.ipLicenseUrl)) {
      ElMessage.warning('填写了参考剧集，属于改编类需求，必须提供 IP 授权')
      step.value = 3
      return
    }
  }

  saving.value = true
  try {
    const payload = { ...form, draft, baselines: form.baselines.filter((b) => b.fileUrl) }
    const id = await saveDemand(payload)
    ElMessage.success(editing.value ? '修改已保存' : draft ? '已存草稿' : '需求已发布，正在接收接单申请')
    router.replace(draft && !editing.value ? '/demand/list?status=DRAFT' : `/demand/detail/${id}`)
  } catch (e) {
    // 拦截器已提示
  } finally {
    saving.value = false
  }
}

const EDIT_FIELDS = [
  'title', 'deliverType', 'theme', 'themeGroup', 'targetPlatform', 'background', 'referenceDrama',
  'style', 'aspectRatio', 'resolution', 'episodeCount', 'episodeDuration', 'shotA', 'shotB', 'shotC',
  'characterCount', 'budgetMin', 'budgetMax', 'toneRequirement', 'forbiddenElements',
  'acceptGranularity', 'rangeSize', 'reworkLimit', 'deliveryDays', 'deliverList', 'fileFormat',
  'authorizationScope', 'signatureRequired', 'confidential', 'ipAuthorized', 'ipLicenseUrl', 'filingStatus'
]

async function loadForEdit() {
  const data = await getDemandDetail(editId.value)
  EDIT_FIELDS.forEach((k) => {
    if (data[k] !== undefined && data[k] !== null) form[k] = data[k]
  })
  form.id = data.id
  form.baselines = (data.baselines || []).map((b, i) => ({
    fileType: b.fileType,
    name: b.name,
    fileUrl: b.fileUrl,
    remark: b.remark,
    sort: b.sort == null ? i : b.sort
  }))
}

onMounted(async () => {
  options.value = await getOptions()
  if (editing.value) {
    try {
      await loadForEdit()
    } catch (e) {
      ElMessage.error('需求不存在或已被删除')
      router.replace('/demand/list')
      return
    }
  }
  recalc()
})
</script>

<style scoped lang="scss">
.steps {
  background: #fff;
  border-radius: 8px;
  padding: 20px 40px;
  margin-bottom: 14px;
  border: 1px solid #eef0f5;
}

.form-body {
  min-height: 420px;
}

.hint {
  font-size: 11.5px;
  color: #a0a6b8;
  line-height: 1.7;
  margin-top: 4px;
}

.mb8 {
  margin-bottom: 8px;
}

.mb12 {
  margin-bottom: 12px;
}

.mt8 {
  margin-top: 8px;
}

.mt12 {
  margin-top: 12px;
}

.level-box {
  border: 1px solid #eef0f5;
  border-radius: 8px;
  padding: 10px 12px;
  background: #fafbfe;

  .lv-head {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin-bottom: 8px;

    b {
      font-size: 13px;
    }

    span {
      font-size: 11.5px;
      color: #a0a6b8;
    }
  }

  .lv-price {
    font-size: 11px;
    color: #a0a6b8;
    margin-top: 6px;
  }
}

.baseline-list {
  width: 100%;
}

.baseline-item {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}

.baseline-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.form-footer {
  display: flex;
  justify-content: center;
  gap: 12px;
  padding-top: 20px;
  border-top: 1px solid #f4f5f9;
  margin-top: 8px;
}
</style>

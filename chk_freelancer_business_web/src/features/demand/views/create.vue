<template>
  <div class="page">
    <div class="page-header">
      <div>
        <div class="title">{{ editing ? '编辑需求' : '发布需求' }}</div>
        <div class="sub">
          {{ editing ? '修改后保存，正在招募的需求会立即更新' : '分 4 步填完，镜头配比一改就出参考预算' }}
        </div>
      </div>
      <div class="head-actions">
        <template v-if="!editing">
          <el-button :icon="Files" @click="templateDrawer?.open()">从模板发单</el-button>
          <el-button :icon="CollectionTag" @click="openSaveTemplate">存为模板</el-button>
        </template>
        <el-button text @click="$router.push('/demand/list')">返回列表</el-button>
      </div>
    </div>

    <!-- 从模板回填后的提示：标题重填 / 字典项失效 / 必填缺失都逐条列出，不静默丢字段 -->
    <el-alert v-if="templateNotices.length" type="warning" :closable="false" show-icon class="notice-bar">
      <template #title>
        <div class="notice-head">
          <span>模板已回填，以下 {{ templateNotices.length }} 处需要你确认</span>
          <el-button text type="primary" size="small" @click="templateNotices = []">知道了</el-button>
        </div>
      </template>
      <ul class="notice-list">
        <li v-for="(n, i) in templateNotices" :key="i">
          <b>{{ n.label }}</b>：{{ n.tip }}<span v-if="n.value" class="notice-val">（原值：{{ n.value }}）</span>
        </li>
      </ul>
    </el-alert>

    <el-alert v-if="draftRestoredAt && !editing" type="success" :closable="false" show-icon class="draft-bar">
      <template #title>
        <span>已恢复 {{ draftRestoredAt }} 保存的本地草稿</span>
        <el-button text type="primary" size="small" @click="resetAll">清空重填</el-button>
      </template>
    </el-alert>

    <el-steps :active="step" align-center finish-status="success" class="steps">
      <el-step v-for="(t, i) in STEP_TITLES" :key="t" :title="t" :status="stepError === i ? 'error' : undefined" />
    </el-steps>

    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      :label-width="narrow ? undefined : '118px'"
      :label-position="narrow ? 'top' : 'right'"
      class="page-card form-body"
    >
      <!-- ==================== ① 基础信息 ==================== -->
      <div v-show="step === 0" class="step-body">
        <!-- 外包模式（DEMA1）：先选模式，后面第 2/3 步的字段按模式切换 -->
        <div class="mode-block">
          <div class="mode-title">
            <span class="mt-main">外包模式</span>
            <span class="mt-sub">先定「按什么外包」，后面的量、预算与验收粒度都按模式变</span>
          </div>
          <div class="mode-cards">
            <div
              v-for="m in MODE_CARDS"
              :key="m.code"
              class="mode-card"
              :class="{ active: form.outsourceMode === m.code }"
              @click="onModeChange(m.code)"
            >
              <div class="mc-head">
                <b>{{ m.title }}</b>
                <el-tag v-if="form.outsourceMode === m.code" size="small" effect="dark" type="primary">已选</el-tag>
              </div>
              <div class="mc-desc">{{ m.desc }}</div>
              <div class="mc-tags">
                <span v-for="t in m.tags" :key="t">{{ t }}</span>
              </div>
            </div>
          </div>
        </div>

        <el-row :gutter="16">
          <el-col :xs="24" :sm="12">
            <el-form-item prop="title">
              <template #label>
                <FieldLabel text="剧名/项目名" tip="接单方在大厅看到的第一行信息，写清题材与卖点，别只写「测试」" />
              </template>
              <el-input v-model="form.title" placeholder="例如：重生之我在末世当大佬" maxlength="60" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item prop="deliverType">
              <template #label>
                <FieldLabel text="交付类型" tip="本次要外包的环节。类型决定可选的验收粒度，也决定大厅里谁能看到这条需求" />
              </template>
              <el-select v-model="form.deliverType" placeholder="选择交付类型" style="width: 100%" @change="onTypeChange">
                <el-option v-for="o in options.deliverTypes" :key="o.code" :label="o.name" :value="o.code" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :xs="24" :sm="12">
            <el-form-item>
              <template #label>
                <FieldLabel text="题材" tip="先选男频/女频，再选题材。题材来自后台字典，运营新增即生效" />
              </template>
              <div class="inline-group">
                <el-radio-group v-model="form.themeGroup">
                  <el-radio-button value="男频">男频</el-radio-button>
                  <el-radio-button value="女频">女频</el-radio-button>
                </el-radio-group>
                <el-select v-model="form.theme" placeholder="选择题材" class="grow">
                  <el-option v-for="t in options.themes" :key="t.code" :label="t.name" :value="t.code" />
                </el-select>
              </div>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item>
              <template #label>
                <FieldLabel text="画风" tip="画风不一致是验收争议第一大来源，后续一致性基准要按这个画风给参考图" />
              </template>
              <el-select v-model="form.style" placeholder="选择画风" style="width: 100%">
                <el-option v-for="s in options.styles" :key="s.code" :label="s.name" :value="s.code" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :xs="24" :sm="12">
            <el-form-item>
              <template #label>
                <FieldLabel text="目标平台" tip="决定画幅与时长上限的投放口径，例如竖屏短剧平台 9:16、单集 60-120 秒" />
              </template>
              <el-select v-model="form.targetPlatform" placeholder="选择平台" style="width: 100%">
                <el-option v-for="p in options.platforms" :key="p.code" :label="p.name" :value="p.code" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item>
              <template #label>
                <FieldLabel text="画幅/分辨率" tip="竖屏短剧一般 9:16 + 1080P；4K 会显著抬高制作成本" />
              </template>
              <div class="inline-group">
                <el-select v-model="form.aspectRatio" class="grow">
                  <el-option label="9:16 竖屏" value="9:16" />
                  <el-option label="16:9 横屏" value="16:9" />
                  <el-option label="1:1 方形" value="1:1" />
                </el-select>
                <el-select v-model="form.resolution" class="grow">
                  <el-option label="1080P" value="1080P" />
                  <el-option label="720P" value="720P" />
                  <el-option label="4K" value="4K" />
                </el-select>
              </div>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item>
          <template #label>
            <FieldLabel text="项目背景" tip="一句话讲清这是什么剧、给谁看、前三集要抓什么，能显著提高投递质量" />
          </template>
          <el-input
            v-model="form.background"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            placeholder="一句话讲清这是什么剧、给谁看、前三集要抓什么"
          />
        </el-form-item>

        <el-form-item>
          <template #label>
            <FieldLabel text="参考剧集" tip="填了即视为改编类需求，下一步必须上传 IP 授权证明，否则发布会被拦截" />
          </template>
          <el-input v-model="form.referenceDrama" placeholder="参考的同类作品，用于对齐预期" />
          <div class="hint">填写参考剧集会视为改编类需求，第 2 步必须提供 IP 授权</div>
        </el-form-item>
      </div>

      <!-- ==================== ② 创作要求 ==================== -->
      <div v-show="step === 1" class="step-body">
        <el-row v-if="isEpisodeMode" :gutter="16">
          <el-col :xs="24" :sm="8">
            <el-form-item prop="episodeCount">
              <template #label>
                <FieldLabel
                  :text="isEpisodeMode ? '集数' : '集数（可选）'"
                  :tip="isEpisodeMode
                    ? '按集成片必填：集数决定交付单元数量，一集一结算'
                    : '按素材可选填：仅用于排产参考，不影响结算单元'"
                />
              </template>
              <el-input-number v-model="form.episodeCount" :min="1" :max="200" style="width: 100%" @change="recalc" />
            </el-form-item>
          </el-col>
          <el-col v-if="isEpisodeMode" :xs="24" :sm="8">
            <el-form-item prop="episodeDuration">
              <template #label>
                <FieldLabel
                  :text="isEpisodeMode ? '单集时长(秒)' : '单集时长(秒，可选)'"
                  :tip="isEpisodeMode ? '必填：时长 × 集数 = 成片总时长，是接单方排产的依据' : '按素材模式下仅作参考，可不填'"
                />
              </template>
              <el-input-number v-model="form.episodeDuration" :min="15" :max="600" :step="15" style="width: 100%" @change="recalc" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="8">
            <el-form-item>
              <template #label>
                <FieldLabel text="角色数" tip="主要角色数量，影响一致性基准要准备多少套设定稿" />
              </template>
              <el-input-number v-model="form.characterCount" :min="0" :max="200" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <!-- 按集成片：不填镜头配比，验收粒度固定按集 -->
        <template v-if="isEpisodeMode">
          <el-alert type="info" :closable="false" show-icon class="mt4">
            <template #title>
              按集成片：验收粒度固定「按集」（每集一个交付单元）
              <span v-if="totalSeconds">，成片总时长约 {{ totalMinutes }} 分钟</span>
              ；不需要填镜头配比，报价按每集填预算区间。
            </template>
          </el-alert>

          <el-form-item class="mt12">
            <template #label>
              <FieldLabel text="验收粒度" tip="按集成片模式固定按集验收，该值由模式决定，不可改" />
            </template>
            <el-tag type="primary" effect="plain">按集</el-tag>
            <span class="hint inline ml8">一集全部通过即结算该集，共 {{ form.episodeCount || 0 }} 个交付单元</span>
          </el-form-item>
        </template>

        <!-- 按素材：素材单位 + 素材总数，再按需填 A/B/C 分级 -->
        <template v-else>
          <el-row :gutter="16">
            <el-col :xs="24" :sm="8">
              <el-form-item>
                <template #label>
                  <FieldLabel text="角色数" tip="主要角色数量，影响一致性基准要准备多少套设定稿" />
                </template>
                <el-input-number v-model="form.characterCount" :min="0" :max="200" style="width: 100%" />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="8">
              <el-form-item prop="materialUnit">
                <template #label>
                  <FieldLabel text="素材单位" tip="按什么计量报价：镜头 / 张 / 条。接单方按这个单位报单价" />
                </template>
                <el-radio-group v-model="form.materialUnit" @change="onMaterialUnitChange">
                  <el-radio-button v-for="u in options.materialUnits" :key="u.code" :value="u.code">
                    {{ u.name }}
                  </el-radio-button>
                </el-radio-group>
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="8">
              <el-form-item prop="materialTotal">
                <template #label>
                  <FieldLabel text="素材总数" tip="本次外包的素材总量；填了 A/B/C 配比会自动合计，也可直接改总数" />
                </template>
                <el-input-number v-model="form.materialTotal" :min="0" :max="99999" style="width: 100%" @change="onMaterialTotalChange" />
                <div class="hint">{{ materialUnitName }}合计 {{ shotTotal }}，A/B/C 配比合计 {{ shotRatioTotal }}</div>
              </el-form-item>
            </el-col>
          </el-row>

          <el-divider content-position="left">
            <FieldLabel
              :text="abcTitle"
              :tip="abcTip"
            />
          </el-divider>

          <el-row :gutter="12">
            <el-col v-for="lv in levelDefs" :key="lv.key" :xs="24" :sm="8">
              <div class="level-box">
                <div class="lv-head">
                  <b>{{ lv.label }}</b>
                  <span>{{ lv.desc }}</span>
                </div>
                <el-input-number
                  v-model="form[lv.key]"
                  :min="0"
                  :max="9999"
                  controls-position="right"
                  style="width: 100%"
                  @change="onShotChange"
                />
                <div class="lv-price">
                  <template v-if="hasPrices">
                    参考 {{ money(est[lv.priceKey]) }} / {{ materialUnitName }} · 小计 {{ money(lvSubtotal(lv.priceKey, lv.key)) }}
                  </template>
                  <template v-else>参考单价由平台配置，试算后显示小计</template>
                </div>
              </div>
            </el-col>
          </el-row>

          <el-form-item prop="shotA" class="mt12">
            <template #label>
              <FieldLabel text="素材合计" tip="素材总数与 A+B+C 至少填一个；总素材数是试算与验收单元的唯一基数" />
            </template>
            <div class="shot-sum">
              共 <b>{{ shotTotal }}</b> {{ materialUnitName }}
              <span v-if="hasPrices && shotRatioTotal > 0" class="muted">
                （A {{ form.shotA }} / B {{ form.shotB }} / C {{ form.shotC }}，参考价小计 {{ money(est.refAmount) }}）
              </span>
            </div>
          </el-form-item>

          <el-form-item prop="acceptGranularity">
            <template #label>
              <FieldLabel
                text="验收粒度"
                :tip="`多久结算一次。区间=每 N ${materialUnitName} 一结（可多段并行）；全部=整批一结（接单方压力最大）`"
              />
            </template>
            <el-radio-group v-model="form.acceptGranularity">
              <el-radio v-for="g in granularityOptions" :key="g.code" :value="g.code" :label="g.code">
                {{ granLabel(g) }}
              </el-radio>
            </el-radio-group>
            <div class="hint">{{ granularityHint }}</div>
          </el-form-item>
        </template>

        <el-row :gutter="16">
          <el-col v-if="isMaterialMode && form.acceptGranularity === 'RANGE'" :xs="24" :sm="8">
            <el-form-item>
              <template #label>
                <FieldLabel :text="`区间大小(${materialUnitName})`" :tip="`每多少${materialUnitName}为一个验收单元，20-60 个最常见`" />
              </template>
              <el-input-number v-model="form.rangeSize" :min="10" :max="100" :step="10" style="width: 100%" @change="recalc" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="8">
            <el-form-item>
              <template #label>
                <FieldLabel text="免费返工次数" tip="用尽后需求方只能选「付费返工」或「接受交付」，建议 2 次" />
              </template>
              <el-input-number v-model="form.reworkLimit" :min="1" :max="3" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-divider content-position="left">
          <FieldLabel
            text="一致性基准"
            tip="验收判责的唯一客观依据。没有基准，「画风不对」会变成主观吵架，平台无法裁决"
          />
        </el-divider>

        <el-form-item label-width="0">
          <div class="baseline-list">
            <div v-for="(b, i) in form.baselines" :key="i" class="baseline-item">
              <el-select v-model="b.fileType" class="bl-type">
                <el-option label="角色设定" value="CHARACTER" />
                <el-option label="画风参考" value="STYLE" />
                <el-option label="素材包" value="MATERIAL" />
              </el-select>
              <el-input v-model="b.name" placeholder="名称（如：主角三视图）" class="bl-name" />
              <el-input v-model="b.fileUrl" placeholder="文件地址（正式环境走 OSS 上传后回填）" class="grow" />
              <el-button text type="danger" @click="form.baselines.splice(i, 1)">删除</el-button>
            </div>
            <div class="baseline-actions">
              <el-button :icon="Plus" size="small" @click="addBaseline('CHARACTER')">加角色设定</el-button>
              <el-button :icon="Plus" size="small" @click="addBaseline('STYLE')">加画风参考</el-button>
              <el-button text size="small" @click="fillDemoBaseline">填入演示数据</el-button>
            </div>
            <div class="hint">发布时至少要有一条「角色设定」或「画风参考」且填了文件地址，否则不允许发布。</div>
          </div>
        </el-form-item>

        <el-row :gutter="16">
          <el-col :xs="24" :sm="12">
            <el-form-item>
              <template #label>
                <FieldLabel text="色调要求" tip="例如整体冷灰、关键情绪镜头血色高光；写清可减少返工" />
              </template>
              <el-input v-model="form.toneRequirement" placeholder="例如：整体偏冷灰，关键情绪镜头可用血色高光" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item>
              <template #label>
                <FieldLabel text="禁用元素" tip="平台合规红线，接单方违反可直接判不合格" />
              </template>
              <el-input v-model="form.forbiddenElements" placeholder="例如：不得出现真实品牌 logo、现实政治元素" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item>
          <template #label>
            <FieldLabel text="IP 授权" tip="改编类需求（填了参考剧集）必须提供授权证明，这是平台最大的连带责任来源" />
          </template>
          <div class="inline-group">
            <el-switch v-model="form.ipAuthorized" :active-value="1" :inactive-value="0" active-text="已有授权" inactive-text="原创" />
            <el-input v-if="form.ipAuthorized === 1" v-model="form.ipLicenseUrl" placeholder="授权证明文件地址" class="grow" />
          </div>
          <div v-if="form.referenceDrama" class="hint">已填写参考剧集，属于改编类需求，必须提供 IP 授权</div>
        </el-form-item>
      </div>

      <!-- ==================== ③ 预算与交期 ==================== -->
      <div v-show="step === 2" class="step-body">
        <div class="est-card">
          <div class="est-head">
            <span class="est-title">实时试算</span>
            <span class="est-sub">
              {{ isEpisodeMode ? '按集外包：只算交付单元与总时长，报价请填预算区间' : '改第 2 步的素材数量会即时重算，口径取自平台配置' }}
            </span>
          </div>

          <div v-if="isEpisodeMode" class="est-body">
            <div class="est-formula">
              按集成片：{{ form.episodeCount || 0 }} 集 × {{ form.episodeDuration || 0 }} 秒
              ≈ <b>{{ totalMinutes }}</b> 分钟成片 · 共 {{ form.episodeCount || 0 }} 个交付单元
            </div>
            <el-row :gutter="12" class="est-grid">
              <el-col :xs="24" :sm="8">
                <div class="est-item">
                  <div class="k">参考价</div>
                  <div class="v">按集报价</div>
                  <div class="s">平台暂不提供按集指导价，请直接填预算区间</div>
                </div>
              </el-col>
              <el-col :xs="24" :sm="8">
                <div class="est-item">
                  <div class="k">交付单元</div>
                  <div class="v">{{ form.episodeCount || 0 }} 个</div>
                  <div class="s">一集一结算，验收粒度固定「按集」</div>
                </div>
              </el-col>
              <el-col :xs="24" :sm="8">
                <div class="est-item">
                  <div class="k">成片总时长</div>
                  <div class="v">{{ totalMinutes }} 分钟</div>
                  <div class="s">集数 × 单集时长，用于接单方排产</div>
                </div>
              </el-col>
            </el-row>
          </div>
          <div v-else-if="shotTotal > 0" class="est-body">
            <div v-if="hasPrices" class="est-formula">
              参考价 = A {{ form.shotA }}×{{ money(est.priceA) }} + B {{ form.shotB }}×{{ money(est.priceB) }}
              + C {{ form.shotC }}×{{ money(est.priceC) }} =
              <b>{{ money(est.refAmount) }}</b>
            </div>
            <div v-else class="est-formula">
              共 {{ shotTotal }} {{ materialUnitName }}，参考价 <b>{{ money(est.refAmount) }}</b>
            </div>

            <el-row :gutter="12" class="est-grid">
              <el-col :xs="24" :sm="8">
                <div class="est-item">
                  <div class="k">建议总价区间</div>
                  <div class="v">{{ money(est.budgetMin) }} ~ {{ money(est.budgetMax) }}</div>
                  <div class="s">参考价 × 上下浮动系数</div>
                </div>
              </el-col>
              <el-col :xs="24" :sm="8">
                <div class="est-item">
                  <div class="k">建议交期</div>
                  <div class="v">{{ est.minDays ? est.minDays + ' 天' : '-' }}</div>
                  <div class="s">按平台参考产能反算的最短工期</div>
                </div>
              </el-col>
              <el-col :xs="24" :sm="8">
                <div class="est-item">
                  <div class="k">交付单元</div>
                  <div class="v">{{ est.unitCount ? est.unitCount + ' 个' : '-' }}</div>
                  <div class="s">按当前验收粒度切分，分几次结算</div>
                </div>
              </el-col>
            </el-row>
          </div>
          <el-empty
            v-else
            :description="isEpisodeMode ? '填完集数与单集时长后，这里会显示成片总时长与交付单元' : '第 2 步填完素材数量后，这里会显示参考预算与建议交期'"
            :image-size="56"
          />
        </div>

        <el-divider content-position="left">预算区间</el-divider>

        <el-row :gutter="16">
          <el-col :xs="24" :sm="12">
            <el-form-item prop="budgetMin">
              <template #label>
                <FieldLabel text="预算下限" tip="低于接单方预期会没人投递；建议直接采用上面的建议区间" />
              </template>
              <el-input-number v-model="form.budgetMin" :min="0" :step="500" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item prop="budgetMax">
              <template #label>
                <FieldLabel text="预算上限" tip="接单方报价超过上限时平台会提示，但仍可投递" />
              </template>
              <el-input-number v-model="form.budgetMax" :min="0" :step="500" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <div class="budget-tools">
          <el-button v-if="!isEpisodeMode" size="small" :disabled="!est.budgetMin" @click="applySuggestBudget">采用建议区间</el-button>
          <el-tag v-if="budgetVsSuggest" :type="budgetVsSuggest.type" size="small" effect="light">
            {{ budgetVsSuggest.text }}
          </el-tag>
          <span class="hint inline">试算只是平台口径参考，最终成交价以你与接单方协商为准</span>
        </div>

        <el-divider content-position="left">交期</el-divider>

        <el-row :gutter="16">
          <el-col :xs="24" :sm="12">
            <el-form-item prop="deliveryDays">
              <template #label>
                <FieldLabel text="期望交期(天)" tip="从给单当天算起。短于建议交期大概率逾期，会直接影响验收判责" />
              </template>
              <el-input-number v-model="form.deliveryDays" :min="1" :max="365" style="width: 100%" @change="recalc" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-alert
          v-if="est.tip"
          :type="est.daysReachable === false ? 'warning' : 'info'"
          :closable="false"
          show-icon
          class="mt8"
        >
          <template #title>{{ est.tip }}</template>
        </el-alert>

        <el-divider content-position="left">交付要求</el-divider>

        <el-form-item>
          <template #label>
            <FieldLabel text="交付清单" tip="逐条写清交付物，缺项可直接判不合格，避免「我以为包含」的争议" />
          </template>
          <el-input
            v-model="form.deliverList"
            type="textarea"
            :rows="2"
            placeholder="逐镜 PNG（含分层）+ 角色设定稿 + 每 10 镜一条 10 秒内预览片段"
          />
        </el-form-item>

        <el-row :gutter="16">
          <el-col :xs="24" :sm="12">
            <el-form-item>
              <template #label>
                <FieldLabel text="交付格式" tip="例如 PNG / PSD 分层；格式不符属于交付不合格" />
              </template>
              <el-input v-model="form.fileFormat" placeholder="PNG / PSD 分层" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item>
              <template #label>
                <FieldLabel text="授权范围" tip="写清用途与期限，例如第一季全渠道信息网络传播权" />
              </template>
              <el-input v-model="form.authorizationScope" placeholder="第一季全渠道信息网络传播权" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item>
          <template #label>
            <FieldLabel text="署名 / 保密" tip="保密项目不进入公开案例库；署名影响接单方作品集展示" />
          </template>
          <el-checkbox v-model="form.signatureRequired" :true-value="1" :false-value="0">需要署名</el-checkbox>
          <el-checkbox v-model="form.confidential" :true-value="1" :false-value="0" class="ml16">保密项目</el-checkbox>
        </el-form-item>

        <el-form-item>
          <template #label>
            <FieldLabel text="备案状态" tip="广电备案号等合规信息，填了会在需求详情页展示" />
          </template>
          <el-input v-model="form.filingStatus" placeholder="例如：已备案（备案号 xxxx）" />
        </el-form-item>
      </div>

      <!-- ==================== ④ 确认预览 ==================== -->
      <div v-show="step === 3" class="step-body">
        <el-alert type="info" :closable="false" show-icon class="mb12">
          <template #title>下面是接单方将看到的全部内容，逐项核对后再发布。发布后配比与预算不可直接改。</template>
        </el-alert>

        <div v-for="g in previewGroups" :key="g.title" class="preview-group">
          <div class="pv-title">{{ g.title }}</div>
          <el-descriptions :column="narrow ? 1 : 2" border size="small">
            <el-descriptions-item v-for="it in g.items" :key="it.label" :label="it.label">
              <span :class="{ 'pv-empty': !it.value }">{{ it.value || '未填写' }}</span>
            </el-descriptions-item>
          </el-descriptions>
        </div>

        <div class="pv-check">
          <el-tag :type="shotTotal > 0 ? 'success' : 'danger'" size="small" effect="light">
            {{ ctLabel }}合计 {{ shotTotal }} {{ unitText }}
          </el-tag>
          <el-tag v-if="est.refAmount" type="info" size="small" effect="light">参考价 {{ money(est.refAmount) }}</el-tag>
          <el-tag v-if="est.minDays" type="warning" size="small" effect="light">建议交期 {{ est.minDays }} 天</el-tag>
        </div>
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

    <!-- 存为模板：只存表单内容，标题按项目重填 -->
    <el-dialog v-model="tplDialog" title="存为模板" width="440px" append-to-body>
      <el-form label-width="86px">
        <el-form-item label="模板名称" required>
          <el-input
            v-model="tplForm.name"
            maxlength="50"
            show-word-limit
            placeholder="例如：女频古装·9:16·区间结算"
          />
        </el-form-item>
        <el-form-item label="可见范围">
          <el-radio-group v-model="tplForm.scope">
            <el-radio value="PRIVATE">仅自己</el-radio>
            <el-radio value="ENTERPRISE">本企业共享</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <div class="hint">
        保存当前 4 步表单的全部字段（镜头配比、验收粒度、交付要求、一致性基准等）；
        标题属于项目信息，从模板发单时需要重新填写。
      </div>
      <template #footer>
        <el-button @click="tplDialog = false">取消</el-button>
        <el-button type="primary" :loading="tplSaving" @click="submitTemplate">保存模板</el-button>
      </template>
    </el-dialog>

    <DemandTemplateDrawer ref="templateDrawer" @pick="applyTemplate" />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { contentTypeInfo } from '@/features/demand/contentType'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Files, CollectionTag } from '@element-plus/icons-vue'
import { getOptions, estimate, saveDemand, getDemandDetail, saveDemandTemplate, fillTemplate } from '@/features/demand/api'
import { money } from '@/utils/format'
import FieldLabel from '@/features/demand/components/FieldLabel.vue'
import DemandTemplateDrawer from '@/features/demand/components/DemandTemplateDrawer.vue'

const route = useRoute()
const router = useRouter()
const editId = ref(route.query.id || null)
const editing = computed(() => !!editId.value)
const formRef = ref()
const step = ref(0)
const stepError = ref(-1)
const saving = ref(false)
const narrow = ref(window.innerWidth < 768)
const options = ref({
  deliverTypes: [],
  themes: [],
  styles: [],
  platforms: [],
  acceptGranularities: [],
  outsourceModes: [],
  materialUnits: []
})
const est = ref({})
const draftRestoredAt = ref('')
let timer = null
let draftTimer = null

const STEP_TITLES = ['基础信息', '创作要求', '预算与交期', '确认预览']

/** 每步要跑的字段校验（用于「下一步」和提交前的错误定位）；第 2 步按外包模式切换 */
function stepFields(i) {
  if (i === 0) return ['title', 'deliverType']
  if (i === 1) {
    return isEpisodeMode.value
      ? ['episodeCount', 'episodeDuration']
      : ['materialUnit', 'materialTotal', 'shotA', 'acceptGranularity']
  }
  if (i === 2) return ['budgetMin', 'budgetMax', 'deliveryDays']
  return []
}

const STEP_COUNT = 4

const DRAFT_KEY = 'chk_fl_demand_draft_v1'

/** 三档镜头：单价由后端试算接口回传，前端不写死 */
const SHOT_LEVELS = [
  { key: 'shotA', priceKey: 'priceA', label: 'A 级', desc: '关键情绪 / 特写' },
  { key: 'shotB', priceKey: 'priceB', label: 'B 级', desc: '常规叙事' },
  { key: 'shotC', priceKey: 'priceC', label: 'C 级', desc: '过场 / 空镜' }
]

function blankForm() {
  return {
    id: null,
    title: '',
    // 外包模式（DEMA1）：EPISODE 按集成片 / MATERIAL 按素材，默认按素材（与历史表单一致）
    outsourceMode: 'MATERIAL',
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
    // 按素材模式的计量单位与总数（总数默认等于 A+B+C，改配比会自动同步）
    materialUnit: 'SHOT',
    materialTotal: 200,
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
  }
}

const form = reactive(blankForm())

/* ==================== 需求模板（OPT2） ==================== */

const templateDrawer = ref()
/** 从模板回填后需要用户确认的字段提示（标题重填 / 字典失效 / 必填缺失） */
const templateNotices = ref([])
const tplDialog = ref(false)
const tplSaving = ref(false)
const tplForm = reactive({ name: '', scope: 'ENTERPRISE' })

/** 默认模板名按「题材 + 环节 + 镜头量」拼，省得每次手写 */
function defaultTemplateName() {
  const theme = [form.themeGroup, form.theme].filter(Boolean).join('')
  const parts = [theme, nameOf(options.value.deliverTypes, form.deliverType)]
  if (shotTotal.value > 0) parts.push(`${shotTotal.value} 镜`)
  return parts.filter(Boolean).join('·').slice(0, 50)
}

function openSaveTemplate() {
  tplForm.name = defaultTemplateName()
  tplDialog.value = true
}

async function submitTemplate() {
  const name = (tplForm.name || '').trim()
  if (!name) {
    ElMessage.warning('请填写模板名称')
    return
  }
  tplSaving.value = true
  try {
    // id / draft 由后端清洗，这里显式置空，避免把当前需求主键带进模板
    await saveDemandTemplate({
      name,
      scope: tplForm.scope,
      form: { ...buildPayload(), id: null, draft: null }
    })
    tplDialog.value = false
    ElMessage.success('已存为模板，可在「从模板发单」里选用')
  } catch (e) {
    // 拦截器已提示
  } finally {
    tplSaving.value = false
  }
}

/**
 * 用模板回填 4 步表单：先整体归零再逐字段覆盖，
 * 缺字段时保留页面默认值，失效字段由后端在 notices 里逐条说明。
 */
async function applyTemplate(t) {
  try {
    const data = await fillTemplate(t.id)
    const f = data.form || {}
    Object.assign(form, blankForm())
    Object.keys(form).forEach((k) => {
      const v = f[k]
      if (v !== undefined && v !== null) form[k] = v
    })
    form.id = null
    form.baselines = Array.isArray(f.baselines)
      ? f.baselines.map((b, i) => ({
        fileType: b.fileType || 'CHARACTER',
        name: b.name || '',
        fileUrl: b.fileUrl || '',
        remark: b.remark || '',
        sort: b.sort == null ? i : b.sort
      }))
      : []
    templateNotices.value = data.notices || []
    clearLocalDraft()
    step.value = 0
    formRef.value?.clearValidate()
    recalc()
    ElMessage.success(`已按模板「${data.name}」回填，请核对提示项后再发布`)
  } catch (e) {
    // 拦截器已提示
  }
}

/* ==================== 校验规则 ==================== */

/**
 * 外包模式的卡片文案（DEMA1）：模式决定第 2/3 步字段、验收粒度与报价口径
 */
const MODE_CARDS = [
  {
    code: 'EPISODE',
    title: '按集成片',
    desc: '整集外包：一集一结算，接单方交完成片',
    tags: ['填集数 + 单集时长', '按集报价', '验收粒度固定按集']
  },
  {
    code: 'MATERIAL',
    title: '按素材',
    desc: '按镜头 / 张 / 条计量外包：按数量报价，分批结算',
    tags: ['填素材单位 + 总数', '可填 A/B/C 分级', '按区间 / 全部结算']
  }
]

const isEpisodeMode = computed(() => form.outsourceMode === 'EPISODE')
const isMaterialMode = computed(() => !isEpisodeMode.value)

/** A/B/C 配比合计（按素材时与素材总数互校） */
const shotRatioTotal = computed(() => num(form.shotA) + num(form.shotB) + num(form.shotC))

/** 总素材量：按素材看素材总数，按集成片看镜头合计（通常为 0） */
const shotTotal = computed(() => (isEpisodeMode.value ? shotRatioTotal.value : num(form.materialTotal)))

/** 成片总时长（秒 / 分钟），按集成片模式展示 */
const totalSeconds = computed(() => num(form.episodeCount) * num(form.episodeDuration))
const totalMinutes = computed(() => (totalSeconds.value / 60).toFixed(1))

/**
 * DEMA13：内容类型由后端按「外包模式 + 交付类型 + 素材单位」推导，前端只展示（不让用户选）
 * 图片 张 / 视频 条 / 镜头 镜 / 文案 篇
 */
const ctInfo = computed(() =>
  contentTypeInfo({
    outsourceMode: form.outsourceMode,
    deliverType: form.deliverType,
    materialUnit: form.materialUnit
  })
)
const ctLabel = computed(() => ctInfo.value.label)
const unitText = computed(() => ctInfo.value.unit)

/** A/B/C 标题与说明：按内容类型换口径（图片=质量分级、视频=条数分级、镜头=难度配比、文案=篇幅分级） */
const abcTitle = computed(() => {
  switch (ctInfo.value.code) {
    case 'IMAGE':
      return 'A/B/C 图片质量分级（可选）'
    case 'VIDEO':
      return 'A/B/C 视频条数分级（可选）'
    case 'TEXT':
      return 'A/B/C 文案篇幅分级（可选）'
    default:
      return 'A/B/C 镜头配比（可选）'
  }
})
const abcTip = computed(() => {
  switch (ctInfo.value.code) {
    case 'IMAGE':
      return '按图片质量分三档：A 精修/关键图、B 常规图、C 简单图。填了才能算参考预算，不填按素材总数报价'
    case 'VIDEO':
      return '按视频条数分三档：A 重点镜头、B 常规、C 过渡/空镜。填了才能算参考预算，不填按素材总数报价'
    case 'TEXT':
      return '按文案篇幅分三档：A 重点段落、B 常规段落、C 过场/说明。填了才能算参考预算，不填按素材总数报价'
    default:
      return '按镜头难度分三档：A 关键情绪/特写、B 常规叙事、C 过场空镜。填了才能算参考预算，不填按素材总数报价'
  }
})
/** 三档的展示文案随素材单位变化（A/B/C 的含义不同） */
const levelDefs = computed(() => {
  const u = form.materialUnit
  if (u === 'IMAGE') {
    return [
      { key: 'shotA', priceKey: 'priceA', label: 'A 级', desc: '精修 / 关键图' },
      { key: 'shotB', priceKey: 'priceB', label: 'B 级', desc: '常规图' },
      { key: 'shotC', priceKey: 'priceC', label: 'C 级', desc: '简单图' }
    ]
  }
  if (u === 'VIDEO') {
    return [
      { key: 'shotA', priceKey: 'priceA', label: 'A 级', desc: '重点镜头' },
      { key: 'shotB', priceKey: 'priceB', label: 'B 级', desc: '常规' },
      { key: 'shotC', priceKey: 'priceC', label: 'C 级', desc: '过渡 / 空镜' }
    ]
  }
  return SHOT_LEVELS
})
/** 验收粒度展示名：图片=按张（一张一单元）、视频=按条（一条一单元），镜头=按区间 */
function granLabel(g) {
  if (g.code === 'RANGE' && form.materialUnit === 'IMAGE') return '按张（一张一单元）'
  if (g.code === 'RANGE' && form.materialUnit === 'VIDEO') return '按条（一条一单元）'
  return g.name
}
/** 素材单位切换：图片/视频默认「一张/一条一单元」（RANGE + 1），镜头默认 50 镜一结 */
function onMaterialUnitChange() {
  if (form.materialUnit === 'IMAGE' || form.materialUnit === 'VIDEO') {
    form.acceptGranularity = 'RANGE'
    form.rangeSize = 1
  } else if (form.rangeSize === 1) {
    form.rangeSize = 50
  }
  recalc()
}

/** 素材单位的中文名，用于「共 200 镜」这类文案 */
const materialUnitName = computed(() => {
  const hit = (options.value.materialUnits || []).find((u) => u.code === form.materialUnit)
  if (hit) return hit.name
  return { SHOT: '镜头', IMAGE: '张', VIDEO: '条' }[form.materialUnit] || '镜头'
})

const hasPrices = computed(() => est.value.priceA !== undefined && est.value.priceA !== null)

function num(v) {
  const n = Number(v)
  return Number.isNaN(n) ? 0 : n
}

const rules = {
  title: [{ required: true, message: '请填写剧名 / 项目名', trigger: 'blur' }],
  deliverType: [{ required: true, message: '请选择交付类型', trigger: 'change' }],
  acceptGranularity: [{ required: true, message: '请选择验收粒度', trigger: 'change' }],
  episodeCount: [
    {
      validator: (rule, value, cb) => {
        if (!isEpisodeMode.value) return cb()
        if (!num(value)) return cb(new Error('按集成片必须填写集数（至少 1 集）'))
        cb()
      },
      trigger: 'change'
    }
  ],
  episodeDuration: [
    {
      validator: (rule, value, cb) => {
        if (!isEpisodeMode.value) return cb()
        if (!num(value)) return cb(new Error('按集成片必须填写单集时长'))
        cb()
      },
      trigger: 'change'
    }
  ],
  materialUnit: [
    {
      validator: (rule, value, cb) => {
        if (isEpisodeMode.value) return cb()
        if (!value) return cb(new Error('请选择素材单位（镜头 / 张 / 条）'))
        cb()
      },
      trigger: 'change'
    }
  ],
  materialTotal: [
    {
      validator: (rule, value, cb) => {
        if (isEpisodeMode.value) return cb()
        if (num(value) <= 0 && shotRatioTotal.value <= 0) {
          return cb(new Error('请填写素材总数，或填写 A/B/C 配比且合计大于 0'))
        }
        cb()
      },
      trigger: 'change'
    }
  ],
  shotA: [
    {
      validator: (rule, value, cb) => {
        if (isEpisodeMode.value) return cb()
        if (shotTotal.value <= 0) return cb(new Error('素材数量至少 1，请填写素材总数或 A/B/C 配比'))
        cb()
      },
      trigger: 'change'
    }
  ],
  budgetMin: [
    {
      validator: (rule, value, cb) => {
        if (!num(value) || !num(form.budgetMax)) return cb(new Error('请填写预算下限与上限'))
        if (num(value) > num(form.budgetMax)) return cb(new Error('预算下限不能大于上限'))
        cb()
      },
      trigger: 'change'
    }
  ],
  budgetMax: [
    {
      validator: (rule, value, cb) => {
        if (!num(value)) return cb(new Error('请填写预算上限'))
        if (num(form.budgetMin) && num(form.budgetMin) > num(value)) return cb(new Error('预算上限不能小于下限'))
        cb()
      },
      trigger: 'change'
    }
  ],
  deliveryDays: [{ required: true, message: '请填写期望交期', trigger: 'change' }]
}

/**
 * 粒度选项按环节过滤：剧本只能整批；按素材模式下「按集」不再是粒度（按集已升级为外包模式），
 * 只保留「按区间 / 全部」，避免「模式按素材 + 粒度按集」这种自相矛盾的组合。
 */
const granularityOptions = computed(() => {
  const all = options.value.acceptGranularities || []
  const allow = {
    SCRIPT: ['WHOLE'],
    IMAGE: ['RANGE', 'ALL'],
    SETTING: ['RANGE', 'ALL'],
    STORYBOARD: ['RANGE', 'ALL'],
    VIDEO: ['RANGE', 'ALL'],
    VOICE: ['RANGE', 'ALL'],
    PACKAGE: ['ALL']
  }[form.deliverType] || ['RANGE']
  const list = all.filter((g) => allow.includes(g.code))
  return list.length ? list : all.filter((g) => g.code !== 'EPISODE')
})

const granularityHint = computed(() => {
  if (isEpisodeMode.value) return '按集成片模式固定按集验收：每集全部通过即结算该集'
  const map = {
    RANGE: `每 N ${materialUnitName.value} 为一个验收单元，该单元全部通过即结算，接单方可多单元并行交付`,
    EPISODE: '每集全部镜头通过即结算该集，适合按集排产的项目',
    ALL: '全部素材通过后一次性结算，适合整批交付',
    WHOLE: '剧本是连续叙事，必须整批验收，拆开判不了好坏'
  }
  return map[form.acceptGranularity] || ''
})

/** 预算 vs 建议区间：只提示不阻断 */
const budgetVsSuggest = computed(() => {
  const min = num(form.budgetMin)
  const max = num(form.budgetMax)
  const sMin = num(est.value.budgetMin)
  const sMax = num(est.value.budgetMax)
  if (!min || !max || !sMin || !sMax) return null
  const mid = (min + max) / 2
  if (mid < sMin) return { type: 'warning', text: '预算低于建议区间，可能没人投递' }
  if (mid > sMax) return { type: 'danger', text: '预算高于建议区间，注意成本' }
  return { type: 'success', text: '预算落在建议区间内' }
})

/* ==================== 试算 ==================== */

function lvSubtotal(priceKey, qtyKey) {
  const p = num(est.value[priceKey])
  if (!p) return null
  return p * num(form[qtyKey])
}

function recalc() {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    try {
      est.value = await estimate({
        outsourceMode: form.outsourceMode,
        deliverType: form.deliverType,
        episodeCount: num(form.episodeCount),
        episodeDuration: num(form.episodeDuration),
        materialUnit: form.materialUnit,
        materialTotal: num(form.materialTotal),
        shotA: num(form.shotA),
        shotB: num(form.shotB),
        shotC: num(form.shotC),
        deliveryDays: num(form.deliveryDays),
        acceptGranularity: form.acceptGranularity,
        rangeSize: form.rangeSize
      })
    } catch (e) {
      // 试算是辅助信息，失败不打断填写，保留上一次结果
    }
  }, 240)
}

/** 改 A/B/C 配比：按素材模式下素材总数跟着配比合计走（用户可再手动改总数覆盖） */
function onShotChange() {
  stepError.value = -1
  if (isMaterialMode.value) form.materialTotal = shotRatioTotal.value
  recalc()
}

/** 手动改素材总数：以总数与配比合计的大值为准，避免「总数 0 配比 200」这种矛盾数据 */
function onMaterialTotalChange() {
  stepError.value = -1
  recalc()
}

/**
 * 切换外包模式：字段与粒度随之切换
 * - 按集成片：粒度固定按集，镜头配比不再参与校验
 * - 按素材：粒度回到区间/全部，素材总数按配比合计补齐
 */
function onModeChange(code) {
  if (form.outsourceMode === code) return
  form.outsourceMode = code
  stepError.value = -1
  if (code === 'EPISODE') {
    form.acceptGranularity = form.deliverType === 'SCRIPT' ? 'WHOLE' : 'EPISODE'
  } else {
    const allow = granularityOptions.value.map((g) => g.code)
    if (!allow.includes(form.acceptGranularity)) form.acceptGranularity = allow[0] || 'RANGE'
    if (!num(form.materialTotal)) form.materialTotal = shotRatioTotal.value
  }
  formRef.value?.clearValidate(['shotA', 'acceptGranularity', 'materialUnit', 'materialTotal', 'episodeCount', 'episodeDuration'])
  recalc()
}

function onTypeChange() {
  // 环节切换后，原粒度可能不再适用，自动落到首个合法项（按集成片模式固定按集）
  if (isEpisodeMode.value) {
    form.acceptGranularity = form.deliverType === 'SCRIPT' ? 'WHOLE' : 'EPISODE'
    recalc()
    return
  }
  const allow = granularityOptions.value.map((g) => g.code)
  if (!allow.includes(form.acceptGranularity)) {
    form.acceptGranularity = allow[0] || 'RANGE'
  }
  recalc()
}

function applySuggestBudget() {
  if (!est.value.budgetMin) return
  form.budgetMin = Number(est.value.budgetMin)
  form.budgetMax = Number(est.value.budgetMax)
  ElMessage.success('已按建议区间填入，仍可手动调整')
}

/* ==================== 基准 ==================== */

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

/* ==================== 分步与校验 ==================== */

/** 步骤级业务规则（表单规则之外）：返回错误文案即阻断 */
function stepGuard(i) {
  if (i === 1) {
    if (isEpisodeMode.value) {
      if (!num(form.episodeCount)) return '按集成片必须填写集数（至少 1 集）'
      if (!num(form.episodeDuration)) return '按集成片必须填写单集时长'
    } else if (num(form.materialTotal) <= 0 && shotRatioTotal.value <= 0) {
      return '按素材必须填写素材总数，或填写 A/B/C 配比且合计大于 0'
    }
    const ok = form.baselines.some((b) => b.fileUrl && ['CHARACTER', 'STYLE'].includes(b.fileType))
    if (!ok) return '请至少添加 1 条「角色设定」或「画风参考」并填写文件地址'
    if (form.referenceDrama && (form.ipAuthorized !== 1 || !form.ipLicenseUrl)) {
      return '填写了参考剧集，属于改编类需求，必须提供 IP 授权证明'
    }
  }
  if (i === 2) {
    if (num(form.budgetMin) > num(form.budgetMax)) return '预算下限不能大于预算上限'
    if (isEpisodeMode.value && (!num(form.budgetMin) || !num(form.budgetMax))) {
      return '按集成片必须填写预算区间（按集报价）'
    }
  }
  return ''
}

async function next() {
  const fields = stepFields(step.value)
  if (fields.length) {
    try {
      await formRef.value.validateField(fields)
    } catch (e) {
      stepError.value = step.value
      ElMessage.warning('本步还有必填项未完成，请按红字提示补全')
      return
    }
  }
  const msg = stepGuard(step.value)
  if (msg) {
    stepError.value = step.value
    ElMessage.warning(msg)
    return
  }
  stepError.value = -1
  step.value = Math.min(step.value + 1, 3)
  if (step.value === 2) recalc()
  await nextTick()
}

/** 提交前：逐步骤校验并定位到第一个出错步骤 */
async function validateAll() {
  for (let i = 0; i < STEP_COUNT; i++) {
    const fields = stepFields(i)
    if (!fields.length) continue
    try {
      await formRef.value.validateField(fields)
    } catch (e) {
      return i
    }
  }
  for (let i = 0; i < STEP_COUNT; i++) {
    if (stepGuard(i)) return i
  }
  return -1
}

/**
 * 提交体：按模式裁剪字段，避免把另一种模式的残留值带到后端
 * - 按集成片：镜头配比与素材字段清空（后端也会清），验收粒度固定
 * - 按素材：素材总数以「总数 / 配比合计」的较大值为准
 */
function buildPayload() {
  const base = { ...form }
  if (isEpisodeMode.value) {
    base.shotA = 0
    base.shotB = 0
    base.shotC = 0
    base.materialUnit = null
    base.materialTotal = null
    base.acceptGranularity = form.deliverType === 'SCRIPT' ? 'WHOLE' : 'EPISODE'
  } else {
    base.materialTotal = Math.max(num(form.materialTotal), shotRatioTotal.value)
    if (!base.materialUnit) base.materialUnit = 'SHOT'
  }
  return base
}

async function submit(draft) {
  if (!draft) {
    const bad = await validateAll()
    if (bad !== -1) {
      step.value = bad
      stepError.value = bad
      ElMessage.warning(`第 ${bad + 1} 步「${STEP_TITLES[bad]}」还有必填项未完成`)
      return
    }
    const guard = stepGuard(1) || stepGuard(2)
    if (guard) {
      ElMessage.warning(guard)
      return
    }
    try {
      await ElMessageBox.confirm(confirmText.value, '确认发布这条需求？', {
        confirmButtonText: '确认发布',
        cancelButtonText: '再检查一下',
        type: 'warning',
        dangerouslyUseHTMLString: false
      })
    } catch (e) {
      return
    }
  }

  saving.value = true
  try {
    const payload = { ...buildPayload(), draft, baselines: form.baselines.filter((b) => b.fileUrl) }
    const id = await saveDemand(payload)
    if (!draft) clearLocalDraft()
    ElMessage.success(editing.value ? '修改已保存' : draft ? '已存草稿' : '需求已发布，正在接收接单申请')
    router.replace(draft && !editing.value ? '/demand/list?status=DRAFT' : `/demand/detail/${id}`)
  } catch (e) {
    // 拦截器已提示
  } finally {
    saving.value = false
  }
}

const confirmText = computed(() =>
  [
    `标题：${form.title || '-'}`,
    `外包模式：${modeName.value}`,
    `环节：${deliverTypeName.value}`,
    isEpisodeMode.value
      ? `集数：${form.episodeCount} 集 × ${form.episodeDuration} 秒（共 ${form.episodeCount} 个交付单元，按集验收）`
      : `素材：${shotTotal.value} ${materialUnitName.value}（验收粒度：${granularityName.value}）`,
    `预算：${money(form.budgetMin)} ~ ${money(form.budgetMax)}`,
    `交期：${form.deliveryDays} 天`,
    '',
    '发布后需求进入「招募中」，接单方即可投递；配比与预算不能直接修改。'
  ].join('\n')
)

const deliverTypeName = computed(() => nameOf(options.value.deliverTypes, form.deliverType))
const granularityName = computed(() => nameOf(options.value.acceptGranularities, form.acceptGranularity))
const modeName = computed(() => {
  const hit = (options.value.outsourceModes || []).find((m) => m.code === form.outsourceMode)
  return hit ? hit.name : form.outsourceMode === 'EPISODE' ? '按集成片' : '按素材'
})

function nameOf(list, code) {
  const hit = (list || []).find((o) => o.code === code)
  return hit ? hit.name : code || '-'
}

/* ==================== 确认预览 ==================== */

const previewGroups = computed(() => [
  {
    title: '基础信息',
    items: [
      { label: '外包模式', value: modeName.value },
      { label: '剧名/项目名', value: form.title },
      { label: '交付类型', value: deliverTypeName.value },
      { label: '题材', value: [form.themeGroup, form.theme].filter(Boolean).join(' · ') },
      { label: '画风', value: form.style },
      { label: '目标平台', value: form.targetPlatform },
      { label: '画幅/分辨率', value: [form.aspectRatio, form.resolution].filter(Boolean).join(' · ') },
      { label: '参考剧集', value: form.referenceDrama },
      { label: '项目背景', value: form.background }
    ]
  },
  {
    title: '创作要求',
    items: isEpisodeMode.value
      ? [
        { label: '集数 / 时长', value: `${form.episodeCount} 集 × ${form.episodeDuration} 秒（约 ${totalMinutes.value} 分钟）` },
        { label: '角色数', value: `${form.characterCount} 个` },
        { label: '交付单元', value: `${form.episodeCount} 个（一集一结算）` },
        { label: '验收粒度', value: '按集（按集成片固定）' },
        { label: '免费返工', value: `${form.reworkLimit} 次` },
        { label: '一致性基准', value: form.baselines.filter((b) => b.fileUrl).map((b) => b.name || b.fileType).join('、') },
        { label: '色调要求', value: form.toneRequirement },
        { label: '禁用元素', value: form.forbiddenElements },
        { label: 'IP 授权', value: form.ipAuthorized === 1 ? `已有授权（${form.ipLicenseUrl || '未填地址'}）` : '原创' }
      ]
      : [
        { label: '素材单位', value: materialUnitName.value },
        { label: '素材总数', value: `${shotTotal.value} ${materialUnitName.value}` },
        { label: 'A/B/C 配比', value: shotRatioTotal.value > 0 ? `A ${form.shotA} / B ${form.shotB} / C ${form.shotC}` : '未填（按素材总数报价）' },
        { label: '集数 / 时长', value: form.episodeCount ? `${form.episodeCount} 集 × ${form.episodeDuration || '-'} 秒（参考）` : '未填' },
        { label: '角色数', value: `${form.characterCount} 个` },
        { label: '验收粒度', value: granularityName.value + (form.acceptGranularity === 'RANGE' ? `（每 ${form.rangeSize} 镜）` : '') },
        { label: '免费返工', value: `${form.reworkLimit} 次` },
        { label: '一致性基准', value: form.baselines.filter((b) => b.fileUrl).map((b) => b.name || b.fileType).join('、') },
        { label: '色调要求', value: form.toneRequirement },
        { label: '禁用元素', value: form.forbiddenElements },
        { label: 'IP 授权', value: form.ipAuthorized === 1 ? `已有授权（${form.ipLicenseUrl || '未填地址'}）` : '原创' }
      ]
  },
  {
    title: '预算与交期',
    items: [
      { label: '参考价', value: est.value.refAmount ? money(est.value.refAmount) : isEpisodeMode.value ? '按集报价（平台暂无指导价）' : '' },
      { label: '建议区间', value: est.value.budgetMin ? `${money(est.value.budgetMin)} ~ ${money(est.value.budgetMax)}` : '' },
      { label: '预算区间', value: `${money(form.budgetMin)} ~ ${money(form.budgetMax)}` },
      { label: '期望交期', value: `${form.deliveryDays} 天` },
      { label: '交付清单', value: form.deliverList },
      { label: '交付格式', value: form.fileFormat },
      { label: '授权范围', value: form.authorizationScope },
      { label: '署名 / 保密', value: [form.signatureRequired ? '需署名' : '', form.confidential ? '保密项目' : ''].filter(Boolean).join(' · ') },
      { label: '备案状态', value: form.filingStatus }
    ]
  }
])

/* ==================== 本地草稿 ==================== */

function saveLocalDraft() {
  if (editing.value) return
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data: { ...form } }))
  } catch (e) {
    // 隐私模式/超额时静默失败，不影响填写
  }
}

function clearLocalDraft() {
  localStorage.removeItem(DRAFT_KEY)
  draftRestoredAt.value = ''
}

function loadLocalDraft() {
  const raw = localStorage.getItem(DRAFT_KEY)
  if (!raw) return false
  try {
    const parsed = JSON.parse(raw)
    const data = parsed?.data
    if (!data) return false
    Object.keys(form).forEach((k) => {
      if (data[k] !== undefined && data[k] !== null) form[k] = data[k]
    })
    if (!Array.isArray(form.baselines)) form.baselines = []
    const d = parsed.savedAt ? new Date(parsed.savedAt) : null
    draftRestoredAt.value = d && !Number.isNaN(d.getTime())
      ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      : ''
    return true
  } catch (e) {
    localStorage.removeItem(DRAFT_KEY)
    return false
  }
}

function resetAll() {
  clearLocalDraft()
  Object.assign(form, blankForm())
  formRef.value?.clearValidate()
  step.value = 0
  recalc()
}

watch(
  form,
  () => {
    if (editing.value) return
    clearTimeout(draftTimer)
    draftTimer = setTimeout(saveLocalDraft, 700)
  },
  { deep: true }
)

/* ==================== 编辑态 ==================== */

const EDIT_FIELDS = [
  'title', 'deliverType', 'outsourceMode', 'theme', 'themeGroup', 'targetPlatform', 'background', 'referenceDrama',
  'style', 'aspectRatio', 'resolution', 'episodeCount', 'episodeDuration', 'materialUnit', 'materialTotal',
  'shotA', 'shotB', 'shotC',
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
  // 历史需求没有 outsource_mode / material_total：按「按素材」兜底，总数取镜头合计
  if (!form.outsourceMode) form.outsourceMode = 'MATERIAL'
  if (!form.materialUnit) form.materialUnit = 'SHOT'
  if (!num(form.materialTotal)) form.materialTotal = shotRatioTotal.value
  form.baselines = (data.baselines || []).map((b, i) => ({
    fileType: b.fileType,
    name: b.name,
    fileUrl: b.fileUrl,
    remark: b.remark,
    sort: b.sort == null ? i : b.sort
  }))
}

function onResize() {
  narrow.value = window.innerWidth < 768
}

onMounted(async () => {
  window.addEventListener('resize', onResize)
  options.value = await getOptions()
  if (editing.value) {
    try {
      await loadForEdit()
    } catch (e) {
      ElMessage.error('需求不存在或已被删除')
      router.replace('/demand/list')
      return
    }
  } else {
    loadLocalDraft()
  }
  recalc()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  clearTimeout(timer)
  clearTimeout(draftTimer)
})
</script>

<style scoped lang="scss">
.head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

// 从模板回填后的提示条：逐条列出需要重选 / 重填的字段
.notice-bar {
  margin-bottom: 12px;

  .notice-head {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .notice-list {
    margin: 6px 0 0;
    padding-left: 18px;
    font-size: 12.5px;
    line-height: 1.9;

    li {
      list-style: disc;
    }
  }

  .notice-val {
    color: #a0a6b8;
  }
}

.steps {
  background: #fff;
  border-radius: 8px;
  padding: 18px 20px;
  margin-bottom: 14px;
  border: 1px solid #eef0f5;
}

.draft-bar {
  margin-bottom: 12px;

  :deep(.el-alert__title) {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

.form-body {
  min-height: 420px;
}

.step-body {
  padding: 4px 2px 8px;
}

/* 外包模式选择：两张卡片，选中态用主色描边 + 浅底 */
.mode-block {
  margin-bottom: 18px;

  .mode-title {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin-bottom: 10px;

    .mt-main {
      font-size: 14px;
      font-weight: 600;
      color: #1f2430;

      &::before {
        content: '*';
        color: #f56c6c;
        margin-right: 4px;
      }
    }

    .mt-sub {
      font-size: 11.5px;
      color: #a0a6b8;
    }
  }
}

.mode-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
}

.mode-card {
  border: 1px solid #e6e9f2;
  border-radius: 10px;
  padding: 12px 14px;
  cursor: pointer;
  background: #fafbfe;
  transition: all 0.15s;

  &:hover {
    border-color: #b9cdf8;
  }

  &.active {
    border-color: #4b7bec;
    background: #f3f7ff;
    box-shadow: 0 0 0 2px rgba(75, 123, 236, 0.08);
  }

  .mc-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;

    b {
      font-size: 13.5px;
      color: #1f2430;
    }
  }

  .mc-desc {
    font-size: 12px;
    color: #5b6273;
    line-height: 1.7;
  }

  .mc-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;

    span {
      font-size: 11px;
      color: #6b7280;
      background: #fff;
      border: 1px solid #eef0f5;
      border-radius: 10px;
      padding: 1px 8px;
    }
  }
}

.mt4 {
  margin-top: 4px;
}

.hint {
  font-size: 11.5px;
  color: #a0a6b8;
  line-height: 1.7;
  margin-top: 4px;

  &.inline {
    margin: 0;
  }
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

.ml16 {
  margin-left: 16px;
}

.muted {
  color: #8d94a6;
}

.inline-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  width: 100%;
}

.grow {
  flex: 1;
  min-width: 120px;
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
    color: #8d94a6;
    margin-top: 6px;
    line-height: 1.6;
  }
}

.shot-sum {
  font-size: 13px;
  color: #1f2430;

  b {
    font-size: 15px;
    color: #4b7bec;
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
  flex-wrap: wrap;
}

.bl-type {
  width: 120px;
}

.bl-name {
  width: 180px;
}

.baseline-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}

.est-card {
  border: 1px solid #e3ebfd;
  border-radius: 10px;
  background: linear-gradient(180deg, #f6f9ff 0%, #fff 60%);
  padding: 14px 16px;
}

.est-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 10px;

  .est-title {
    font-size: 14px;
    font-weight: 600;
    color: #1f2430;
  }

  .est-sub {
    font-size: 11.5px;
    color: #8d94a6;
  }
}

.est-formula {
  font-size: 13px;
  color: #4a5064;
  line-height: 1.9;
  background: #fff;
  border: 1px dashed #dbe6fd;
  border-radius: 8px;
  padding: 8px 12px;

  b {
    font-size: 16px;
    color: #e6543f;
  }
}

.est-grid {
  margin-top: 12px;
}

.est-item {
  background: #fff;
  border: 1px solid #eef0f5;
  border-radius: 8px;
  padding: 10px 12px;
  margin-bottom: 8px;

  .k {
    font-size: 11.5px;
    color: #8d94a6;
  }

  .v {
    font-size: 16px;
    font-weight: 600;
    color: #1f2430;
    margin: 4px 0 2px;
  }

  .s {
    font-size: 11px;
    color: #b4b9c9;
  }
}

.budget-tools {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin: -4px 0 4px;
}

.preview-group {
  margin-bottom: 14px;

  .pv-title {
    font-size: 13px;
    font-weight: 600;
    color: #1f2430;
    margin-bottom: 8px;
    padding-left: 8px;
    border-left: 3px solid #4b7bec;
    line-height: 1.2;
  }
}

.pv-empty {
  color: #b4b9c9;
}

.pv-check {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 4px;
}

.form-footer {
  display: flex;
  justify-content: center;
  gap: 12px;
  padding-top: 20px;
  border-top: 1px solid #f4f5f9;
  margin-top: 8px;
  flex-wrap: wrap;
}

@media (max-width: 767px) {
  .steps {
    padding: 12px 8px;

    :deep(.el-step__title) {
      font-size: 11px;
      line-height: 1.4;
    }
  }

  .form-footer {
    position: sticky;
    bottom: 0;
    background: #fff;
    padding: 10px 0;
    z-index: 5;
  }
}
</style>

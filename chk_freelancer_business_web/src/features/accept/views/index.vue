<template>
  <div class="page accept-page" v-loading="loading">
    <div class="page-header">
      <div>
        <div class="title">
          {{ panel.title }}
          <el-tag size="small" :type="unitStatusType(panel.unitStatus)" style="margin-left: 8px">
            {{ panel.unitStatusDesc }}
          </el-tag>
        </div>
        <div class="sub">
          {{ panel.orderNo }} · {{ panel.unitName }} · 本段 {{ money(panel.unitTotalAmount) }}
          <el-tag
            size="small"
            effect="plain"
            :type="isEpisode ? 'warning' : 'info'"
            style="margin-left: 8px"
          >
            {{ isEpisode ? '按集成片 · 按集验收' : `按素材 · 按${ct.label}验收` }}
          </el-tag>
        </div>
      </div>
      <div class="head-actions">
        <el-button
          v-if="deliverPkg"
          type="primary"
          plain
          :loading="pkgDownloading"
          @click="onDownloadPackage"
        >
          下载交付包 ZIP
        </el-button>
        <el-button @click="$router.push(`/order/detail/${panel.orderId}`)">返回订单</el-button>
      </div>
    </div>

    <!-- 倒计时只在「待验收」单元展示：已结算、返工中、待交付等都不该再提示自动验收 -->
    <el-alert
      v-if="panel.hoursToAutoAccept !== null && panel.hoursToAutoAccept !== undefined && panel.unitStatus === 'WAIT_ACCEPT'"
      :type="panel.hoursToAutoAccept < 48 ? 'warning' : 'info'"
      show-icon
      :closable="false"
      class="mb12"
    >
      <template #title>
        距自动验收还剩 <b>{{ countdown(panel.hoursToAutoAccept) }}</b>。
        <el-link v-if="panel.canExtend" type="primary" :underline="false" style="margin-left: 8px" @click="extend">
          申请延期 3 天
        </el-link>
        <span v-else-if="panel.extended === 1" class="text-muted" style="margin-left: 8px">（已延期过一次）</span>
      </template>
    </el-alert>

    <!-- 单元切换（按素材） -->
    <div class="unit-tabs page-card mb12" v-if="!isEpisode">
      <div
        v-for="u in panel.units || []"
        :key="u.id"
        class="unit-tab"
        :class="{ active: u.id === panel.unitId }"
        @click="switchUnit(u.id)"
      >
        <div class="u-name">{{ u.name }}</div>
        <div class="u-meta">
          <span class="ok">{{ u.passed }}</span> / <span class="danger">{{ u.rework }}</span> /
          <span>{{ u.waitAccept }}</span> / <span class="muted">{{ u.waitDeliver }}</span>
        </div>
      </div>
    </div>

    <!-- 进度条 -->
    <div class="page-card mb12 progress-card">
      <div class="progress-left">
        <el-progress :percentage="panel.progressPercent || 0" :stroke-width="10" />
        <div class="progress-meta" v-if="isEpisode">
          通过 <b class="ok">{{ panel.episodePassed || 0 }}</b> · 需修改 <b class="danger">{{ panel.episodeRework || 0 }}</b> ·
          待验收 <b>{{ panel.episodeWaitAccept || 0 }}</b> · 待交付 <b class="muted">{{ panel.episodeWaitDeliver || 0 }}</b>
          （共 {{ panel.episodeTotal || 0 }} 集）
        </div>
        <div class="progress-meta" v-else>
          通过 <b class="ok">{{ panel.passed }}</b> · 需修改 <b class="danger">{{ panel.rework }}</b> ·
          待验收 <b>{{ panel.waitAccept }}</b> · 待交付 <b class="muted">{{ panel.deliverable }}</b>
          （共 {{ panel.total }} {{ unit }}）
        </div>
      </div>
      <div class="progress-right">
        <div class="unlock">
          已解锁 <b>{{ money(panel.unlockedAmount) }}</b>
          <span class="muted">/ 本段 {{ money(panel.unitTotalAmount) }}</span>
        </div>
        <div class="unlock-tip">
          {{ panel.unlockedAmount > 0 ? (isEpisode ? '本集已通过，已触发结算' : '本段全部通过，已触发结算') : (isEpisode ? '本集未通过，暂不解冻' : '本段未全部通过，暂不解冻') }}
        </div>
      </div>
    </div>

    <!-- ========== 按集成片：整单集清单（不出现镜头网格） ========== -->
    <el-row :gutter="12" v-if="isEpisode">
      <el-col :span="15">
        <div class="page-card">
          <div class="card-head">
            <span class="card-title">按集验收（{{ panel.episodeTotal || 0 }} 集）</span>
            <span class="dim">一集一个结论：通过即结算本集；驳回占该集 1 次免费返工</span>
          </div>
          <div class="ep-grid">
            <div
              v-for="ep in panel.episodes || []"
              :key="ep.unitId"
              class="ep-card"
              :class="[String(ep.status).toLowerCase(), { selected: ep.unitId === panel.unitId }]"
              @click="switchUnit(ep.unitId)"
            >
              <div class="ep-head">
                <span class="ep-no">第 {{ ep.episodeNo }} 集</span>
                <el-tag size="small" :type="unitStatusType(ep.status)">{{ ep.statusDesc }}</el-tag>
              </div>
              <div class="ep-media">
                <video v-if="isVideoUrl(ep.videoUrl)" :src="ep.videoUrl" preload="metadata" muted />
                <img v-else-if="ep.previewUrl" :src="ep.previewUrl" @error="hideImg" />
                <div v-else class="ph">{{ ep.status === 'WAIT_DELIVER' ? '未交付' : '无成片' }}</div>
                <span class="ep-badge" :class="String(ep.status).toLowerCase()">{{ badgeText(ep.status) }}</span>
              </div>
              <div class="ep-meta">
                <span class="red">{{ money(ep.amount) }}</span>
                <span class="dim">
                  <template v-if="ep.version">v{{ ep.version }} · 共 {{ ep.versionCount }} 版 · </template>
                  返工 {{ ep.reworkUsed }}/{{ ep.reworkUsed + ep.reworkLeft }}
                </span>
              </div>
              <div v-if="ep.deliverRemark" class="ep-remark">备注：{{ ep.deliverRemark }}</div>
              <div v-if="ep.rejectReason" class="ep-reject">
                {{ ep.rejectType ? ep.rejectType + '：' : '' }}{{ ep.rejectReason }}
              </div>
            </div>
            <el-empty v-if="!panel.episodes?.length" description="该订单还没有集" />
          </div>
        </div>
      </el-col>

      <el-col :span="9">
        <div class="page-card detail-card" v-if="currentEpisode">
          <div class="card-head">
            <span class="card-title">第 {{ currentEpisode.episodeNo }} 集</span>
            <div class="head-right">
              <el-tag v-if="currentEpisode.version" size="small" effect="plain" class="ver-tag">
                v{{ currentEpisode.version }}<span v-if="currentEpisode.versionCount > 1"> · 共 {{ currentEpisode.versionCount }} 版</span>
              </el-tag>
              <el-tag size="small" :type="unitStatusType(currentEpisode.status)">{{ currentEpisode.statusDesc }}</el-tag>
            </div>
          </div>

          <div class="ep-player">
            <video v-if="isVideoUrl(currentEpisode.videoUrl)" :src="currentEpisode.videoUrl" controls />
            <img v-else-if="currentEpisode.previewUrl" :src="currentEpisode.previewUrl" @error="hideImg" />
            <div v-else class="ph">{{ currentEpisode.status === 'WAIT_DELIVER' ? '尚未交付' : '无成片' }}</div>
            <div class="watermark" v-if="currentEpisode.videoUrl && !currentEpisode.canViewOrigin">
              <span v-for="i in 12" :key="i">辰漫坊 · 未验收预览</span>
            </div>
          </div>

          <div class="ep-info">
            <div class="ep-row"><span>成片时长</span><b>{{ currentEpisode.duration ? currentEpisode.duration + ' 秒' : '—' }}</b></div>
            <div class="ep-row"><span>提交人 / 时间</span><b>{{ currentEpisode.submitterName || '—' }} · {{ fmtTime(currentEpisode.submitTime) }}</b></div>
            <div class="ep-row"><span>本集金额</span><b>{{ money(currentEpisode.amount) }}</b></div>
            <div class="ep-row"><span>返工次数</span><b>{{ currentEpisode.reworkUsed }} / {{ currentEpisode.reworkUsed + currentEpisode.reworkLeft }}</b></div>
            <div class="ep-row" v-if="currentEpisode.deliverRemark"><span>交付备注</span><b class="wrap">{{ currentEpisode.deliverRemark }}</b></div>
          </div>

          <div class="ep-files" v-if="currentEpisode.files?.length">
            <div class="anno-title">交付文件（{{ currentEpisode.files.length }}）</div>
            <div v-for="(f, i) in currentEpisode.files" :key="i" class="ep-file">
              <span class="cf-kind">{{ f.kind }}</span>
              <a :href="f.url" target="_blank" rel="noopener">{{ f.fileName || f.url }}</a>
            </div>
          </div>

          <div class="reject-info" v-if="currentEpisode.rejectReason">
            <div class="label">上次驳回</div>
            <div class="text">{{ currentEpisode.rejectType ? currentEpisode.rejectType + '：' : '' }}{{ currentEpisode.rejectReason }}</div>
          </div>

          <div class="shot-actions">
            <el-button
              style="flex: 1"
              :disabled="currentEpisode.locked || !currentEpisode.canReject || settledDisabled"
              v-perm="'order.accept'"
              @click="openReject(currentEpisode)"
            >
              本集需修改
            </el-button>
            <el-button
              style="flex: 1"
              type="primary"
              :disabled="!currentEpisode.canAccept || settledDisabled"
              v-perm="'order.accept'"
              @click="passEpisode(currentEpisode)"
            >
              本集通过
            </el-button>
          </div>
          <div v-if="settledDisabled" class="settled-tip detail-tip">已结算不可操作</div>

          <el-alert v-if="currentEpisode.locked" type="error" :closable="false" show-icon class="mt10">
            <template #title>本集免费返工次数已用尽，请选择「付费返工」或「接受当前交付」</template>
          </el-alert>
          <el-button
            v-if="currentEpisode.locked"
            type="warning"
            style="width: 100%; margin-top: 8px"
            @click="decisionVisible = true"
          >
            处理返工次数用尽
          </el-button>
        </div>
        <el-empty v-else description="选择左侧某一集查看成片" />
      </el-col>
    </el-row>

    <el-row :gutter="12" v-if="!isEpisode">
      <!-- 素材网格（DEMA13：按内容类型叫图片 / 视频 / 镜头 / 文案，不再写死「镜头」） -->
      <el-col :span="15">
        <div class="page-card">
          <div class="card-head">
            <span class="card-title">{{ ct.label }}（{{ panel.shots?.length || 0 }}）</span>
            <div class="batch">
              <el-tag size="small" :type="panel.locked ? 'danger' : 'info'" effect="plain">
                免费返工 {{ panel.reworkUsed }}/{{ panel.reworkLimit }}
              </el-tag>
              <el-button
                size="small"
                :disabled="panel.locked || settledDisabled"
                v-perm="'order.accept'"
                @click="batchAll(false)"
              >
                全部驳回
              </el-button>
              <el-button
                size="small"
                type="primary"
                :disabled="settledDisabled"
                v-perm="'order.accept'"
                @click="batchAll(true)"
              >
                全部通过
              </el-button>
              <span v-if="settledDisabled" class="settled-tip">已结算不可操作</span>
            </div>
          </div>

          <div class="shot-grid">
            <div
              v-for="s in panel.shots || []"
              :key="s.id"
              class="shot"
              :class="[s.status.toLowerCase(), { selected: s.id === selected?.id }]"
              @click="selected = s"
            >
              <div class="thumb">
                <img v-if="s.previewUrl" :src="s.previewUrl" @error="hideImg" />
                <div v-else class="ph">{{ s.status === 'WAIT_DELIVER' ? '未交付' : '无预览' }}</div>
                <span class="lv" :class="s.shotLevel">{{ s.shotLevel }}</span>
                <span class="badge" :class="s.status.toLowerCase()">{{ badgeText(s.status) }}</span>
              </div>
              <div class="no mono">{{ s.shotNo }}</div>
            </div>
            <el-empty v-if="!panel.shots?.length" :description="`该单元还没有${ct.label}`" />
          </div>
        </div>
      </el-col>

      <!-- 右侧详情 -->
      <el-col :span="9">
        <div class="page-card detail-card" v-if="selected">
          <div class="card-head">
            <span class="card-title mono">{{ selected.shotNo }}</span>
            <div class="head-right">
              <el-tag v-if="selected.version" size="small" effect="plain" class="ver-tag">
                v{{ selected.version }}<span v-if="selected.versionCount > 1"> · 共 {{ selected.versionCount }} 版</span>
              </el-tag>
              <el-tag size="small" :type="shotStatusType(selected.status)">{{ selected.statusDesc }}</el-tag>
            </div>
          </div>

          <div class="ver-bar" v-if="selected.canCompare">
            <span class="ver-tip">本次是第 {{ selected.version }} 版，可与上一版对比</span>
            <el-button size="small" type="primary" link @click="openCompare(selected)">新旧版本对比</el-button>
          </div>

          <div class="preview">
            <img v-if="selected.previewUrl" :src="selected.previewUrl" @error="hideImg" />
            <div v-else class="ph">{{ selected.status === 'WAIT_DELIVER' ? '尚未交付' : '无预览图' }}</div>
            <!-- 未通过前只给带水印预览 -->
            <div class="watermark" v-if="selected.previewUrl && !selected.canViewOrigin">
              <span v-for="i in 12" :key="i">辰漫坊 · 未验收预览</span>
            </div>
            <div class="origin-tip" v-if="selected.canViewOrigin">
              <el-icon><Unlock /></el-icon> 已通过，原件已解锁
            </div>
          </div>

          <div class="anno-list" v-if="selected.annotations?.length">
            <div class="anno-title">批注（{{ selected.annotations.length }}）</div>
            <div v-for="a in selected.annotations" :key="a.id" class="anno-item">
              <el-tag size="small" type="danger" effect="plain">{{ a.problemType }}</el-tag>
              <span class="anno-text">{{ a.content || '未填写说明' }}</span>
            </div>
          </div>

          <div class="reject-info" v-if="selected.rejectReason">
            <div class="label">上次驳回原因</div>
            <div class="text">{{ selected.rejectType }}：{{ selected.rejectReason }}</div>
          </div>

          <div class="shot-actions">
            <el-button
              style="flex: 1"
              :disabled="panel.locked || selected.status === 'WAIT_DELIVER' || settledDisabled"
              v-perm="'order.accept'"
              @click="openReject(selected)"
            >
              需修改
            </el-button>
            <el-button
              style="flex: 1"
              type="primary"
              :disabled="selected.status === 'WAIT_DELIVER' || selected.status === 'PASSED' || settledDisabled"
              v-perm="'order.accept'"
              @click="passOne(selected)"
            >
              通过
            </el-button>
          </div>
          <div v-if="settledDisabled" class="settled-tip detail-tip">已结算不可操作</div>

          <el-alert
            v-if="panel.locked"
            type="error"
            :closable="false"
            show-icon
            class="mt10"
          >
            <template #title>
              免费返工次数已用尽，请选择「付费返工」或「接受当前交付」
            </template>
          </el-alert>
          <el-button
            v-if="panel.locked"
            type="warning"
            style="width: 100%; margin-top: 8px"
            @click="decisionVisible = true"
          >
            处理返工次数用尽
          </el-button>
        </div>

        <el-empty v-else :description="`选择左侧${ct.label}查看详情`" />
      </el-col>
    </el-row>

    <!-- 返工记录：谁、何时、哪一镜、意见、免费/付费（可追溯，减少扯皮） -->
    <div class="page-card mt12" v-if="reworkRecords.length">
      <div class="card-head">
        <span class="card-title">返工记录（{{ reworkRecords.length }} 轮）</span>
        <span class="dim">按轮次留痕：谁驳回、哪几条、什么意见</span>
      </div>
      <el-table :data="reworkRecords" size="small" border>
        <el-table-column prop="roundNo" label="轮次" width="72" align="center" />
        <el-table-column :label="ct.label" min-width="170">
          <template #default="{ row }">
            <span v-if="row.shotNos && row.shotNos.length">{{ row.shotNos.join('、') }}</span>
            <span v-else class="dim">—</span>
          </template>
        </el-table-column>
        <el-table-column label="驳回意见" min-width="260">
          <template #default="{ row }">
            <div v-for="s in row.shots || []" :key="s.shotId" class="rw-line">
              <b>{{ s.shotNo }}</b> · {{ s.problemType || '—' }}<span v-if="s.content">：{{ s.content }}</span>
              <span class="dim" v-if="s.version">（v{{ s.version }}）</span>
            </div>
            <span v-if="!row.shots || !row.shots.length" class="dim">{{ row.reason || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="处理" width="110">
          <template #default="{ row }">
            <el-tag size="small" :type="row.decision === 'FREE' ? 'warning' : row.decision === 'PAID' ? 'danger' : 'success'">
              {{ row.decisionDesc }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="时间" width="150">
          <template #default="{ row }">{{ fmtTime(row.time) }}</template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 版本对比：图片并排看，视频各自播放 -->
    <el-dialog v-model="compareVisible" width="920px" top="6vh">
      <template #title>
        <span class="mono">{{ compareData?.shotNo || '' }}</span>
        <span class="dim" style="margin-left: 8px">新旧版本对比</span>
      </template>
      <div v-loading="compareLoading">
        <div class="cmp-toolbar" v-if="versionOptions.length">
          <span class="dim">旧版</span>
          <el-select v-model="compareForm.fromVersion" size="small" style="width: 120px" @change="reloadCompare">
            <el-option v-for="v in versionOptions" :key="v.version" :label="`v${v.version}`" :value="v.version" />
          </el-select>
          <span class="dim">→ 新版</span>
          <el-select v-model="compareForm.toVersion" size="small" style="width: 120px" @change="reloadCompare">
            <el-option v-for="v in versionOptions" :key="v.version" :label="`v${v.version}`" :value="v.version" />
          </el-select>
          <span class="dim cmp-hint">默认对比「最新版 vs 上一版」</span>
        </div>

        <div class="cmp-grid" v-if="compareData">
          <div class="cmp-col">
            <div class="cmp-title">
              旧版 v{{ compareData.from.version }}
              <span class="dim">{{ fmtTime(compareData.from.submitTime) }}</span>
            </div>
            <div class="cmp-media">
              <video v-if="isVideo(compareData.from)" :src="compareData.from.videoUrl" controls />
              <img v-else-if="compareData.from.previewUrl" :src="compareData.from.previewUrl" @error="hideImg" />
              <div v-else class="ph">无预览</div>
            </div>
            <div class="cmp-meta">
              <span>{{ compareData.from.submitterName || '-' }} 提交 · {{ compareData.from.fileCount || 0 }} 个文件</span>
              <span class="dim">{{ compareData.from.source === 'PACKAGE' ? '整包交付' : '逐镜链接' }}</span>
            </div>
            <div class="cmp-files" v-if="compareData.from.files?.length">
              <div v-for="(f, i) in compareData.from.files" :key="i" class="cf-item">
                <span class="cf-kind">{{ f.kind }}</span>{{ f.fileName || '-' }}
              </div>
            </div>
            <div class="cmp-comment" v-if="compareData.from.reviewComment">
              上一版意见：{{ compareData.from.reviewComment }}
            </div>
          </div>

          <div class="cmp-col">
            <div class="cmp-title">
              新版 v{{ compareData.to.version }}
              <span class="dim">{{ fmtTime(compareData.to.submitTime) }}</span>
            </div>
            <div class="cmp-media">
              <video v-if="isVideo(compareData.to)" :src="compareData.to.videoUrl" controls />
              <img v-else-if="compareData.to.previewUrl" :src="compareData.to.previewUrl" @error="hideImg" />
              <div v-else class="ph">无预览</div>
            </div>
            <div class="cmp-meta">
              <span>{{ compareData.to.submitterName || '-' }} 提交 · {{ compareData.to.fileCount || 0 }} 个文件</span>
              <span class="dim">{{ compareData.to.source === 'PACKAGE' ? '整包交付' : '逐镜链接' }}</span>
            </div>
            <div class="cmp-files" v-if="compareData.to.files?.length">
              <div v-for="(f, i) in compareData.to.files" :key="i" class="cf-item">
                <span class="cf-kind">{{ f.kind }}</span>{{ f.fileName || '-' }}
              </div>
            </div>
          </div>
        </div>

        <div class="cmp-changes" v-if="compareData?.changes?.length">
          <div class="cc-title">版本差异</div>
          <div v-for="(c, i) in compareData.changes" :key="i" class="cc-item">· {{ c }}</div>
        </div>

        <div class="cmp-actions" v-if="compareData">
          <el-button
            size="small"
            type="primary"
            :disabled="settledDisabled || compareData.to.reviewStatus === 'PASSED'"
            v-perm="'order.accept'"
            @click="passVersion(compareData)"
          >
            新版通过
          </el-button>
          <el-button
            size="small"
            :disabled="settledDisabled || panel.locked || compareData.to.reviewStatus === 'REWORK'"
            v-perm="'order.accept'"
            @click="rejectVersion(compareData)"
          >
            新版需修改
          </el-button>
        </div>
      </div>
    </el-dialog>

    <!-- 驳回弹窗 -->
    <el-dialog v-model="rejectVisible" :title="`驳回 ${rejectTarget?.shotNo || (rejectTarget?.episodeNo ? '第 ' + rejectTarget.episodeNo + ' 集' : '')}`" width="480px">
      <el-form label-width="90px">
        <el-form-item label="问题类型" required>
          <el-select v-model="rejectForm.problemType" style="width: 100%">
            <el-option v-for="p in problemTypes" :key="p" :label="p" :value="p" />
          </el-select>
        </el-form-item>
        <el-form-item label="说明">
          <el-input
            v-model="rejectForm.problemContent"
            type="textarea"
            :rows="3"
            placeholder="具体哪里不对，越具体返工越快"
          />
        </el-form-item>
        <el-form-item label="圈选位置" v-if="!isEpisode">
          <div class="pos-row">
            <el-input-number v-model="rejectForm.posX" :min="0" :max="100" :step="5" controls-position="right" />
            <el-input-number v-model="rejectForm.posY" :min="0" :max="100" :step="5" controls-position="right" />
            <el-input-number v-model="rejectForm.posW" :min="0" :max="100" :step="5" controls-position="right" />
            <el-input-number v-model="rejectForm.posH" :min="0" :max="100" :step="5" controls-position="right" />
          </div>
          <div class="hint">X / Y / 宽 / 高，按百分比填写，可留空</div>
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon>
        <template #title>本段返工次数 {{ panel.reworkUsed }}/{{ panel.reworkLimit }}，本轮驳回将占用 1 次</template>
      </el-alert>
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="submitting" @click="doReject">确认需修改</el-button>
      </template>
    </el-dialog>

    <!-- 返工决策 -->
    <el-dialog v-model="decisionVisible" title="返工次数已用尽" width="460px">
      <p class="decision-tip">免费返工次数已用完，请二选一：</p>
      <div class="decision-options">
        <div class="opt" @click="doDecision('PAID')">
          <div class="opt-title">付费返工</div>
          <div class="opt-desc">按该单元{{ unit }}单价 50% 计费，解锁一轮继续改</div>
        </div>
        <div class="opt" @click="doDecision('ACCEPT')">
          <div class="opt-title">接受当前交付</div>
          <div class="opt-desc">剩余{{ ct.label }}全部置为通过，本段立即结算</div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Unlock } from '@element-plus/icons-vue'
import { getPanel, acceptShot, batchAccept, acceptEpisode, reworkDecision, extendAutoAccept, getDeliverPackage, downloadDeliverPackage, getShotVersions, compareShotVersions, getReworkRecords } from '@/features/accept/api'
import { getOrderPage } from '@/features/order/api'
import { money, countdown, unitStatusType, shotStatusType } from '@/utils/format'
import { contentTypeInfo, contentUnit } from '@/features/demand/contentType'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const submitting = ref(false)
const panel = ref({})
// 页内已解析的订单 ID：菜单直接进「逐镜验收」时 route.params.orderId 为 undefined，切换单元要用它兜底
const currentOrderId = ref(null)
const selected = ref(null)
const rejectVisible = ref(false)
const decisionVisible = ref(false)
const rejectTarget = ref(null)

/** 该单元最近一次整包交付（ZIP）；有值才在页头出现「下载交付包」 */
const deliverPkg = ref(null)
const pkgDownloading = ref(false)

/* ---------- OPT3：版本对比 / 返工记录 ---------- */

const compareVisible = ref(false)
const compareLoading = ref(false)
const compareData = ref(null)
const versionOptions = ref([])
const compareForm = reactive({ fromVersion: null, toVersion: null })
const reworkRecords = ref([])

function fmtTime(t) {
  if (!t) return '-'
  return String(t).replace('T', ' ').slice(0, 16)
}

/** 有视频且不是图片预览时按视频播放（新旧两版各自独立播放器） */
function isVideo(v) {
  const u = v?.videoUrl || ''
  return /\.(mp4|mov)(\?|$)/i.test(u)
}

async function loadReworkRecords(orderId, unitId) {
  reworkRecords.value = []
  if (!orderId || !unitId) return
  try {
    reworkRecords.value = (await getReworkRecords(orderId, unitId)) || []
  } catch (e) {
    // 旧订单没有返工记录不影响验收
    reworkRecords.value = []
  }
}

async function openCompare(shot) {
  compareVisible.value = true
  compareData.value = null
  versionOptions.value = []
  compareLoading.value = true
  try {
    const versions = (await getShotVersions(shot.id)) || []
    versionOptions.value = versions
    if (versions.length < 2) {
      ElMessage.warning('该镜头只有一个交付版本，暂无可对比的历史版本')
      return
    }
    compareForm.fromVersion = versions[1].version
    compareForm.toVersion = versions[0].version
    await reloadCompare(shot.id)
  } finally {
    compareLoading.value = false
  }
}

async function reloadCompare(shotId) {
  const id = shotId || compareData.value?.shotId || selected.value?.id
  if (!id) return
  if (compareForm.fromVersion === compareForm.toVersion) {
    ElMessage.warning('新旧版本不能是同一版')
    return
  }
  compareLoading.value = true
  try {
    compareData.value = await compareShotVersions({
      shotId: id,
      fromVersion: compareForm.fromVersion,
      toVersion: compareForm.toVersion
    })
  } finally {
    compareLoading.value = false
  }
}

/** 在对比弹窗里直接给新版判定通过 */
async function passVersion(data) {
  const res = await acceptShot({ shotId: data.shotId, pass: true })
  compareVisible.value = false
  afterAccept(res)
}

/** 在对比弹窗里驳新版：复用驳回弹窗填意见 */
function rejectVersion(data) {
  compareVisible.value = false
  openReject({ id: data.shotId, shotNo: data.shotNo, status: 'WAIT_ACCEPT' })
}

async function loadDeliverPackage(orderId, unitId) {
  deliverPkg.value = null
  if (!orderId || !unitId) return
  try {
    deliverPkg.value = await getDeliverPackage(orderId, unitId)
  } catch (e) {
    // 没有整包交付（走逐镜链接）时不展示按钮，不打扰验收流程
    deliverPkg.value = null
  }
}

async function onDownloadPackage() {
  if (!deliverPkg.value || pkgDownloading.value) return
  pkgDownloading.value = true
  try {
    await downloadDeliverPackage(
      deliverPkg.value.orderId,
      deliverPkg.value.unitId,
      deliverPkg.value.packageId
    )
  } catch (e) {
    ElMessage.error('交付包下载失败，请稍后重试')
  } finally {
    pkgDownloading.value = false
  }
}

// 单元已结算或订单已完成：所有验收按钮统一置灰（后端 assertUnitWritable 已拦截，前端同步禁用）
const settledDisabled = computed(() =>
  panel.value.unitStatus === 'SETTLED' || panel.value.orderStatus === 'FINISHED'
)

/** DEMA2：按集成片 → 页面切成「集清单 + 整集成片」，不渲染镜头网格 */
const isEpisode = computed(() => panel.value.outsourceMode === 'EPISODE')

/** DEMA13：内容类型与量词（图片 张 / 视频 条 / 镜头 镜 / 文案 篇），后端随验收面板下发 */
const ct = computed(() => contentTypeInfo(panel.value || {}))
const unit = computed(() => panel.value?.contentUnit || contentUnit(panel.value || {}))

/** 当前选中的那一集（面板返回整单集清单，当前集由 unitId 定位） */
const currentEpisode = computed(() => {
  const list = panel.value.episodes || []
  return list.find((ep) => ep.unitId === panel.value.unitId) || list[0] || null
})

/** 成片是否按视频播放（图片预览则渲染图片） */
function isVideoUrl(url) {
  return /\.(mp4|mov)(\?|$)/i.test(url || '')
}

const problemTypes = ['角色不一致', '画风跑偏', '等级不符', '细节错误', '需求理解偏差', '新增需求']

const rejectForm = reactive({
  problemType: '角色不一致',
  problemContent: '',
  posX: null,
  posY: null,
  posW: null,
  posH: null
})

function badgeText(status) {
  return { WAIT_DELIVER: '待交付', WAIT_ACCEPT: '待验', PASSED: '通过', REWORK: '改' }[status] || ''
}

function hideImg(e) {
  e.target.style.visibility = 'hidden'
}

/**
 * 菜单直接点「逐镜验收」时没有 orderId：先取一单可验收的订单兜底，
 * 避免用 undefined 调接口报「参数格式不正确」。
 */
async function resolveOrderId() {
  const fromRoute = route.params.orderId
  if (fromRoute) return fromRoute
  const data = await getOrderPage({ pageNum: 1, pageSize: 20 })
  const list = data.list || []
  const priority = ['WAIT_ACCEPT', 'REWORKING', 'DELIVERING', 'CREATING']
  const hit = priority.map((s) => list.find((o) => o.status === s)).find(Boolean) || list[0]
  return hit ? hit.id : null
}

async function load() {
  loading.value = true
  try {
    const orderId = await resolveOrderId()
    if (!orderId) {
      ElMessage.warning('暂无可验收的订单，请从订单管理进入')
      router.replace('/order')
      return
    }
    currentOrderId.value = orderId
    panel.value = await getPanel(orderId, route.query.unitId)
    loadDeliverPackage(orderId, panel.value.unitId)
    loadReworkRecords(orderId, panel.value.unitId)
    const first = (panel.value.shots || []).find((s) => s.status !== 'PASSED')
    selected.value = first || panel.value.shots?.[0] || null
  } finally {
    loading.value = false
  }
}

async function switchUnit(unitId) {
  const orderId = panel.value.orderId || currentOrderId.value || route.params.orderId
  if (!orderId) return
  loading.value = true
  try {
    panel.value = await getPanel(orderId, unitId)
    loadDeliverPackage(orderId, unitId)
    loadReworkRecords(orderId, unitId)
    const first = (panel.value.shots || []).find((s) => s.status !== 'PASSED')
    selected.value = first || panel.value.shots?.[0] || null
  } finally {
    loading.value = false
  }
}

async function passOne(shot) {
  const res = await acceptShot({ shotId: shot.id, pass: true })
  afterAccept(res)
}

function openReject(shot) {
  rejectTarget.value = shot
  rejectForm.problemType = '角色不一致'
  rejectForm.problemContent = ''
  rejectForm.posX = null
  rejectForm.posY = null
  rejectForm.posW = null
  rejectForm.posH = null
  rejectVisible.value = true
}

async function doReject() {
  submitting.value = true
  try {
    const res = isEpisode.value
      ? await acceptEpisode({
          unitId: rejectTarget.value.unitId,
          pass: false,
          problemType: rejectForm.problemType,
          problemContent: rejectForm.problemContent
        })
      : await acceptShot({
          shotId: rejectTarget.value.id,
          pass: false,
          problemType: rejectForm.problemType,
          problemContent: rejectForm.problemContent,
          posX: rejectForm.posX,
          posY: rejectForm.posY,
          posW: rejectForm.posW,
          posH: rejectForm.posH
        })
    rejectVisible.value = false
    if (isEpisode.value) {
      ElMessage.warning('本集已驳回，占 1 次返工，接单方需重交整集')
      await load()
    } else {
      afterAccept(res)
    }
  } finally {
    submitting.value = false
  }
}

/** 按集成片：整集通过（本集结算，全部集通过则订单完成 → 归档） */
async function passEpisode(ep) {
  await ElMessageBox.confirm(
    `第 ${ep.episodeNo} 集整集通过后本集金额 ${money(ep.amount)} 立即结算，且不可撤销，确定？`,
    '本集通过',
    { type: 'warning' }
  )
  const res = await acceptEpisode({ unitId: ep.unitId, pass: true })
  if (res.allPassed) {
    ElMessage.success(`第 ${ep.episodeNo} 集已通过，已结算 ${money(ep.amount)}`)
  } else {
    ElMessage.success('已保存')
  }
  await load()
}

async function batchAll(pass) {
  const action = pass ? '通过' : '驳回'
  await ElMessageBox.confirm(
    pass
      ? `将本段所有待验收${ct.value.label}置为通过，确定？`
      : `将本段所有待验收${ct.value.label}置为需修改，会占用 1 次返工，确定？`,
    `全部${action}`,
    { type: pass ? 'info' : 'warning' }
  )
  const res = await batchAccept({
    unitId: panel.value.unitId,
    pass,
    problemType: pass ? null : '画风跑偏',
    problemContent: pass ? null : '整批不符合基准'
  })
  afterAccept(res)
}

async function doDecision(decision) {
  const res = await reworkDecision({ unitId: panel.value.unitId, decision })
  decisionVisible.value = false
  ElMessage.success(decision === 'PAID' ? '已解锁一轮返工' : '已接受当前交付并结算')
  await load()
}

async function extend() {
  await extendAutoAccept({ orderId: panel.value.orderId, days: 3, reason: '需要更多时间验收' })
  ElMessage.success('已延期 3 天')
  load()
}

function afterAccept(res) {
  if (res.allPassed) {
    ElMessage.success(`本段全部通过，已结算 ${money(res.unlockedAmount)}`)
  } else {
    ElMessage.success('已保存')
  }
  load()
}

onMounted(load)
</script>

<style scoped lang="scss">
.mb12 {
  margin-bottom: 12px;
}

.mt12 {
  margin-top: 12px;
}

.dim {
  color: #a0a6b8;
  font-size: 11.5px;
}

.head-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ver-tag {
  color: #5b4be8;
  border-color: #d8d2fb;
}

.ver-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #f6f4ff;
  border: 1px solid #ece7ff;
  border-radius: 6px;
  padding: 5px 10px;
  margin-bottom: 10px;

  .ver-tip {
    font-size: 11.5px;
    color: #6b5be8;
  }
}

.rw-line {
  font-size: 11.5px;
  line-height: 1.7;

  b {
    font-family: ui-monospace, Menlo, monospace;
  }
}

.cmp-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;

  .cmp-hint {
    margin-left: auto;
  }
}

.cmp-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.cmp-col {
  border: 1px solid #eef0f5;
  border-radius: 8px;
  padding: 10px;
}

.cmp-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.cmp-media {
  height: 250px;
  background: #f2f3f8;
  border-radius: 6px;
  overflow: hidden;
  display: grid;
  place-items: center;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  video {
    width: 100%;
    height: 100%;
    background: #000;
  }

  .ph {
    font-size: 12px;
    color: #b6bccb;
  }
}

.cmp-meta {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  color: #6b7280;
  margin-top: 6px;
}

.cmp-files {
  margin-top: 8px;
  max-height: 120px;
  overflow-y: auto;

  .cf-item {
    font-size: 11px;
    color: #6b7280;
    line-height: 1.8;
  }

  .cf-kind {
    display: inline-block;
    min-width: 52px;
    color: #5b4be8;
  }
}

.cmp-comment {
  margin-top: 8px;
  background: #fff8f8;
  border: 1px solid #fde2e2;
  border-radius: 6px;
  padding: 6px 8px;
  font-size: 11.5px;
  color: #b4453c;
  line-height: 1.6;
}

.cmp-changes {
  margin-top: 12px;
  background: #f8f9fc;
  border-radius: 6px;
  padding: 8px 10px;

  .cc-title {
    font-size: 12px;
    font-weight: 600;
    margin-bottom: 4px;
  }

  .cc-item {
    font-size: 11.5px;
    color: #6b7280;
    line-height: 1.8;
  }
}

.cmp-actions {
  display: flex;
  gap: 10px;
  margin-top: 12px;
  justify-content: flex-end;
}

.mt10 {
  margin-top: 10px;
}

.settled-tip {
  font-size: 11.5px;
  color: #f56c6c;
  white-space: nowrap;

  &.detail-tip {
    margin-top: 8px;
    text-align: center;
  }
}

.unit-tabs {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding: 12px 14px;
}

.unit-tab {
  min-width: 150px;
  border: 1px solid #eef0f5;
  border-radius: 8px;
  padding: 8px 11px;
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    border-color: #d8d2fb;
  }

  &.active {
    border-color: #5b4be8;
    background: #f6f4ff;
  }

  .u-name {
    font-size: 12.5px;
    margin-bottom: 3px;
  }

  .u-meta {
    font-size: 11px;
    color: #8d94a6;

    .ok {
      color: #22a06b;
    }

    .danger {
      color: #f56c6c;
    }

    .muted {
      color: #b6bccb;
    }
  }
}

.progress-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.progress-left {
  flex: 1;

  .progress-meta {
    font-size: 11.5px;
    color: #8d94a6;
    margin-top: 6px;

    .ok {
      color: #22a06b;
    }

    .danger {
      color: #f56c6c;
    }

    .muted {
      color: #b6bccb;
    }
  }
}

.progress-right {
  text-align: right;
  min-width: 190px;

  .unlock {
    font-size: 13px;

    b {
      font-size: 17px;
      color: #5b4be8;
    }
  }

  .unlock-tip {
    font-size: 11px;
    color: #a0a6b8;
    margin-top: 2px;
  }
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;

  .card-title {
    font-size: 14px;
    font-weight: 600;
  }

  .batch {
    display: flex;
    gap: 8px;
    align-items: center;
  }
}

.shot-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 9px;
  max-height: 620px;
  overflow-y: auto;
}

.shot {
  cursor: pointer;

  .thumb {
    position: relative;
    height: 66px;
    border-radius: 6px;
    overflow: hidden;
    background: #f2f3f8;
    display: grid;
    place-items: center;
    border: 2px solid transparent;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .ph {
      font-size: 10.5px;
      color: #b6bccb;
    }

    .lv {
      position: absolute;
      left: 3px;
      top: 3px;
      font-size: 9px;
      color: #fff;
      border-radius: 3px;
      padding: 0 4px;
      background: #9aa1b1;

      &.A {
        background: #f56c6c;
      }

      &.B {
        background: #5b4be8;
      }

      &.C {
        background: #8d94a6;
      }
    }

    .badge {
      position: absolute;
      right: 3px;
      bottom: 3px;
      font-size: 9px;
      color: #fff;
      border-radius: 3px;
      padding: 0 4px;

      &.passed {
        background: #22a06b;
      }

      &.rework {
        background: #f56c6c;
      }

      &.wait_accept {
        background: #e6a23c;
      }

      &.wait_deliver {
        background: #b6bccb;
      }
    }
  }

  .no {
    font-size: 9.5px;
    color: #8d94a6;
    margin-top: 2px;
    text-align: center;
  }

  &.rework .thumb {
    border-color: #fbc4c4;
  }

  &.selected .thumb {
    border-color: #5b4be8;
    box-shadow: 0 0 0 3px rgba(91, 75, 232, 0.14);
  }
}

.detail-card {
  .preview {
    position: relative;
    height: 220px;
    border-radius: 8px;
    overflow: hidden;
    background: #f2f3f8;
    display: grid;
    place-items: center;

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    .ph {
      font-size: 12px;
      color: #b6bccb;
    }

    .watermark {
      position: absolute;
      inset: 0;
      display: flex;
      flex-wrap: wrap;
      align-content: center;
      justify-content: center;
      gap: 22px 30px;
      transform: rotate(-24deg);
      pointer-events: none;

      span {
        font-size: 10px;
        color: rgba(91, 75, 232, 0.32);
        white-space: nowrap;
      }
    }

    .origin-tip {
      position: absolute;
      left: 8px;
      bottom: 8px;
      background: rgba(34, 160, 107, 0.92);
      color: #fff;
      font-size: 11px;
      border-radius: 4px;
      padding: 2px 8px;
      display: flex;
      align-items: center;
      gap: 4px;
    }
  }

  .anno-list {
    margin-top: 10px;

    .anno-title {
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 6px;
    }

    .anno-item {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      font-size: 11.5px;
      padding: 4px 0;

      .anno-text {
        color: #6b7280;
        line-height: 1.6;
      }
    }
  }

  .reject-info {
    margin-top: 10px;
    background: #fff8f8;
    border: 1px solid #fde2e2;
    border-radius: 6px;
    padding: 8px 10px;

    .label {
      font-size: 11px;
      color: #f56c6c;
      margin-bottom: 3px;
    }

    .text {
      font-size: 11.5px;
      color: #6b7280;
      line-height: 1.6;
    }
  }

  .shot-actions {
    display: flex;
    gap: 10px;
    margin-top: 14px;
  }
}

.pos-row {
  display: flex;
  gap: 6px;

  :deep(.el-input-number) {
    width: 80px;
  }
}

.hint {
  font-size: 11px;
  color: #a0a6b8;
  margin-top: 3px;
}

.decision-tip {
  font-size: 13px;
  color: #6b7280;
  margin: 0 0 12px;
}

.decision-options {
  display: grid;
  gap: 10px;

  .opt {
    border: 1px solid #eef0f5;
    border-radius: 8px;
    padding: 12px 14px;
    cursor: pointer;

    &:hover {
      border-color: #5b4be8;
      background: #f8f7ff;
    }

    .opt-title {
      font-size: 13.5px;
      font-weight: 600;
      margin-bottom: 3px;
    }

    .opt-desc {
      font-size: 11.5px;
      color: #8d94a6;
    }
  }
}

/* ---------- DEMA2：按集成片 · 集清单 ---------- */

.ep-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 10px;
  max-height: 620px;
  overflow-y: auto;
}

.ep-card {
  border: 1px solid #eef0f5;
  border-radius: 8px;
  padding: 9px 10px;
  cursor: pointer;
  transition: all 0.15s;
  background: #fff;

  &:hover {
    border-color: #d8d2fb;
  }

  &.selected {
    border-color: #5b4be8;
    box-shadow: 0 0 0 3px rgba(91, 75, 232, 0.12);
  }

  &.reworking {
    border-color: #fbc4c4;
  }

  .ep-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;

    .ep-no {
      font-size: 13px;
      font-weight: 600;
    }
  }

  .ep-media {
    position: relative;
    height: 92px;
    border-radius: 6px;
    overflow: hidden;
    background: #f2f3f8;
    display: grid;
    place-items: center;

    img,
    video {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .ph {
      font-size: 11px;
      color: #b6bccb;
    }

    .ep-badge {
      position: absolute;
      right: 4px;
      bottom: 4px;
      font-size: 9.5px;
      color: #fff;
      border-radius: 3px;
      padding: 0 4px;

      &.passed,
      &.settled {
        background: #22a06b;
      }

      &.reworking {
        background: #f56c6c;
      }

      &.wait_accept {
        background: #e6a23c;
      }

      &.wait_deliver {
        background: #b6bccb;
      }
    }
  }

  .ep-meta {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 11.5px;
    margin-top: 6px;

    .red {
      color: #e6483d;
      font-weight: 600;
    }
  }

  .ep-remark,
  .ep-reject {
    font-size: 11px;
    line-height: 1.6;
    margin-top: 4px;
    color: #6b7280;
    word-break: break-all;
  }

  .ep-reject {
    color: #e6483d;
  }
}

.ep-player {
  position: relative;
  height: 240px;
  border-radius: 8px;
  overflow: hidden;
  background: #000;
  display: grid;
  place-items: center;

  video {
    width: 100%;
    height: 100%;
    background: #000;
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .ph {
    font-size: 12px;
    color: #b6bccb;
  }

  .watermark {
    position: absolute;
    inset: 0;
    display: flex;
    flex-wrap: wrap;
    align-content: center;
    justify-content: center;
    gap: 22px 30px;
    transform: rotate(-24deg);
    pointer-events: none;

    span {
      font-size: 10px;
      color: rgba(255, 255, 255, 0.26);
      white-space: nowrap;
    }
  }
}

.ep-info {
  margin-top: 10px;

  .ep-row {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    font-size: 11.5px;
    color: #8d94a6;
    padding: 4px 0;
    border-bottom: 1px dashed #f2f3f5;

    b {
      color: #323233;
      font-weight: 500;
      text-align: right;

      &.wrap {
        max-width: 62%;
        word-break: break-all;
      }
    }
  }
}

.ep-files {
  margin-top: 10px;

  .anno-title {
    font-size: 12px;
    font-weight: 600;
    margin-bottom: 6px;
  }

  .ep-file {
    font-size: 11.5px;
    line-height: 1.9;
    color: #6b7280;

    a {
      color: #5b4be8;
      text-decoration: none;
    }

    .cf-kind {
      display: inline-block;
      min-width: 52px;
      color: #8d94a6;
    }
  }
}
</style>

<template>
  <div class="order-detail">
    <van-nav-bar title="订单详情" left-text="返回" left-arrow @click-left="$emit('back')" />

    <div v-if="loading" class="empty-wrap">
      <van-skeleton title :row="6" />
    </div>

    <div v-else-if="error" class="empty-wrap">
      <van-empty image="error" description="订单加载失败">
        <van-button type="primary" size="small" round @click="load">重新加载</van-button>
      </van-empty>
    </div>

    <div v-else-if="!d" class="empty-wrap">
      <van-empty description="订单不存在或无权查看" />
    </div>

    <div v-else class="detail-body">
      <div class="card">
        <div class="d-head">
          <div class="d-title">{{ d.title }}</div>
          <span class="d-status">{{ d.statusDesc || statusFallback(d.status) }}</span>
        </div>
        <div class="d-no">{{ d.orderNo }}</div>
        <div class="d-tags">
          <span class="tag">{{ d.deliverTypeDesc || d.deliverType }}</span>
          <span class="tag">验收粒度：{{ d.acceptGranularityDesc || d.acceptGranularity }}</span>
          <!-- DEMA2：按集成片 → 整集交付/按集验收；按素材 → 逐镜交付 -->
          <span class="tag" :class="{ mode: isEpisode }">
            {{ isEpisode ? '按集成片 · 按集交付' : `按素材 · 按${unit}交付` }}
          </span>
        </div>
        <div v-if="d.pendingTodo" class="d-todo">
          <van-icon name="clock-o" />
          <span>{{ d.pendingTodo }}</span>
        </div>
      </div>

      <!-- CR5/CR6：接单确认前先看雇主信用（等级/分数 + 合作订单/准时率/评价均分/认证标识） -->
      <EmployerCreditCard
        v-if="showCreditCard"
        :enterprise-id="employer.enterpriseId"
        :enterprise-name="employer.enterpriseName"
        :level="employer.enterpriseLevel"
        :score="employer.enterpriseCreditScore"
        hint="确认接单前请核对雇主信用；确认后订单进入创作中，超时未确认会自动取消。"
      />

      <div class="card">
        <div class="sec-title">{{ isEpisode ? '集进度' : progTitle }}</div>
        <van-progress :percentage="d.progressPercent || 0" stroke-width="6" class="prog" />
        <div class="metric-grid" :class="{ ep: isEpisode }">
          <div class="metric">
            <div class="mv">{{ isEpisode ? (d.episodeCount || 0) : d.shotTotal }}</div>
            <div class="mk">{{ isEpisode ? '总集数' : `${ct.label}总数` }}</div>
          </div>
          <div class="metric">
            <div class="mv">{{ isEpisode ? (d.episodePassed || 0) : d.shotPassed }}</div>
            <div class="mk">已通过</div>
          </div>
          <!-- DEMA3-D3：按集进度取后端按真实单元状态统计的三个计数，不再用「总集数 - 已通过」硬算 -->
          <div class="metric">
            <div class="mv">{{ isEpisode ? (d.episodeWaitAccept || 0) : d.shotWaitDeliver }}</div>
            <div class="mk">{{ isEpisode ? '待验收' : '待交付' }}</div>
          </div>
          <div v-if="isEpisode" class="metric">
            <div class="mv">{{ d.episodeRework || 0 }}</div>
            <div class="mk">返工中</div>
          </div>
          <div class="metric">
            <div class="mv">{{ isEpisode ? (d.episodeWaitDeliver || 0) : d.shotRework }}</div>
            <div class="mk">{{ isEpisode ? '待交付' : '返工中' }}</div>
          </div>
        </div>
        <div v-if="d.status === 'WAIT_ACCEPT' && d.hoursToAutoAccept != null" class="auto-tip">
          距自动验收还有 {{ Math.max(d.hoursToAutoAccept, 0) }} 小时
        </div>
      </div>

      <div class="card">
        <div class="sec-title">金额</div>
        <div class="amount-row">
          <span>订单总额</span>
          <b class="red">{{ money(d.totalAmount) }}</b>
        </div>
        <div class="amount-row">
          <span>已结算</span>
          <b>{{ money(d.settledAmount) }}</b>
        </div>
        <div class="amount-row">
          <span>托管中</span>
          <b>{{ money(d.escrowAmount) }}</b>
        </div>
        <div class="amount-row">
          <span>服务费（{{ d.serviceFeeRate ?? '-' }}%）</span>
          <b>{{ money(d.serviceFee) }}</b>
        </div>
      </div>

      <div v-if="units.length || isEpisode" class="card">
        <div class="sec-title">交付单元</div>
        <!-- DEMA7：按集订单单元异常缺失时给出明确提示，不留空白卡片 -->
        <div v-if="!units.length" class="ep-empty">
          交付单元正在生成，请稍后下拉刷新；若长时间为空请联系平台。
        </div>

        <!-- ============ DEMA8-R2：按集订单不再用 van-collapse ============
             根因（生产 OD20261211000002 实测）：该页 van-collapse-item 点标题后不展开 ——
             展开瞬间本集行从 DOM 消失、展开体里 uploader 数量为 0，交付入口被折叠面板吃掉，
             与后端数据无关（detail 返回 units[0].canDeliver=true / EPISODE / WAIT_DELIVER）。
             改法：按集订单改成普通卡片列表，每集卡片头部「第 N 集 + 状态」，
             可交付的集直接把「选择成片 → 备注 → 提交」表单内嵌在卡片里，不依赖任何点击展开。 -->
        <div v-if="isEpisode" class="ep-unit-list">
          <div
            v-for="u in units"
            :key="'ep-' + u.id"
            class="ep-unit-card"
            :class="{ deliv: u.canDeliver }"
            :data-ep-card="u.id"
          >
            <div class="ep-unit-head">
              <div class="eh-left">
                <span class="un">{{ unitName(u) }}</span>
                <span class="us" :class="{ warn: u.status === 'REWORK' }">{{ u.statusDesc || u.status }}</span>
                <span v-if="showWaitFlag(u)" class="ut-flag">待交付</span>
              </div>
              <span v-if="u.version" class="eh-ver">已交 v{{ u.version }}</span>
            </div>

            <div class="unit-body">
              <div class="u-row">
                <span>
                  <template v-if="u.version">已交 v{{ u.version }} · 共 {{ u.versionCount || u.version }} 版</template>
                  <template v-else>尚未交付</template>
                </span>
                <span>{{ money(u.amount) }}</span>
              </div>
              <div v-if="u.reworkUsed != null" class="u-row">
                <span>已返工 {{ u.reworkUsed }}/{{ d.reworkLimit ?? '-' }} 次</span>
              </div>
              <div v-if="u.deadline" class="u-row dim">单元交期：{{ datetime(u.deadline) }}</div>

              <!-- 整集交付面板：始终直接渲染，不需要展开 -->
              <div class="ep-panel">
                <div v-if="u.videoUrl" class="ep-current">
                  <video v-if="isVideoUrl(u.videoUrl)" :src="u.videoUrl" controls class="ep-video" />
                  <a v-else :href="u.videoUrl" target="_blank" rel="noopener" class="ep-link">查看交付文件</a>
                  <div class="ep-meta">
                    <span>v{{ u.version }}</span>
                    <span v-if="u.duration">{{ u.duration }} 秒</span>
                    <span v-if="u.fileCount">{{ u.fileCount }} 个文件</span>
                  </div>
                  <div v-if="u.deliverRemark" class="ep-remark">备注：{{ u.deliverRemark }}</div>
                </div>

                <div v-if="u.rejectReason" class="ep-reject">
                  驳回（{{ u.rejectType || '需修改' }}）：{{ u.rejectReason }}
                </div>

                <div v-if="u.canDeliver" class="ep-upload" :data-ep-upload="u.id">
                  <div class="dp-title">{{ u.status === 'REWORKING' ? '整集重交' : '整集交付' }}</div>
                  <div class="pkg-tip">上传整集成片（mp4/mov），可附备注；通过后本集金额立即结算。</div>
                  <van-uploader
                    v-model="epFiles[u.id]"
                    accept="video/mp4,video/quicktime,.mp4,.mov"
                    :max-count="1"
                    :disabled="epForm[u.id]?.uploading"
                    :after-read="(f) => onEpisodeFile(u, f)"
                  >
                    <van-button size="small" type="primary" plain round icon="upgrade">
                      选择整集成片
                    </van-button>
                  </van-uploader>
                  <div v-if="epForm[u.id]?.uploading" class="pkg-tip">正在上传整集成片…</div>
                  <div v-if="epForm[u.id]?.videoUrl" class="ep-picked">
                    已上传：{{ epForm[u.id].fileName || '成片' }}
                    <span v-if="epForm[u.id].duration"> · {{ epForm[u.id].duration }} 秒</span>
                  </div>
                  <van-field
                    v-model="epForm[u.id].remark"
                    label="备注"
                    type="textarea"
                    rows="2"
                    autosize
                    maxlength="200"
                    show-word-limit
                    placeholder="整集说明 / 本次修改点（选填）"
                    class="dp-field"
                  />
                  <van-button
                    type="primary"
                    block
                    round
                    size="small"
                    class="dp-btn"
                    :loading="epForm[u.id]?.submitting"
                    :disabled="!epForm[u.id]?.videoUrl"
                    @click="onEpisodeDeliver(u)"
                  >
                    提交第 {{ u.episodeNo || u.seq }} 集交付
                  </van-button>
                </div>
                <div v-else-if="!u.videoUrl" class="ep-tip">
                  当前不可交付：订单状态「{{ d.statusDesc || d.status }}」，本集状态「{{ u.statusDesc || u.status }}」。
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ============ 按素材（MATERIAL）：保留原有折叠逻辑不动 ============ -->
        <van-collapse v-else v-model="openUnits">
          <van-collapse-item v-for="u in units" :key="u.id" :name="u.id">
            <template #title>
              <!-- DEMA8：交付入口显性化——标题行内直接给「上传整集成片」，不用展开再找上传区 -->
              <div class="unit-title-wrap">
                <div class="unit-title">
                  <div class="ut-left">
                    <span class="un">{{ unitName(u) }}</span>
                    <span class="us" :class="{ warn: u.status === 'REWORK' }">{{ u.statusDesc || u.status }}</span>
                    <span v-if="showWaitFlag(u)" class="ut-flag">待交付</span>
                  </div>
                  <button
                    v-if="isEpisode && u.canDeliver"
                    type="button"
                    class="ut-upload"
                    @click.stop="onInlineUpload(u)"
                  >
                    上传整集成片
                  </button>
                </div>
                <!-- DEMA8：折叠态明确提示「这里可以传成片」，避免误以为没有上传入口 -->
                <div v-if="isEpisode && u.canDeliver && !isUnitOpen(u.id)" class="ut-hint">
                  点击展开 · 可上传成片
                </div>
              </div>
            </template>
            <div class="unit-body">
              <div class="u-row">
                <span v-if="isEpisode">
                  <template v-if="u.version">已交 v{{ u.version }} · 共 {{ u.versionCount || u.version }} 版</template>
                  <template v-else>尚未交付</template>
                </span>
                <span v-else>{{ u.shotCount }} {{ unit }}</span>
                <span v-if="!isEpisode">通过 {{ u.shotPassed ?? 0 }} · 待交付 {{ u.shotWaitDeliver ?? 0 }} · 待验收 {{ u.shotWaitAccept ?? 0 }}</span>
                <span v-else>{{ money(u.amount) }}</span>
              </div>
              <div class="u-row">
                <span class="red" v-if="!isEpisode">{{ money(u.amount) }}</span>
                <span v-if="u.reworkUsed != null">已返工 {{ u.reworkUsed }}/{{ d.reworkLimit ?? '-' }} 次</span>
              </div>
              <div v-if="u.deadline" class="u-row dim">单元交期：{{ datetime(u.deadline) }}</div>

              <!-- ===== DEMA2：按集成片 · 整集交付 ===== -->
              <div v-if="isEpisode" class="ep-panel">
                <div v-if="u.videoUrl" class="ep-current">
                  <video v-if="isVideoUrl(u.videoUrl)" :src="u.videoUrl" controls class="ep-video" />
                  <a v-else :href="u.videoUrl" target="_blank" rel="noopener" class="ep-link">查看交付文件</a>
                  <div class="ep-meta">
                    <span>v{{ u.version }}</span>
                    <span v-if="u.duration">{{ u.duration }} 秒</span>
                    <span v-if="u.fileCount">{{ u.fileCount }} 个文件</span>
                  </div>
                  <div v-if="u.deliverRemark" class="ep-remark">备注：{{ u.deliverRemark }}</div>
                </div>

                <div v-if="u.rejectReason" class="ep-reject">
                  驳回（{{ u.rejectType || '需修改' }}）：{{ u.rejectReason }}
                </div>

                <div v-if="u.canDeliver" class="ep-upload" :data-ep-upload="u.id">
                  <div class="dp-title">{{ u.status === 'REWORKING' ? '整集重交' : '整集交付' }}</div>
                  <div class="pkg-tip">上传整集成片（mp4/mov），可附备注；通过后本集金额立即结算。</div>
                  <van-uploader
                    v-model="epFiles[u.id]"
                    accept="video/mp4,video/quicktime,.mp4,.mov"
                    :max-count="1"
                    :disabled="epForm[u.id]?.uploading"
                    :after-read="(f) => onEpisodeFile(u, f)"
                  >
                    <van-button size="small" type="primary" plain round icon="upgrade">
                      选择整集成片
                    </van-button>
                  </van-uploader>
                  <div v-if="epForm[u.id]?.uploading" class="pkg-tip">正在上传整集成片…</div>
                  <div v-if="epForm[u.id]?.videoUrl" class="ep-picked">
                    已上传：{{ epForm[u.id].fileName || '成片' }}
                    <span v-if="epForm[u.id].duration"> · {{ epForm[u.id].duration }} 秒</span>
                  </div>
                  <van-field
                    v-model="epForm[u.id].remark"
                    label="备注"
                    type="textarea"
                    rows="2"
                    autosize
                    maxlength="200"
                    show-word-limit
                    placeholder="整集说明 / 本次修改点（选填）"
                    class="dp-field"
                  />
                  <van-button
                    type="primary"
                    block
                    round
                    size="small"
                    class="dp-btn"
                    :loading="epForm[u.id]?.submitting"
                    :disabled="!epForm[u.id]?.videoUrl"
                    @click="onEpisodeDeliver(u)"
                  >
                    提交第 {{ u.episodeNo || u.seq }} 集交付
                  </van-button>
                </div>
                <!-- DEMA7：不可交付时也给出原因，避免卡片看起来「什么都没有」 -->
                <div v-else-if="!u.videoUrl" class="ep-tip">
                  当前不可交付：订单状态「{{ d.statusDesc || d.status }}」，本集状态「{{ u.statusDesc || u.status }}」。
                </div>
              </div>

              <div v-if="!isEpisode && unitShots(u.id).length" class="shots">
                <div v-for="s in unitShots(u.id)" :key="s.id" class="shot-row">
                  <span class="s-no">{{ s.shotNo }}（{{ s.shotLevel }} 级）</span>
                  <span class="s-status" :class="{ bad: s.status === 'REWORK' }">{{ s.statusDesc || s.status }}</span>
                </div>
                <div v-for="s in unitShots(u.id)" :key="'r' + s.id">
                  <div v-if="s.rejectReason" class="s-reject">{{ s.shotNo }} 驳回原因：{{ s.rejectReason }}</div>
                </div>
              </div>

              <div v-if="reworkMap[u.id] && reworkMap[u.id].reworkShotCount" class="rework-panel">
                <div class="rw-title">
                  被返工{{ ct.label }}（{{ reworkMap[u.id].reworkShotCount }} 个，只重交这些）
                  <span class="rw-limit">免费返工 {{ reworkMap[u.id].reworkUsed }}/{{ reworkMap[u.id].reworkLimit }}</span>
                </div>
                <div v-for="r in reworkMap[u.id].shots" :key="'rw' + r.shotId" class="rw-item">
                  <div class="rw-head">
                    <span class="rw-no">{{ r.shotNo }}（{{ r.shotLevel }} 级）</span>
                    <span class="rw-times">第 {{ r.reworkCount || 1 }} 次返工</span>
                  </div>
                  <div class="rw-reason">{{ r.rejectType || '需修改' }}：{{ r.rejectReason || '未填写说明' }}</div>
                  <div v-if="r.versions && r.versions.length" class="rw-vers">
                    <span
                      v-for="v in r.versions"
                      :key="'rv' + r.shotId + '-' + v.version"
                      class="rw-ver"
                      :class="v.reviewStatus ? v.reviewStatus.toLowerCase() : ''"
                    >
                      v{{ v.version }} · {{ versionStatus(v) }}<span v-if="v.submitTime"> · {{ datetime(v.submitTime) }}</span>
                    </span>
                  </div>
                </div>
                <div class="rw-tip">提交时只交这些{{ ct.label }}，未被驳回的保持已交付状态，不影响进度与结算。</div>

                <van-collapse v-if="reworkMap[u.id].versions && reworkMap[u.id].versions.length" v-model="openVersions">
                  <van-collapse-item :name="'ver-' + u.id" :title="`本单元版本历史（${reworkMap[u.id].versions.length} 条）`">
                    <div v-for="(v, vi) in reworkMap[u.id].versions" :key="'vrow' + vi" class="rw-vrow">
                      <span class="rw-vno">v{{ v.version }}</span>
                      <span class="rw-vmeta">{{ v.submitterName || '-' }} · {{ datetime(v.submitTime) }}</span>
                      <span class="rw-vst" :class="v.reviewStatus ? v.reviewStatus.toLowerCase() : ''">{{ versionStatus(v) }}</span>
                    </div>
                  </van-collapse-item>
                </van-collapse>
              </div>

              <div v-if="u.canDeliver && !isEpisode" class="pkg-panel">
                <div class="dp-title">整包交付（推荐）</div>
                <div class="pkg-tip">
                  把本单元所有素材打成一个 ZIP，根目录放交接清单 manifest.csv（{{ ct.label }}号,文件名,用途,时长）。
                  上传后后端自动解压并按清单校验（{{ ct.label }}数/命名/格式/大小），通过即提交交付。
                </div>
                <div class="pkg-actions">
                  <van-uploader
                    v-model="pkgFiles"
                    accept=".zip,application/zip"
                    :max-count="1"
                    :disabled="pkgUploading"
                    :after-read="(f) => onUploadPackage(u, f)"
                  >
                    <van-button size="small" type="primary" plain round icon="upgrade">
                      选择 ZIP 上传
                    </van-button>
                  </van-uploader>
                  <van-button size="small" plain round @click="downloadManifestTemplate">
                    下载清单模板
                  </van-button>
                </div>
                <div v-if="pkgUploading" class="pkg-tip">正在上传并校验，大包请耐心等待…</div>
                <div v-if="pkgProblems.length" class="pkg-problems">
                  <div class="pp-title">校验未通过（{{ pkgProblems.length }} 项），修改后可重新上传</div>
                  <div v-for="(p, i) in pkgProblems" :key="i" class="pp-item">· {{ p }}</div>
                </div>
                <div v-if="pkgOk" class="pkg-ok">
                  已提交交付：{{ pkgOk.shotCount }} {{ unit }} · {{ pkgOk.fileCount }} 个文件
                </div>
              </div>

              <div v-if="u.canDeliver && !isEpisode && deliverShots(u.id).length" class="deliver-panel">
                <div class="dp-title">
                  逐个文件链接（兜底）
                  <span v-if="hasRework(u.id)" class="dp-badge">含返工重交 {{ reworkCount(u.id) }} {{ unit }}</span>
                </div>
                <div v-for="s in deliverShots(u.id)" :key="'d' + s.id" class="dp-shot">
                  <div class="dp-head">
                    <span class="dp-no">{{ s.shotNo }}（{{ s.shotLevel }} 级）</span>
                    <span v-if="s.status === 'REWORK'" class="dp-tag rework">返工重交</span>
                    <span v-else class="dp-tag">首次交付</span>
                  </div>
                  <div v-if="s.rejectReason" class="dp-reject">
                    驳回原因：{{ s.rejectReason }}（第 {{ s.reworkCount || 0 }} 次返工）
                  </div>
                  <van-field
                    v-model="deliverForm[s.id].previewUrl"
                    label="水印预览"
                    placeholder="带水印预览地址，必填"
                    class="dp-field"
                  />
                  <van-field
                    v-model="deliverForm[s.id].originUrl"
                    label="原件地址"
                    placeholder="验收通过后需求方才可见（选填）"
                    class="dp-field"
                  />
                  <van-field
                    v-model="deliverForm[s.id].videoUrl"
                    label="视频片段"
                    placeholder="选填"
                    class="dp-field"
                  />
                  <van-field
                    v-model="deliverForm[s.id].duration"
                    type="number"
                    inputmode="numeric"
                    label="时长（秒）"
                    placeholder="选填"
                    class="dp-field"
                  />
                </div>
                <van-button
                  type="primary"
                  block
                  round
                  size="small"
                  class="dp-btn"
                  :loading="deliveringUnit === u.id"
                  :disabled="deliveringUnit !== null"
                  @click="onDeliver(u)"
                >
                  提交本单元交付（{{ deliverShots(u.id).length }} {{ unit }}）
                </van-button>
                <div class="dp-tip">交付后单元与订单同步置「待验收」；{{ ct.label }}被驳回后只需重交被标记的那些。</div>
              </div>
            </div>
          </van-collapse-item>
        </van-collapse>
      </div>

      <!-- OPT10：电子服务协议 + 验收单（查看/签署/下载/证据包） -->
      <div id="contract-section">
        <contract-panel :order-id="d.id" @signed="load" />
      </div>

      <div v-if="timeline.length" class="card">
        <div class="sec-title">流转记录</div>
        <van-steps direction="vertical" :active="timeline.length - 1" active-color="#6a5cff">
          <van-step v-for="(t, i) in timeline" :key="i">
            <h3 class="tl-action">{{ t.action }}</h3>
            <p class="tl-remark" v-if="t.remark">{{ t.remark }}</p>
            <p class="tl-time">{{ datetime(t.time) }} · {{ t.operatorName || '-' }}</p>
          </van-step>
        </van-steps>
      </div>
    </div>

    <div v-if="d" class="detail-bar">
      <van-button
        v-if="d.canConfirm"
        type="primary"
        block
        round
        :loading="confirming"
        :disabled="confirming"
        @click="onConfirm"
      >
        {{ d.contractSigned === false ? '确认接单（需先签署服务协议）' : '确认接单（48 小时内）' }}
      </van-button>
      <!-- CR5：订单完成后可评价雇主（一单一评，已评则查看） -->
      <van-button v-else-if="canReview" type="primary" block round @click="reviewOpen = true">
        {{ employer.reviewed ? '查看我的评价' : '评价雇主' }}
      </van-button>
      <van-button v-else type="primary" block round disabled>
        {{ d.statusDesc || statusFallback(d.status) }}
      </van-button>
    </div>

    <!-- CR5：评价雇主弹窗 -->
    <ReviewDialog v-model="reviewOpen" :order-id="props.orderId" @submitted="onReviewed" />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch, nextTick } from 'vue'
import { showConfirmDialog, showToast } from 'vant'
import { getOrderDetail, confirmOrder, deliverOrder, uploadDeliverPackage, getReworkOverview, uploadEpisodeFile, deliverEpisode } from '@/features/order/api'
import { getReviewPanel } from '@/features/review/api'
import EmployerCreditCard from '@/features/review/components/employer-credit-card.vue'
import ReviewDialog from '@/features/review/components/review-dialog.vue'
import { money, datetime } from '@/shared/format'
import { contentTypeInfo, contentUnit, progressTitle } from '@/features/demand/contentType'
import ContractPanel from '@/features/contract/components/ContractPanel.vue'

const props = defineProps({ orderId: { type: [Number, String], required: true } })
const emit = defineEmits(['back', 'changed'])

const loading = ref(false)
const error = ref(false)
const confirming = ref(false)
const d = ref(null)
const openUnits = ref([])

/* ============ CR5：雇主信用 + 评价雇主 ============ */

const employer = ref({})
const reviewOpen = ref(false)

/** 接单确认前展示信用卡片；已完成订单只在底部给评价入口 */
const showCreditCard = computed(() => !!d.value && d.value.status === 'WAIT_CREATOR_CONFIRM' && !!employer.value.enterpriseName)

const canReview = computed(() => !!d.value && ['FINISHED', 'SETTLED'].includes(d.value.status))

/** 评价面板同时提供「企业名/信用分/等级/是否已评」，一次请求覆盖卡片与按钮文案 */
async function loadEmployer() {
  const st = d.value?.status
  if (!['WAIT_CREATOR_CONFIRM', 'FINISHED', 'SETTLED'].includes(st)) return
  try {
    employer.value = (await getReviewPanel(props.orderId)) || {}
  } catch (e) {
    // 面板不可用不影响订单主流程
    employer.value = {}
  }
}

function onReviewed(panel) {
  employer.value = { ...employer.value, ...(panel || {}), reviewed: true }
  emit('changed')
}

const units = computed(() => d.value?.units || [])
const timeline = computed(() => d.value?.timeline || [])

/* ============ DEMA8：交付入口显性化 ============ */

/** 首次进入是否已做过「自动展开第一个可交付单元」，之后刷新不再自动收起 */
const firstExpandDone = ref(false)

/** 单元当前是否展开（折叠标题提示文案要用） */
function isUnitOpen(id) {
  return (openUnits.value || []).some((x) => String(x) === String(id))
}

/** 可交付但还没交过时补一个「待交付」色块；statusDesc 已是待交付则不重复 */
function showWaitFlag(u) {
  if (!isEpisode.value || !u?.canDeliver) return false
  if (u.version) return false
  return !String(u.statusDesc || '').includes('待交付')
}

/**
 * DEMA8-R2：按集订单已改为普通卡片列表（不再有折叠），openUnits 只服务于按素材订单的 van-collapse。
 * 按素材时保留原逻辑：首次进入自动展开第一个可交付单元，之后刷新保留展开项。
 */
function syncOpenUnits() {
  const list = units.value || []
  if (isEpisode.value) {
    // 按集：卡片全量直出，折叠状态无意义，清空避免脏值
    openUnits.value = []
    firstExpandDone.value = true
    return
  }
  const keep = (openUnits.value || []).filter((id) => list.some((u) => String(u.id) === String(id)))
  if (!firstExpandDone.value) {
    const first = list.find((u) => u.canDeliver)
    openUnits.value = first ? [first.id] : []
    firstExpandDone.value = true
    return
  }
  openUnits.value = keep
  // 全部收起但仍有可交付单元时，保持入口可见（否则又回到「以为没有上传地方」）
  if (!keep.length) {
    const first = list.find((u) => u.canDeliver)
    if (first) openUnits.value = [first.id]
  }
}

/** 标题行内「上传整集成片」：展开该单元并滚到上传区 */
function onInlineUpload(u) {
  if (!isUnitOpen(u.id)) openUnits.value = [...(openUnits.value || []), u.id]
  nextTick(() => {
    // van-collapse 展开动画约 300ms，等高度稳定再滚，避免滚到折叠态位置
    setTimeout(() => {
      const el = document.querySelector(`[data-ep-upload="${u.id}"]`)
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }, 320)
  })
}


/**
 * DEMA13：内容类型（图片/视频/镜头/文案）
 * 后端随订单详情下发 contentType / contentUnit / progressTitle，缺字段时按同一规则兜底，
 * 页面量词与进度标题统一从这里取，禁止再写死「镜」。
 */
const ct = computed(() => contentTypeInfo(d.value || {}))
const unit = computed(() => d.value?.contentUnit || contentUnit(d.value || {}))
const progTitle = computed(() => d.value?.progressTitle || progressTitle(d.value || {}))

/**
 * DEMA2：按集成片 → 交付页切成「整集上传 + 备注」，不出现镜头清单与整包 ZIP
 * DEMA7（生产 P0）：老订单快照可能没写 outsourceMode，此时按订单验收粒度 / 单元类型兜底，
 * 否则按集订单会渲染成「按素材」，交付单元卡片是空的、也没有整集上传入口
 */
const isEpisode = computed(() => {
  const dv = d.value
  if (!dv) return false
  if (dv.outsourceMode) return dv.outsourceMode === 'EPISODE'
  if (dv.acceptGranularity === 'EPISODE') return true
  return (dv.units || []).some((u) => u.unitType === 'EPISODE')
})

/**
 * DEMA8：可交付单元一旦自动展开就会立刻渲染「备注」输入框，
 * 而 epForm[id] 原来是用户选了文件才创建 → 直接渲染会读 undefined 报错。
 * 所以在数据到位后先把可交付单元的整集表单初始化。
 */
function ensureEpForms() {
  if (!isEpisode.value) return
  for (const u of units.value || []) {
    if (u.canDeliver) ensureEpForm(u.id)
  }
}

function isVideoUrl(url) {
  return /\.(mp4|mov)(\?|$)/i.test(url || '')
}

/* ============ 按集成片：整集交付 ============ */

const epFiles = reactive({})
const epForm = reactive({})

function ensureEpForm(unitId) {
  if (!epForm[unitId]) {
    epForm[unitId] = { videoUrl: '', fileName: '', duration: null, remark: '', uploading: false, submitting: false }
  }
  return epForm[unitId]
}

/** 上传整集成片：后端落交付素材并解析时长，返回地址后暂存，点提交才真正交付 */
async function onEpisodeFile(unit, fileObj) {
  const form = ensureEpForm(unit.id)
  const raw = fileObj?.file
  if (!raw) {
    epFiles[unit.id] = []
    return
  }
  if (!/\.(mp4|mov)$/i.test(raw.name || '')) {
    showToast('整集成片只支持 mp4 / mov')
    epFiles[unit.id] = []
    return
  }
  form.uploading = true
  try {
    const res = await uploadEpisodeFile(props.orderId, unit.id, raw, 'video')
    form.videoUrl = res.url
    form.fileName = res.fileName
    form.duration = res.duration
    showToast('成片已上传，填写备注后可提交交付')
  } catch (e) {
    // 拦截器已提示（格式/体积/登录过期等）
    epFiles[unit.id] = []
  } finally {
    form.uploading = false
  }
}

async function onEpisodeDeliver(unit) {
  const form = ensureEpForm(unit.id)
  if (!form.videoUrl || form.submitting) return
  form.submitting = true
  try {
    await deliverEpisode(props.orderId, {
      unitId: unit.id,
      // DEMA3-D4：带上该集当前版本号，幂等键随版本变化，驳回后重交不会被 60 秒窗口拦 40901
      version: unit.version || 0,
      videoUrl: form.videoUrl,
      duration: form.duration || null,
      remark: form.remark?.trim() || null
    })
    showToast('整集交付已提交，等待按集验收')
    epFiles[unit.id] = []
    epForm[unit.id] = { videoUrl: '', fileName: '', duration: null, remark: '', uploading: false, submitting: false }
    await load()
    emit('changed')
  } catch (e) {
    // 拦截器已提示
  } finally {
    form.submitting = false
  }
}

/* ============ 提交交付（含返工重交） ============ */

const deliverForm = reactive({})
const deliveringUnit = ref(null)

function deliverShots(unitId) {
  return (d.value?.shots || []).filter((s) => s.unitId === unitId && s.canDeliver)
}

function hasRework(unitId) {
  return deliverShots(unitId).some((s) => s.status === 'REWORK')
}

function reworkCount(unitId) {
  return deliverShots(unitId).filter((s) => s.status === 'REWORK').length
}

/* ============ 被返工清单 + 版本历史（OPT3） ============ */

const reworkMap = reactive({})
const openVersions = ref([])

async function loadRework(unitId) {
  if (!unitId) return
  try {
    reworkMap[unitId] = await getReworkOverview(props.orderId, unitId)
  } catch (e) {
    // 旧订单 / 无返工记录：不展示该块，不影响交付
    reworkMap[unitId] = null
  }
}

function loadAllRework() {
  for (const u of units.value || []) {
    if (u.canDeliver || u.status === 'REWORKING' || u.status === 'WAIT_ACCEPT') loadRework(u.id)
  }
}

/** 版本状态文案 */
function versionStatus(v) {
  if (!v) return '-'
  return { PASSED: '通过', REWORK: '被驳回', WAIT_ACCEPT: '待验收' }[v.reviewStatus] || v.reviewStatus
}

/** 为可交付镜头初始化表单；重交镜头带回驳回原因提示 */
function buildDeliverForm() {
  const draft = loadDraft()
  for (const s of d.value?.shots || []) {
    if (s.canDeliver && !deliverForm[s.id]) {
      deliverForm[s.id] = { previewUrl: '', originUrl: '', videoUrl: '', duration: '', ...(draft[s.id] || {}) }
    }
  }
}

/* ---------- 交付草稿：登录过期被踢回登录页时，已填地址不丢（B25） ---------- */

const draftKey = () => `chk_fl_deliver_draft:${props.orderId}`

function loadDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(draftKey()) || '{}') || {}
  } catch (e) {
    return {}
  }
}

function saveDraft() {
  try {
    sessionStorage.setItem(draftKey(), JSON.stringify(deliverForm))
  } catch (e) {
    // 隐私模式/配额满：草稿非关键路径，静默降级
  }
}

/** 交付成功后清掉已提交镜头的草稿，避免下次带出旧地址 */
function clearDraftShots(shotIds) {
  for (const id of shotIds) delete deliverForm[id]
  saveDraft()
}

watch(deliverForm, saveDraft, { deep: true })

async function onDeliver(unit) {
  if (deliveringUnit.value) return
  const shots = []
  for (const s of deliverShots(unit.id)) {
    const f = deliverForm[s.id] || {}
    if (!f.previewUrl || !f.previewUrl.trim()) {
      showToast(`请填写 ${s.shotNo} 的水印预览地址`)
      return
    }
    const shot = {
      shotId: s.id,
      previewUrl: f.previewUrl.trim(),
      originUrl: f.originUrl?.trim() || null,
      videoUrl: f.videoUrl?.trim() || null,
      duration: f.duration ? Number(f.duration) : null
    }
    shots.push(shot)
  }
  deliveringUnit.value = unit.id
  try {
    const res = await deliverOrder(props.orderId, { unitId: unit.id, shots })
    showToast(res?.message || '交付已提交，等待验收')
    await load()
    // 刷新后再清草稿：此时已交镜头不再可交付，删键不会影响渲染
    clearDraftShots(shots.map((s) => s.shotId))
    emit('changed')
  } catch (err) {
    // 拦截器已提示（仅待交付镜头可交 / 单元状态不符等）；
    // 登录过期时会提示并带 redirect 跳登录，草稿保留，回跳后可继续提交
  } finally {
    deliveringUnit.value = null
  }
}

/* ============ 整包交付（ZIP + 清单，B26） ============ */

const pkgFiles = ref([])
const pkgUploading = ref(false)
const pkgProblems = ref([])
const pkgOk = ref(null)

async function onUploadPackage(unit, fileObj) {
  if (pkgUploading.value) return
  const raw = fileObj?.file
  if (!raw) {
    pkgFiles.value = []
    return
  }
  if (!/\.zip$/i.test(raw.name || '')) {
    showToast('请选择 .zip 格式的交付包')
    pkgFiles.value = []
    return
  }
  pkgUploading.value = true
  pkgProblems.value = []
  pkgOk.value = null
  try {
    const res = await uploadDeliverPackage(props.orderId, unit.id, raw)
    if (res?.problems?.length) {
      // 校验未通过：后端未改动任何业务数据，按问题清单改完再传
      pkgProblems.value = res.problems
      showToast('交付包校验未通过')
      return
    }
    pkgOk.value = res
    showToast('交付包已提交，等待验收')
    await load()
    emit('changed')
  } catch (err) {
    // 拦截器已提示（体积超限/格式不允许/登录过期等）
  } finally {
    pkgUploading.value = false
    pkgFiles.value = []
  }
}

/** 清单模板：CSV（BOM 防 Excel 中文乱码） */
function downloadManifestTemplate() {
  const csv = [
    `${ct.value.label}号,文件名,用途,时长`,
    'SH-001,SH-001_preview.jpg,preview,',
    'SH-001,SH-001.mp4,video,15',
    'SH-002,SH-002_preview.png,preview,'
  ].join('\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'manifest.csv'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function statusFallback(status) {
  const map = {
    WAIT_CREATOR_CONFIRM: '待创作者确认',
    CREATING: '创作中',
    DELIVERING: '交付中',
    WAIT_ACCEPT: '待验收',
    REWORKING: '返工中',
    FINISHED: '已完成',
    SETTLED: '已结算',
    CANCELED: '已取消',
    TERMINATED: '已终止'
  }
  return map[status] || status || '-'
}

function unitName(u) {
  if (u.unitType === 'EPISODE') return `第 ${u.episodeNo} 集`
  // DEMA13：后端已按内容类型命名（第 1 张 / 第 1 条 / 第 1 镜 / 第 1 篇 / 第 1 区间 1-3 张），优先用
  if (u.name) return u.name
  if (u.unitType === 'RANGE') return `${u.rangeFrom} – ${u.rangeTo} ${unit.value}`
  return `单元 ${u.seq}`
}

function unitShots(unitId) {
  return (d.value?.shots || []).filter((s) => s.unitId === unitId)
}

async function load() {
  loading.value = true
  error.value = false
  try {
    d.value = await getOrderDetail(props.orderId)
    // DEMA8：先给可交付单元建好整集表单，再决定展开哪些单元
    ensureEpForms()
    // DEMA8：首屏自动展开第一个可交付单元；后续刷新保留展开状态
    syncOpenUnits()
    pkgProblems.value = []
    pkgOk.value = null
    buildDeliverForm()
    loadAllRework()
    loadEmployer()
  } catch (err) {
    // 登录过期：拦截器已提示并带 redirect 跳登录，这里不闪「加载失败」
    const expired = err?.response?.status === 401 || err?.message === '登录已过期'
    if (!expired) error.value = true
  } finally {
    loading.value = false
  }
}

async function onConfirm() {
  // 合同双签是确认接单/开始创作的前置条件
  if (d.value && d.value.contractSigned === false) {
    showToast('请先在下方「服务协议」中完成签署，再确认接单')
    const el = document.getElementById('contract-section')
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }
  try {
    await showConfirmDialog({
      title: '确认接单',
      message: '确认后订单进入创作中，请按承诺交期完成交付；超时未确认订单会自动取消。'
    })
  } catch (e) {
    return
  }
  confirming.value = true
  try {
    await confirmOrder(props.orderId)
    showToast('已确认接单')
    await load()
    emit('changed')
  } catch (err) {
    // 拦截器已提示
  } finally {
    confirming.value = false
  }
}

onMounted(load)
</script>

<style scoped lang="scss">
.order-detail {
  min-height: 100vh;
  /* 底部操作条 + Tabbar 双预留 */
  padding-bottom: calc(150px + env(safe-area-inset-bottom, 0px));
  background: var(--fl-bg);
}

.detail-body {
  padding: 12px 0 4px;
}

.d-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;

  .d-title {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.4;
    flex: 1;
  }

  .d-status {
    flex-shrink: 0;
    font-size: 11px;
    color: #6a5cff;
    background: #f0edff;
    border-radius: 3px;
    padding: 1px 6px;
  }
}

.d-no {
  font-size: 11px;
  color: #969799;
  font-family: Consolas, monospace;
  margin-top: 4px;
}

.d-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 10px;

  .tag {
    font-size: 11px;
    color: #646566;
    background: #f7f8fa;
    border-radius: 3px;
    padding: 2px 7px;
  }
}

.d-todo {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding: 8px 10px;
  background: #fffbe8;
  border-radius: 6px;
  font-size: 12px;
  color: #ad6800;
}

.sec-title {
  font-size: 13.5px;
  font-weight: 600;
  margin-bottom: 12px;
  padding-left: 8px;
  border-left: 3px solid #6a5cff;
}

.prog {
  margin-bottom: 12px;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;

  /* DEMA3-D3：按集成片多一个「返工中」，5 列铺满一行 */
  &.ep {
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
  }

  .metric {
    background: #faf9ff;
    border-radius: 8px;
    padding: 10px 4px;
    text-align: center;

    .mv {
      font-size: 15px;
      font-weight: 600;
      color: #323233;
    }

    .mk {
      font-size: 10.5px;
      color: #969799;
      margin-top: 3px;
    }
  }
}

.auto-tip {
  margin-top: 12px;
  font-size: 11.5px;
  color: #ad6800;
  background: #fffbe8;
  border-radius: 6px;
  padding: 8px 10px;
}

.amount-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 7px 0;
  font-size: 13px;
  color: #646566;
  border-bottom: 1px solid #f2f3f5;

  &:last-child {
    border-bottom: none;
  }

  b {
    font-size: 14px;
    color: #323233;

    &.red {
      color: #ff4d5e;
      font-size: 16px;
    }
  }
}

/* DEMA8：交付单元标题行（名称 + 状态 + 待交付色块 + 行内「上传整集成片」） */
.unit-title-wrap {
  width: 100%;

  .unit-title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }

  .ut-left {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    min-width: 0;
    flex: 1;
  }

  .un {
    font-size: 13px;
    font-weight: 600;
  }

  .us {
    font-size: 11px;
    color: #6a5cff;
    background: #f0edff;
    border-radius: 3px;
    padding: 1px 6px;

    &.warn {
      color: #ff4d5e;
      background: #fff1f0;
    }
  }

  .ut-flag {
    font-size: 10px;
    color: #ad6800;
    background: #fff7e6;
    border: 0.5px solid #ffe7ba;
    border-radius: 3px;
    padding: 1px 5px;
  }

  .ut-upload {
    flex-shrink: 0;
    font-family: inherit;
    font-size: 11px;
    line-height: 1;
    color: #6a5cff;
    background: #fff;
    border: 1px solid #6a5cff;
    border-radius: 999px;
    padding: 5px 9px;

    &:active {
      background: #f0edff;
    }
  }

  .ut-hint {
    font-size: 10.5px;
    color: #8d94a6;
    margin-top: 3px;
  }
}

/* ---------- DEMA8-R2：按集订单普通卡片列表（替代 van-collapse） ---------- */
.ep-unit-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ep-unit-card {
  border: 1px solid #ebedf0;
  border-radius: 10px;
  padding: 10px 12px;
  background: #fff;

  /* 可交付的集给蓝色描边，一眼看出哪里能传 */
  &.deliv {
    border-color: #d9d2ff;
    background: #fbfaff;
  }
}

.ep-unit-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px dashed #ebedf0;

  .eh-left {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    min-width: 0;
  }

  .un {
    font-size: 13.5px;
    font-weight: 600;
    color: #323233;
  }

  .us {
    font-size: 11px;
    color: #6a5cff;
    background: #f0edff;
    border-radius: 3px;
    padding: 1px 6px;

    &.warn {
      color: #ff4d5e;
      background: #fff1f0;
    }
  }

  .ut-flag {
    font-size: 10px;
    color: #ad6800;
    background: #fff7e6;
    border: 0.5px solid #ffe7ba;
    border-radius: 3px;
    padding: 1px 5px;
  }

  .eh-ver {
    flex-shrink: 0;
    font-size: 10.5px;
    color: #969799;
  }
}

.ep-unit-card .unit-body {
  padding-top: 8px;
}

/* 单元缺失提示位于卡片内、不在 .unit-body 作用域下，单独兜一份 */
.ep-empty {
  font-size: 12px;
  line-height: 1.6;
  color: #8d94a6;
  background: #fafbfd;
  border: 1px dashed #e6e8f0;
  border-radius: 6px;
  padding: 10px 12px;
  margin-bottom: 10px;
}

.unit-body {
  font-size: 12px;
  color: #646566;

  .u-row {
    display: flex;
    justify-content: space-between;
    padding: 4px 0;

    .red {
      color: #ff4d5e;
      font-weight: 600;
    }

    &.dim {
      color: #969799;
    }
  }

  .shots {
    margin-top: 8px;
    border-top: 1px dashed #ebedf0;
    padding-top: 8px;

    .shot-row {
      display: flex;
      justify-content: space-between;
      padding: 3px 0;

      .s-no {
        color: #323233;
      }

      .s-status {
        color: #0e9f5b;

        &.bad {
          color: #ff4d5e;
        }
      }
    }

    .s-reject {
      font-size: 11px;
      color: #ff4d5e;
      line-height: 1.6;
      margin: 2px 0;
    }
  }

/* ---------- DEMA2：按集成片 · 整集交付 ---------- */

/* DEMA7：按集订单单元缺失 / 不可交付时的兜底文案，避免卡片空白 */
.ep-empty,
.ep-tip {
  font-size: 12px;
  line-height: 1.6;
  color: #8d94a6;
  background: #fafbfd;
  border: 1px dashed #e6e8f0;
  border-radius: 6px;
  padding: 10px 12px;
}

.ep-tip {
  margin-top: 10px;
}

.ep-panel {
  margin-top: 12px;
  border-top: 1px dashed #ebedf0;
  padding-top: 10px;

  .ep-current {
    .ep-video {
      width: 100%;
      height: 168px;
      border-radius: 8px;
      background: #000;
      object-fit: contain;
    }

    .ep-link {
      display: inline-block;
      font-size: 12px;
      color: #6a5cff;
    }

    .ep-meta {
      display: flex;
      gap: 10px;
      font-size: 11px;
      color: #969799;
      margin-top: 6px;
    }

    .ep-remark {
      font-size: 11.5px;
      color: #646566;
      margin-top: 4px;
      line-height: 1.6;
    }
  }

  .ep-reject {
    margin-top: 8px;
    background: #fff7f7;
    border: 0.5px solid #ffe0e0;
    border-radius: 6px;
    padding: 7px 9px;
    font-size: 11.5px;
    color: #ee0a24;
    line-height: 1.6;
  }

  .ep-upload {
    margin-top: 10px;

    .pkg-tip {
      margin: 6px 0;
    }

    .ep-picked {
      font-size: 11.5px;
      color: #07c160;
      margin: 6px 0;
      word-break: break-all;
    }
  }
}

.pkg-panel {
  margin-top: 12px;
  border-top: 1px dashed #ebedf0;
  padding-top: 10px;
  .dp-title {
    font-size: 12.5px;
    font-weight: 600;
    color: #323233;
  }

  .pkg-tip {
    font-size: 11px;
    color: #969799;
    line-height: 1.6;
    margin: 6px 0;
  }

  .pkg-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    margin: 4px 0 2px;
  }

  .pkg-problems {
    margin-top: 8px;
    background: #fff7f7;
    border: 1px solid #ffe1e1;
    border-radius: 6px;
    padding: 8px 10px;

    .pp-title {
      font-size: 11.5px;
      font-weight: 600;
      color: #ff4d5e;
      margin-bottom: 4px;
    }

    .pp-item {
      font-size: 11px;
      color: #646566;
      line-height: 1.7;
      word-break: break-all;
    }
  }

  .pkg-ok {
    margin-top: 8px;
    font-size: 11.5px;
    color: #0e9f5b;
  }
}

.deliver-panel {
  margin-top: 12px;
  border-top: 1px dashed #ebedf0;
  padding-top: 10px;

  .dp-title {
    font-size: 12.5px;
    font-weight: 600;
    color: #323233;
    display: flex;
    align-items: center;
    gap: 8px;

    .dp-badge {
      font-size: 10.5px;
      font-weight: 400;
      color: #ff4d5e;
      background: #fff1f0;
      border-radius: 3px;
      padding: 1px 6px;
    }
  }

  .dp-shot {
    background: #faf9ff;
    border-radius: 8px;
    padding: 8px 10px;
    margin-top: 8px;

    .dp-head {
      display: flex;
      align-items: center;
      gap: 8px;

      .dp-no {
        font-size: 12.5px;
        font-weight: 600;
        color: #323233;
      }

      .dp-tag {
        font-size: 10.5px;
        color: #6a5cff;
        background: #f0edff;
        border-radius: 3px;
        padding: 1px 6px;

        &.rework {
          color: #ff4d5e;
          background: #fff1f0;
        }
      }
    }

    .dp-reject {
      font-size: 11px;
      color: #ff4d5e;
      line-height: 1.6;
      margin-top: 4px;
    }

    .dp-field {
      padding: 5px 0;
      background: transparent;
    }
  }

  .dp-btn {
    margin-top: 10px;
  }

  .dp-tip {
    font-size: 10.5px;
    color: #969799;
    margin-top: 8px;
    line-height: 1.6;
  }
}
}

.tl-action {
  font-size: 13px;
  margin: 0;
}

.tl-remark {
  font-size: 11.5px;
  color: #646566;
  margin: 4px 0 0;
}

.tl-time {
  font-size: 11px;
  color: #969799;
  margin: 4px 0 0;
}

.detail-bar {
  position: fixed;
  left: 0;
  right: 0;
  /* 停在 Tabbar 上方，不遮挡底部导航 */
  bottom: calc(58px + env(safe-area-inset-bottom, 0px));
  padding: 10px var(--fl-gutter);
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: saturate(180%) blur(14px);
  border-top: 0.5px solid rgba(24, 24, 39, 0.06);
  box-shadow: 0 -8px 24px rgba(40, 30, 90, 0.06);
  z-index: 20;
}

/* ---------- 被返工清单 + 版本历史（OPT3） ---------- */

.rework-panel {
  margin-top: 10px;
  background: #fff7f7;
  border: 0.5px solid #ffe0e0;
  border-radius: 8px;
  padding: 9px 10px;

  .rw-title {
    font-size: 12px;
    font-weight: 600;
    color: #c0392b;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }

  .rw-limit {
    font-size: 10.5px;
    color: #969799;
    font-weight: 400;
  }

  .rw-item {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 0.5px dashed #ffe0e0;
  }

  .rw-head {
    display: flex;
    justify-content: space-between;
    font-size: 12px;

    .rw-no {
      font-family: Consolas, monospace;
      color: #323233;
    }

    .rw-times {
      font-size: 10.5px;
      color: #ee0a24;
    }
  }

  .rw-reason {
    font-size: 11.5px;
    color: #646566;
    margin-top: 3px;
    line-height: 1.6;
  }

  .rw-vers {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 5px;
  }

  .rw-ver {
    font-size: 10px;
    color: #646566;
    background: #fff;
    border: 0.5px solid #eee;
    border-radius: 3px;
    padding: 1px 5px;

    &.rework {
      color: #ee0a24;
      border-color: #ffd7d7;
    }

    &.passed {
      color: #07c160;
      border-color: #c8f0d8;
    }
  }

  .rw-tip {
    font-size: 10.5px;
    color: #969799;
    margin-top: 8px;
    line-height: 1.6;
  }

  .rw-vrow {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    padding: 4px 0;
    border-bottom: 0.5px solid #f5f6f8;

    .rw-vno {
      font-family: Consolas, monospace;
      color: #6a5cff;
      min-width: 32px;
    }

    .rw-vmeta {
      flex: 1;
      color: #646566;
    }

    .rw-vst {
      font-size: 10px;

      &.passed {
        color: #07c160;
      }

      &.rework {
        color: #ee0a24;
      }
    }
  }
}
</style>

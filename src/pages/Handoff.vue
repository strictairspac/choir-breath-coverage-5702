<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportHandoff } from '../core/exports'
import { isRunStale } from '../core/cue'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import type { Cue, Snapshot } from '../core/types'
import ResultPanel from '../components/ResultPanel.vue'
import SectionHead from '../components/SectionHead.vue'
import CueSealView from '../components/CueSealView.vue'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')

const run = computed<Snapshot | undefined>(() => app.state.runs.find(row => row.id === selected.value) ?? app.state.runs[0])
const cue = computed<Cue | undefined>(() => app.state.handoffs.find(item => item.runId === run.value?.id))
const stale = computed(() => (run.value ? isRunStale(run.value, app.state) : false))
const canSign = computed(() => app.state.role === 'reviewer' && !cue.value && !stale.value)

function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
}
function sign() {
  if (!run.value) return
  error.value = workspace.sign(run.value.id, note.value)
  if (!error.value) note.value = ''
}
function download() {
  if (run.value && cue.value) exportHandoff(run.value, cue.value)
}
function cueFor(runId: string) {
  return app.state.handoffs.find(item => item.runId === runId)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="按最新演算签发带缺口时段的排练提示；凭证封存当时名单、参数、缺口与每人换气拍位和时长。" />
    <div v-if="run" class="work-grid">
      <div class="result-stack">
        <section class="panel">
          <h2>演算历史</h2>
          <div class="run-list">
            <button v-for="row in app.state.runs" :key="row.id" class="run-choice" :aria-pressed="run.id === row.id"
              data-testid="run-choice" :data-run-id="row.id" :data-revision="row.revision" @click="choose(row.id)">
              <strong>{{ row.scenario }}</strong>
              <small class="run-meta">
                {{ rowTime(row.at) }} · {{ row.inputs.length }} 条输入 · 版本 r{{ row.revision }}
                <StatusPill v-if="cueFor(row.id)" tone="good">已签发封存</StatusPill>
                <StatusPill v-else-if="isRunStale(row, app.state)" tone="warn">登记已变更·旧结论已失效</StatusPill>
                <StatusPill v-else tone="neutral">当前版本</StatusPill>
              </small>
            </button>
          </div>
        </section>

        <section class="panel" data-testid="handoff-panel">
          <div class="actions handoff-head">
            <h2>交接凭证</h2>
            <StatusPill :tone="cue ? 'good' : stale ? 'warn' : 'neutral'">{{ cue ? '已签发' : stale ? '旧结论已失效' : '待签发' }}</StatusPill>
          </div>

          <CueSealView v-if="cue" :cue="cue" />
          <template v-else>
            <div v-if="stale" class="version-banner" data-testid="sign-stale-warning" role="alert">
              这份演算基于登记版本 r{{ run.revision }}，当前登记已更新到 r{{ app.state.revision }}。
              登记变化后旧结论已失效：不能把旧演算与新登记混用签发。请
              <RouterLink class="app-link" to="/workbench">按最新登记重新演算</RouterLink>
              后再签发，或停下核对。
            </div>
            <label class="field" data-testid="sign-note-field">
              <span>交接说明（写给伴奏员的排练提示）</span>
              <textarea v-model="note" rows="3" data-testid="sign-note" :disabled="app.state.role !== 'reviewer'"
                placeholder="例如：请按缺口时段重点跟练，注意两处同时换气的衔接。" />
            </label>
            <div class="actions action-row">
              <AppButton primary data-testid="sign-cue" :disabled="!canSign" @click="sign">{{ meta.handoff }}</AppButton>
              <AppButton data-testid="export-cue" disabled title="签发后可导出凭证">导出凭证</AppButton>
            </div>
            <p v-if="error" class="feedback" role="alert" data-testid="sign-error">{{ error }}</p>
            <p v-if="app.state.role !== 'reviewer'" class="role-hint">当前身份为{{ app.state.role === 'operator' ? '录入员' : '访客' }}，请切换到复核员后签发；录入员可导出已签发凭证。</p>
          </template>

          <div v-if="cue" class="actions action-row">
            <AppButton primary data-testid="export-cue" :disabled="app.state.role === 'reader'" @click="download">导出签发凭证 JSON</AppButton>
            <RouterLink class="app-link" to="/workbench">返回{{ meta.modules[2] }}（按最新登记复算）</RouterLink>
          </div>
          <p v-if="cue && stale" class="seal-immutable-note" data-testid="seal-immutable-note">
            登记在签发后又有更新；本封存凭证仍保留签发开始完整版本的名单、参数、缺口与每人换气拍位和时长，导出内容不会随之改变。
          </p>
          <p v-if="cue && app.state.role === 'reader'" class="role-hint">访客身份不可导出签发凭证，请切换身份。</p>
        </section>
      </div>
      <div>
        <div v-if="stale && !cue" class="version-banner result-stale-banner" data-testid="result-stale-banner">
          右侧为旧版本演算结论，已随登记变化失效；请重新演算。
        </div>
        <ResultPanel :result="run.result" />
      </div>
    </div>
    <section v-else class="empty">暂无结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink></section>
  </main>
</template>

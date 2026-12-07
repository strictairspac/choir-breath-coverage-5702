<script setup lang="ts">
import { computed } from 'vue'
import type { Cue, GapWindow } from '../core/types'
import { memberCount } from '../core/records'
import { numberLabel, roleLabel, rowTime, secondsLabel } from '../core/workspace'

const props = defineProps<{ cue: Cue }>()

const allGaps = computed<GapWindow[]>(() => props.cue.report.parts.flatMap(part => part.gaps))
const totalMembers = computed(() => memberCount(props.cue.items))
const parameterRows = computed(() => [
  { label: '节拍速度', value: `${numberLabel(Number(props.cue.parameters.tempo ?? 0))} BPM` },
  { label: '长句长度', value: `${numberLabel(Number(props.cue.parameters.length ?? 0))} 拍` },
  { label: '每声部最少发声人数', value: `${numberLabel(Number(props.cue.parameters.minimum ?? 0))} 人` },
])
</script>

<template>
  <article class="cue-seal" data-testid="cue-certificate" :data-cue-id="cue.id" :data-run-id="cue.runId">
    <header class="cue-seal-head">
      <StatusPill tone="good">完整版本已封存</StatusPill>
      <span class="cue-seal-meta">凭证号 {{ cue.id.slice(0, 8) }} · {{ rowTime(cue.at) }} 由{{ roleLabel(cue.role) }}签发 · 登记版本 r{{ cue.revision }}</span>
    </header>
    <p class="signed-note" data-testid="cue-note">{{ cue.note }}</p>

    <section class="cue-block" data-testid="cue-roster">
      <h3>当时名单 · {{ cue.roster.length }} 个声部 / {{ totalMembers }} 名团员</h3>
      <ul class="roster-list">
        <li v-for="part in cue.roster" :key="part.group" class="roster-row" data-testid="cue-roster-part" :data-group="part.group">
          <strong>{{ part.group }}</strong>
          <span class="roster-names">{{ part.members.join('、') }}</span>
          <small>{{ part.members.length }} 人</small>
        </li>
      </ul>
    </section>

    <section class="cue-block" data-testid="cue-parameters">
      <h3>签发参数 · {{ cue.scenario }}</h3>
      <dl class="cue-params">
        <div v-for="row in parameterRows" :key="row.label"><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div>
      </dl>
    </section>

    <section class="cue-block" data-testid="cue-gaps">
      <h3>带缺口时段 · {{ cue.report.gapCount }} 段 · 累计 {{ secondsLabel(cue.report.gapDurationSeconds) }} 秒</h3>
      <p v-if="!allGaps.length" class="muted cue-empty">封存版本中四个声部在整句均满足最少发声人数，无缺口时段。</p>
      <ol v-else class="gap-window-list">
        <li v-for="gap in allGaps" :key="gap.id" class="gap-window" data-testid="cue-gap"
          :data-part="gap.group" :data-start-seconds="gap.startSeconds" :data-end-seconds="gap.endSeconds"
          :data-lowest="gap.lowestVoices" :data-required="gap.required">
          <div class="gap-window-title">
            <strong>{{ gap.group }} · 第 {{ gap.index }} 段连续缺口</strong>
            <StatusPill tone="warn">少 {{ gap.deficit }} 人</StatusPill>
          </div>
          <p class="gap-window-range" data-testid="cue-gap-range">
            {{ secondsLabel(gap.startSeconds) }}–{{ secondsLabel(gap.endSeconds) }} 秒
            <small>（约第 {{ numberLabel(gap.startBeat) }}–{{ numberLabel(gap.endBeat) }} 拍）</small>
          </p>
          <p class="gap-window-detail">最低发声 {{ gap.lowestVoices }} 人 / 要求 {{ gap.required }} 人；缺口期间换气：{{ gap.breathing.map(person => person.name).join('、') || '无重叠登记' }}</p>
        </li>
      </ol>
    </section>

    <section class="cue-block" data-testid="cue-breaths">
      <h3>每人的换气拍位与时长（按签发版本冻结）</h3>
      <div v-for="part in cue.report.parts" :key="part.group" class="cue-breath-group"
        data-testid="cue-breath-group" :data-group="part.group">
        <h4 class="cue-breath-part">
          <span>{{ part.group }}</span><small>{{ part.memberCount }} 名团员 · {{ part.breaths.length }} 次换气</small>
        </h4>
        <div class="table-scroll">
          <table class="cue-breath-table" aria-label="封存的每人换气拍位与时长">
            <thead><tr><th scope="col">团员</th><th scope="col">换气拍位</th><th scope="col">换气耗时</th><th scope="col">半开占用区间（秒）</th></tr></thead>
            <tbody>
              <tr v-for="(breath, index) in part.breaths" :key="breath.recordId + '-' + index"
                data-testid="cue-breath" :data-group="part.group" :data-name="breath.name"
                :data-beat="breath.beat" :data-duration="breath.duration">
                <th scope="row">{{ breath.name }}</th>
                <td>第 {{ numberLabel(breath.beat) }} 拍</td>
                <td>{{ numberLabel(breath.duration) }} 秒</td>
                <td class="mono">{{ secondsLabel(breath.startSeconds) }} – {{ secondsLabel(breath.endSeconds) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p v-if="!cue.report.parts.length" class="muted cue-empty">该凭证没有可展示的有效换气区间。</p>
    </section>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Result } from '../core/types'
import { numberLabel, secondsLabel } from '../core/workspace'
import PlotPanel from './PlotPanel.vue'
import MetricsStrip from './MetricsStrip.vue'

const props = defineProps<{ result: Result }>()
const gaps = computed(() => props.result.report?.parts.flatMap(part => part.gaps) ?? [])
</script>

<template>
  <div class="result-stack" data-testid="result">
    <section class="panel"><h2>{{ result.headline }}</h2><p>{{ result.summary }}</p><MetricsStrip :metrics="result.metrics" /></section>
    <section v-if="gaps.length" class="panel gap-panel" data-testid="gap-windows">
      <h2>覆盖不足的连续时段</h2>
      <p class="muted">同一声部相邻的低人数区间已合并；半开区间端点相接视为同一段。</p>
      <ol class="gap-window-list compact">
        <li v-for="gap in gaps" :key="gap.id" class="gap-window" :data-testid="gap.id"
          :data-part="gap.group" :data-start="gap.startSeconds" :data-end="gap.endSeconds">
          <div class="gap-window-title">
            <strong>{{ gap.group }} · 第 {{ gap.index }} 段</strong>
            <StatusPill tone="warn">最低 {{ gap.lowestVoices }} / 要求 {{ gap.required }} 人</StatusPill>
          </div>
          <p class="gap-window-range">{{ secondsLabel(gap.startSeconds) }}–{{ secondsLabel(gap.endSeconds) }} 秒
            <small>（第 {{ numberLabel(gap.startBeat) }}–{{ numberLabel(gap.endBeat) }} 拍，时长 {{ secondsLabel(gap.durationSeconds) }} 秒）</small></p>
          <p class="gap-window-detail">同时换气：{{ gap.breathing.map(person => person.name + '（第' + numberLabel(person.beat) + '拍）').join('、') || '无' }}</p>
        </li>
      </ol>
    </section>
    <section class="panel"><PlotPanel :plot="result.plot" />
      <ul class="findings"><li v-for="finding in result.findings" :key="finding.id">
        <div><h3>{{ finding.title }}</h3><p>{{ finding.detail }}</p></div><StatusPill :tone="finding.tone">{{ finding.value }}</StatusPill>
      </li></ul>
    </section>
  </div>
</template>

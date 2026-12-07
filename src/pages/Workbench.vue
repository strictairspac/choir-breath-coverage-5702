<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { isRunStale } from '../core/cue'
import { useWorkspace, workspace } from '../store'
import FieldInput from '../components/FieldInput.vue'
import ResultPanel from '../components/ResultPanel.vue'
import ScenarioPicker from '../components/ScenarioPicker.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const scenarioIndex = ref(0)
const values = ref({ ...scenarios[0].values })
const excluded = ref<string[]>([])
const error = ref('')
const notice = ref('')
const run = computed(() => app.state.runs[0])
const latestStale = computed(() => (run.value ? isRunStale(run.value, app.state) : false))
function choose(index: number) {
  scenarioIndex.value = index
  values.value = { ...scenarios[index].values }
  error.value = ''
  notice.value = ''
}
function toggle(id: string) {
  excluded.value = excluded.value.includes(id) ? excluded.value.filter(value => value !== id) : [...excluded.value, id]
}
function submit() {
  const selected = app.state.items.filter(item => !excluded.value.includes(item.id)).map(item => item.id)
  const result = workspace.run(values.value, scenarios[scenarioIndex.value].name, selected)
  error.value = result
  notice.value = result ? '' : `演算已保存（${scenarios[scenarioIndex.value].name}），可前往${meta.modules[3]}签发。`
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="选择方案与输入登记，生成可以复核的结果；登记每次改动都会让旧演算标记失效。" />
    <div class="work-grid">
      <form class="panel" novalidate @submit.prevent="submit">
        <h2>演算方案</h2><ScenarioPicker :active="scenarioIndex" @choose="choose" />
        <div class="form-grid compact">
          <FieldInput v-for="field in controls" :key="field.key" :field="field" :value="values[field.key] ?? ''"
            @change="values[field.key] = $event" />
        </div>
        <fieldset class="checklist"><legend>输入换气登记（同一团员的每次换气都是独立一条）</legend>
          <label v-for="item in app.state.items" :key="item.id" :data-testid="'record-option-' + item.id">
            <input type="checkbox" :checked="!excluded.includes(item.id)" @change="toggle(item.id)" />
            <span>{{ item.name }} · {{ item.group }} · 第 {{ item.values.beat }} 拍 / {{ item.values.duration }} 秒</span>
          </label>
        </fieldset>
        <div class="actions"><AppButton primary type="submit" data-testid="run-analysis" :disabled="app.state.role === 'reader'">{{ meta.action }}</AppButton>
          <RouterLink v-if="app.state.runs.length >= 2" class="app-link" to="/compare">{{ meta.modules[4] }}</RouterLink>
          <RouterLink v-if="run" class="app-link" to="/handoff">转到{{ meta.modules[3] }}</RouterLink>
        </div>
        <p v-if="notice" class="notice" role="status" data-testid="run-notice">{{ notice }}</p>
        <p v-if="error" class="feedback" role="alert" data-testid="run-error">{{ error }}</p>
      </form>
      <div>
        <p v-if="latestStale" class="version-banner" data-testid="workbench-stale">
          最新演算基于登记版本 r{{ run?.revision }}，当前登记已是 r{{ app.state.revision }}：登记变化后旧结论已失效，请按最新登记重新运行演算。
        </p>
        <ResultPanel v-if="run" :result="run.result" />
        <section v-else class="panel"><h2>等待演算</h2><p>{{ meta.method }}</p></section>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { fields } from '../domain/records'
import type { Item } from '../core/types'
import FieldInput from './FieldInput.vue'

const props = defineProps<{ source: Item; groups?: string[]; onSave: (item: Item) => string; onRemove: (id: string) => string }>()
const emit = defineEmits<{ close: [] }>()
const item = ref({ ...props.source, values: { ...props.source.values } })
const confirm = ref(false)
const error = ref('')
const dialog = ref<HTMLElement>()
let previous: HTMLElement | null
onMounted(() => {
  previous = document.activeElement as HTMLElement | null
  dialog.value?.querySelector('input')?.focus()
})
onBeforeUnmount(() => { previous?.focus() })
function finish(message: string) {
  if (message) error.value = message
  else emit('close')
}
</script>

<template>
  <div class="edit-layer" @keydown.esc="$emit('close')">
    <section ref="dialog" class="edit-sheet" role="dialog" aria-modal="true" aria-labelledby="editor-heading" data-testid="record-editor">
      <div class="editor-title"><h2 id="editor-heading">{{ source.id ? '编辑换气登记' : '新增换气登记' }}</h2><AppButton data-testid="editor-close" @click="$emit('close')">关闭</AppButton></div>
      <form class="form-grid" novalidate @submit.prevent="finish(onSave(item))">
        <label class="field"><span>团员姓名</span><input v-model="item.name" name="name" data-testid="record-name" placeholder="例如：周棠（同一团员多次换气请分别登记）" /></label>
        <label class="field"><span>发声声部</span>
          <input v-model="item.group" name="group" data-testid="record-group" list="voice-group-options" placeholder="女高音 / 女低音 / 男高音 / 男低音" />
          <datalist id="voice-group-options">
            <option v-for="name in groups ?? []" :key="name" :value="name" />
          </datalist>
        </label>
        <div class="form-grid compact"><FieldInput v-for="field in fields" :key="field.key" :field="field"
          :value="item.values[field.key] ?? ''" @change="item.values[field.key] = $event" /></div>
        <label class="field"><span>备注</span><textarea v-model="item.note" rows="2" data-testid="record-note" /></label>
        <p v-if="error" class="feedback" role="alert" data-testid="editor-error">{{ error }}</p>
        <div class="actions action-row">
          <AppButton primary type="submit" data-testid="record-save">保存登记</AppButton>
          <AppButton v-if="source.id" data-testid="record-delete" @click="confirm ? finish(onRemove(item.id)) : (confirm = true)">{{ confirm ? '确认删除这条换气登记' : '删除记录' }}</AppButton>
        </div>
        <p v-if="confirm" class="delete-hint" role="status">删除后该登记不再参与最新演算；已签发凭证中的封存内容不受影响。</p>
      </form>
    </section>
  </div>
</template>

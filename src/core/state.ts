import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import { itemsSignature } from './records'
import { buildCue, isRunStale } from './cue'
import type { Item, Parameters, Role, Snapshot, State } from './types'

/** 首次装载样例时的登记版本；每次保存/删除登记都会 +1 */
export const INITIAL_REVISION = 1

export function createWorkspace() {
  let current: State = readState() ?? {
    items: structuredClone(seedRecords),
    runs: [],
    handoffs: [],
    role: 'operator',
    revision: INITIAL_REVISION,
  }
  const observers = new Set<() => void>()

  /** 唯一提交入口：状态对象与浏览器存储在同一个同步步骤内写入，杜绝两个版本混用 */
  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  /** 登记修改（保存/删除）：替换记录集合并推进登记版本，旧演算由此失效 */
  function commitRecords(items: Item[]) {
    return commit({ ...current, items, revision: current.revision + 1 })
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) {
      return commit({ ...current, role })
    },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item: Item = {
        ...source,
        name: source.name.trim(),
        group: source.group.trim(),
        values: { ...source.values },
      }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) {
        return commitRecords([...current.items, { ...item, id: crypto.randomUUID() }])
      }
      const exists = current.items.some(existing => existing.id === item.id)
      if (!exists) return '这条换气登记已不存在，请刷新后重试。'
      return commitRecords(current.items.map(existing => (existing.id === item.id ? item : existing)))
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      if (!current.items.some(item => item.id === id)) return '这条换气登记已不存在。'
      return commitRecords(current.items.filter(item => item.id !== id))
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        // 演算立即冻结本次输入的完整副本与登记版本，后续登记改动不影响这份结论。
        const frozenItems = items.map(item => ({ ...item, values: { ...item.values } }))
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          items: frozenItems,
          revision: current.revision,
          signature: itemsSignature(frozenItems),
          result: evaluate(frozenItems, parameters),
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    /**
     * 签发：复核员对一份演算签发封存提示。
     * - 演算基于的登记版本若已被修改，旧结论失效，拒绝混用版本，要求重新演算（停下重来）；
     * - 版本一致时，凭证完全由演算的冻结完整版本构建，并在一次同步提交中落盘封存。
     */
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const run = current.runs.find(candidate => candidate.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (current.handoffs.some(cue => cue.runId === runId)) return '这份记录已签发。'
      if (isRunStale(run, current)) {
        return `登记已从版本 ${run.revision} 更新到 ${current.revision}，旧结论已失效；请按最新登记重新演算后再签发，不能混用两个版本。`
      }
      const cue = buildCue(run, note, current.role)
      return commit({ ...current, handoffs: [cue, ...current.handoffs] })
    },
    isRunStale(run: Snapshot) {
      return isRunStale(run, current)
    },
  }
}

export const workspace = createWorkspace()

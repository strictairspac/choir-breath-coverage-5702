import { meta } from './workspace'
import type { Cue, CoverageReport, Role, Snapshot, State } from './types'

const KEY = meta.slug + ':workspace:v2'
const LEGACY_KEY = meta.slug + ':workspace:v1'

type StorageLike = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

function memoryBackend(): StorageLike {
  const store = new Map<string, string>()
  return {
    getItem: key => (store.has(key) ? store.get(key)! : null),
    setItem: (key, value) => { store.set(key, value) },
    removeItem: key => { store.delete(key) },
  }
}

function resolveBackend(): StorageLike {
  try {
    const candidate = (globalThis as { localStorage?: StorageLike }).localStorage
    if (candidate && typeof candidate.getItem === 'function' && typeof candidate.setItem === 'function') {
      return candidate
    }
  } catch {
    // 某些受限环境访问 localStorage 会抛异常，退回内存存储。
  }
  return memoryBackend()
}

const backend = resolveBackend()

const ROLES: Role[] = ['operator', 'reviewer', 'reader']

const emptyReport = (minimum: number): CoverageReport => ({
  settingsValid: false,
  tempo: 0,
  length: 0,
  minimum,
  phraseSeconds: 0,
  parts: [],
  gapCount: 0,
  gapDurationSeconds: 0,
  invalidRecords: [],
})

const emptyResult = { headline: '', summary: '', metrics: [], findings: [], plot: { title: '', unit: '', marks: [], variant: 'bars' as const } }

type LegacyHandoff = {
  id?: string
  runId?: string
  at?: string
  note?: string
  report?: CoverageReport
  items?: Snapshot['items']
}

/** 兼容旧版（v1）状态：补齐版本号与冻结快照字段，旧签发尽量重建为封存凭证。 */
function migrate(data: Record<string, unknown>): State | undefined {
  if (!Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
  if (typeof data.role !== 'string' || !ROLES.includes(data.role as Role)) return

  const revision = typeof data.revision === 'number' && Number.isFinite(data.revision) ? data.revision : 1
  const legacyRuns = data.runs as Snapshot[]
  const runs: Snapshot[] = legacyRuns.map(run => ({
    ...run,
    items: Array.isArray(run.items) ? run.items : [],
    revision: typeof run.revision === 'number' ? run.revision : revision,
    signature: typeof run.signature === 'string' ? run.signature : '',
  }))
  const runById = new Map<string, Snapshot>(runs.map(run => [run.id, run]))

  const handoffs: Cue[] = (data.handoffs as LegacyHandoff[]).map((handoff): Cue => {
    if (handoff.id && handoff.report && handoff.items) {
      return handoff as Cue
    }
    const run = handoff.runId ? runById.get(handoff.runId) : undefined
    const at = typeof handoff.at === 'string' ? handoff.at : new Date().toISOString()
    const note = typeof handoff.note === 'string' ? handoff.note : ''
    if (!run) {
      return {
        id: handoff.id ?? crypto.randomUUID(),
        runId: handoff.runId ?? '',
        at,
        note,
        role: 'reviewer',
        scenario: '',
        parameters: {},
        revision,
        items: handoff.items ?? [],
        roster: [],
        report: handoff.report ?? emptyReport(1),
        result: emptyResult,
        runAt: at,
      }
    }
    return {
      id: handoff.id ?? crypto.randomUUID(),
      runId: run.id,
      at,
      note,
      role: 'reviewer',
      scenario: run.scenario,
      parameters: { ...run.parameters },
      revision: run.revision,
      items: run.items,
      roster: [],
      report: run.result.report ?? emptyReport(Number(run.parameters.minimum) || 1),
      result: run.result ?? emptyResult,
      runAt: run.at,
    }
  })

  return { items: data.items as State['items'], runs, handoffs, role: data.role as Role, revision }
}

export function readState(): State | undefined {
  const raw = backend.getItem(KEY) ?? backend.getItem(LEGACY_KEY)
  if (!raw) return undefined
  try {
    return migrate(JSON.parse(raw) as Record<string, unknown>)
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    backend.setItem(KEY, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}

export const storageKey = KEY

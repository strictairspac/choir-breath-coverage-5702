import type { Cue, Role, Snapshot, State } from './types'
import { rosterByGroup } from './records'

/**
 * 按一份演算的冻结完整版本封存签发提示。
 * 注意：这里只读取 run 自身的冻结副本，绝不读取当前登记，
 * 因此签发与登记修改即使在同一提交批次中，凭证也不会混用两个版本。
 */
export function buildCue(run: Snapshot, note: string, role: Role, at: string = new Date().toISOString()): Cue {
  return {
    id: crypto.randomUUID(),
    runId: run.id,
    at,
    note: note.trim(),
    role,
    scenario: run.scenario,
    parameters: { ...run.parameters },
    revision: run.revision,
    items: run.items.map(item => ({ ...item, values: { ...item.values } })),
    roster: rosterByGroup(run.items),
    report: run.result.report ?? {
      settingsValid: false,
      tempo: Number(run.parameters.tempo) || 0,
      length: Number(run.parameters.length) || 0,
      minimum: Number(run.parameters.minimum) || 1,
      phraseSeconds: 0,
      parts: [],
      gapCount: 0,
      gapDurationSeconds: 0,
      invalidRecords: [],
    },
    result: run.result,
    runAt: run.at,
  }
}

/** 演算所依据的登记版本是否已被后续登记修改超越（旧结论失效） */
export function isRunStale(run: Pick<Snapshot, 'revision'>, state: Pick<State, 'revision'>): boolean {
  return run.revision !== state.revision
}

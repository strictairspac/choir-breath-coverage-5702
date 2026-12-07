export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone | 'breath' | 'gap' }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot; report?: CoverageReport }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = {
  id: string
  at: string
  scenario: string
  parameters: Parameters
  /** 展示用输入摘要：团员 · 记录 id */
  inputs: string[]
  /** 本次演算使用的完整登记冻结副本（名单、拍位、时长都在其中） */
  items: Item[]
  /** 演算开始时的登记版本号 */
  revision: number
  /** 输入内容指纹，用于核对冻结版本 */
  signature: string
  result: Result
}

/** 单人的一次换气占用（半开区间 [startSeconds, endSeconds)） */
export type BreathSpan = {
  recordId: string
  name: string
  beat: number
  duration: number
  startSeconds: number
  endSeconds: number
  startBeat: number
  endBeat: number
}

/** 缺口时段内正在换气的团员 */
export type GapBreath = { recordId: string; name: string; beat: number; duration: number }

/** 同一声部相邻低人数段合并后的连续覆盖不足窗口 */
export type GapWindow = {
  id: string
  group: string
  index: number
  startSeconds: number
  endSeconds: number
  durationSeconds: number
  startBeat: number
  endBeat: number
  lowestVoices: number
  required: number
  deficit: number
  breathing: GapBreath[]
  detail: string
}

export type PartCoverage = {
  group: string
  /** 本次参与演算的到场团员名单（按首次登记顺序去重），即基线发声人数 */
  roster: string[]
  memberCount: number
  /** 该声部每人的每一次换气（同一团员可出现多条） */
  breaths: BreathSpan[]
  gaps: GapWindow[]
  lowest: number
}

export type CoverageReport = {
  settingsValid: boolean
  tempo: number
  length: number
  minimum: number
  phraseSeconds: number
  parts: PartCoverage[]
  gapCount: number
  gapDurationSeconds: number
  invalidRecords: { id: string; name: string }[]
}

/** 签发时按签发开始的完整演算版本封存的排练提示（凭证），之后登记变化也不改变它 */
export type Cue = {
  id: string
  runId: string
  at: string
  note: string
  role: Role
  scenario: string
  parameters: Parameters
  /** 所依据的登记版本；与 run.revision 一致 */
  revision: number
  /** 冻结的完整登记：名单、每人换气拍位与时长 */
  items: Item[]
  roster: { group: string; members: string[] }[]
  /** 结构化复核结果：缺口时段与每人换气区间 */
  report: CoverageReport
  result: Result
  runAt: string
}

/** @deprecated 旧命名，保留为 Cue 的别名 */
export type Handoff = Cue
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Cue[]; role: Role; revision: number }

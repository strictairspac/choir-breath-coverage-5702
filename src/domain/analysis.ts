import type {
  BreathSpan,
  CoverageReport,
  Finding,
  GapWindow,
  Item,
  Parameters,
  PartCoverage,
  PlotBlock,
  Result,
} from '../core/types'

type Segment = { startMicro: number; endMicro: number; voices: number }
type RawGap = { startMicro: number; endMicro: number; lowest: number; segments: Segment[] }
type RawBreath = { item: Item; startMicro: number; endMicro: number }

const MICRO = 1_000_000
const read = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : NaN)
const seconds3 = (micro: number) => (micro / MICRO).toFixed(3)
const secondsToBeat = (seconds: number, tempo: number) => (seconds * tempo) / 60
const roundMicro = (seconds: number) => Math.round(seconds * MICRO)

/**
 * 事件扫描：同一时间戳上的变动先求和再推进，保证半开区间边界正确。
 * 基线人数为该声部到场团员（按姓名去重）数；每条换气登记（同一团员的多次换气）
 * 各自贡献一次 -1 / +1 占用。
 */
function sweep(events: Map<number, number>, baseline: number): Segment[] {
  const points = [...events.keys()].sort((a, b) => a - b)
  const segments: Segment[] = []
  let voices = baseline
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index]
    voices += events.get(start) ?? 0
    const end = points[index + 1]
    const previous = segments.at(-1)
    if (previous && previous.voices === voices && previous.endMicro === start) {
      previous.endMicro = end
    } else {
      segments.push({ startMicro: start, endMicro: end, voices })
    }
  }
  return segments
}

function buildTimeline(parts: PartCoverage[], phraseMicro: number): NonNullable<Result['plot']['layout']> {
  const width = 1000
  const labelWidth = 96
  const padding = 12
  const trackWidth = width - labelWidth - padding
  const rowHeight = 36
  const top = 12
  const height = top + parts.length * rowHeight + 10
  const blocks: PlotBlock[] = []
  const xOf = (micro: number) => labelWidth + (micro / phraseMicro) * trackWidth
  const widthOf = (startMicro: number, endMicro: number) => Math.max(3, ((endMicro - startMicro) / phraseMicro) * trackWidth)

  parts.forEach((part, row) => {
    const y = top + row * rowHeight
    blocks.push({ x: 0, y, width: labelWidth - 6, height: rowHeight - 10, label: part.group, tone: 'neutral' })
    blocks.push({ x: labelWidth, y, width: trackWidth, height: rowHeight - 10, tone: 'neutral' })
    for (const breath of part.breaths) {
      const startMicro = roundMicro(breath.startSeconds)
      const endMicro = roundMicro(breath.endSeconds)
      blocks.push({
        x: xOf(startMicro), y: y + 5, width: widthOf(startMicro, endMicro), height: rowHeight - 20,
        label: `${breath.name} 第${breath.beat}拍换气 ${breath.duration}秒`, tone: 'breath',
      })
    }
    for (const gap of part.gaps) {
      const startMicro = roundMicro(gap.startSeconds)
      const endMicro = roundMicro(gap.endSeconds)
      blocks.push({
        x: xOf(startMicro), y: y + 1, width: widthOf(startMicro, endMicro), height: rowHeight - 12,
        label: `缺口 ${gap.durationSeconds.toFixed(3)}秒 · 最低${gap.lowestVoices}人`, tone: 'gap',
      })
    }
  })
  return { width, height, blocks }
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const tempo = read(parameters.tempo)
  const length = read(parameters.length)
  const minimum = read(parameters.minimum)
  const settingsValid =
    tempo >= 30 && tempo <= 220 && length >= 1 && length <= 32 &&
    Number.isInteger(minimum) && minimum >= 1 && minimum <= 12

  const findings: Finding[] = []
  const groups = new Map<string, Item[]>()
  const invalidRecords: CoverageReport['invalidRecords'] = []

  for (const item of items) {
    const beat = read(item.values.beat)
    const duration = read(item.values.duration)
    const name = item.name.trim()
    const group = item.group.trim()
    if (!(beat >= 0 && beat <= 32 && duration >= 0 && duration <= 5 && name && group)) {
      findings.push({ id: item.id, title: item.name || '未命名记录', detail: '复核换气拍位、时长和声部填写。', value: '换气数据无效', tone: 'neutral' })
      invalidRecords.push({ id: item.id, name: item.name })
    } else {
      const team = groups.get(group) ?? []
      team.push(item)
      groups.set(group, team)
    }
  }

  const phraseMicro = settingsValid ? Math.round((length * 60 / tempo) * MICRO) : 0
  const parts: PartCoverage[] = []

  if (settingsValid) {
    for (const [group, team] of groups) {
      // 名单按声部内姓名去重；同一团员的多条登记代表长句中的多次换气。
      const roster: string[] = []
      const rosterSeen = new Set<string>()
      for (const item of team) {
        const name = item.name.trim()
        if (!rosterSeen.has(name)) {
          rosterSeen.add(name)
          roster.push(name)
        }
      }

      const events = new Map<number, number>([[0, 0], [phraseMicro, 0]])
      const rawBreaths: RawBreath[] = []
      const breaths: BreathSpan[] = []

      for (const item of team) {
        const beat = read(item.values.beat)
        const duration = read(item.values.duration)
        const startMicro = Math.round((beat * 60 / tempo) * MICRO)
        const naturalEndMicro = Math.round((beat * 60 / tempo + duration) * MICRO)
        const endMicro = Math.min(phraseMicro, naturalEndMicro)
        if (endMicro <= startMicro) continue
        events.set(startMicro, (events.get(startMicro) ?? 0) - 1)
        events.set(endMicro, (events.get(endMicro) ?? 0) + 1)
        rawBreaths.push({ item, startMicro, endMicro })
        breaths.push({
          recordId: item.id,
          name: item.name.trim(),
          beat,
          duration,
          startSeconds: startMicro / MICRO,
          endSeconds: endMicro / MICRO,
          startBeat: beat,
          endBeat: Number(secondsToBeat(endMicro / MICRO, tempo).toFixed(3)),
        })
      }

      const segments = sweep(events, roster.length)
      const lowest = segments.length ? Math.min(...segments.map(segment => segment.voices)) : roster.length

      // 合并同一声部内首尾相接（时间戳相等）的低人数段，得到连续缺口窗口。
      const rawGaps: RawGap[] = []
      for (const segment of segments) {
        if (segment.voices >= minimum) continue
        const previous = rawGaps.at(-1)
        if (previous && previous.endMicro === segment.startMicro) {
          previous.endMicro = segment.endMicro
          previous.lowest = Math.min(previous.lowest, segment.voices)
          previous.segments.push(segment)
        } else {
          rawGaps.push({ startMicro: segment.startMicro, endMicro: segment.endMicro, lowest: segment.voices, segments: [segment] })
        }
      }

      const gaps: GapWindow[] = rawGaps.map((raw, rawIndex) => {
        const breathing = rawBreaths
          .filter(breath => breath.startMicro < raw.endMicro && breath.endMicro > raw.startMicro)
          .sort((a, b) => a.startMicro - b.startMicro)
          .map(breath => ({
            recordId: breath.item.id,
            name: breath.item.name.trim(),
            beat: read(breath.item.values.beat),
            duration: read(breath.item.values.duration),
          }))
        const startSeconds = raw.startMicro / MICRO
        const endSeconds = raw.endMicro / MICRO
        return {
          id: `gap-${group}-${rawIndex}`,
          group,
          index: rawIndex + 1,
          startSeconds,
          endSeconds,
          durationSeconds: (raw.endMicro - raw.startMicro) / MICRO,
          startBeat: Number(secondsToBeat(startSeconds, tempo).toFixed(3)),
          endBeat: Number(secondsToBeat(endSeconds, tempo).toFixed(3)),
          lowestVoices: raw.lowest,
          required: minimum,
          deficit: minimum - raw.lowest,
          breathing,
          detail: `${seconds3(raw.startMicro)}–${seconds3(raw.endMicro)} 秒内最低 ${raw.lowest} 人，比要求少 ${minimum - raw.lowest} 人。`,
        }
      })

      parts.push({ group, roster, memberCount: roster.length, breaths, gaps, lowest })
    }
  }

  let gapCount = 0
  let gapDurationSeconds = 0
  for (const part of parts) {
    if (!part.gaps.length) {
      findings.push({
        id: `part-${part.group}`,
        title: part.group,
        detail: `全长句 ${part.memberCount} 名团员均满足设定人数。`,
        value: `最少 ${part.lowest} 人`,
        tone: 'good',
      })
    }
    for (const gap of part.gaps) {
      gapCount += 1
      gapDurationSeconds += gap.durationSeconds
      const who = gap.breathing.map(person => person.name).join('、')
      findings.push({
        id: gap.id,
        title: `${part.group} · 第 ${gap.index} 段`,
        detail: gap.detail + (who ? ` 缺口期间换气：${who}。` : ''),
        value: `覆盖减少 ${gap.durationSeconds.toFixed(3)} 秒`,
        tone: 'warn',
      })
    }
  }

  const report: CoverageReport = {
    settingsValid,
    tempo,
    length,
    minimum,
    phraseSeconds: phraseMicro / MICRO,
    parts,
    gapCount,
    gapDurationSeconds,
    invalidRecords,
  }

  const plot: Result['plot'] = {
    title: '各声部换气时间轴与覆盖缺口',
    unit: '秒',
    variant: 'bars',
    marks: parts.map(part => ({ label: part.group, value: part.lowest, limit: minimum })),
  }
  if (settingsValid && parts.length && phraseMicro > 0) {
    plot.layout = buildTimeline(parts, phraseMicro)
  }

  return {
    headline: !settingsValid
      ? '长句设定需补全'
      : gapCount
        ? '出现声部覆盖缺口'
        : invalidRecords.length
          ? '部分换气记录待核对'
          : parts.length
            ? '声部发声覆盖连续'
            : '暂无声部记录',
    summary: `校对 ${parts.length} 个声部、${parts.reduce((sum, part) => sum + part.memberCount, 0)} 名团员的 ${items.length} 条换气登记，合计 ${gapCount} 段低于设定发声人数。`,
    metrics: [
      {
        label: '最低发声人数',
        value: parts.length ? `${Math.min(...parts.map(part => part.lowest))} 人` : '待复核',
        detail: '所有声部在乐句内的最低值（按到场团员名单计）',
      },
      { label: '覆盖不足窗口', value: `${gapCount} 段`, detail: '同一声部相邻缺口合并后的连续时段' },
      { label: '累计缺口时长', value: `${gapDurationSeconds.toFixed(3)} 秒`, detail: '各声部缺口时长相加' },
    ],
    findings,
    plot,
    report,
  }
}

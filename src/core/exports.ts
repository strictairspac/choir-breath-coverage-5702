import type { Cue, Snapshot } from './types'
import { meta } from './workspace'

export const CUE_DOCUMENT_TYPE = 'yuyin-choir-rehearsal-cue'
export const CUE_SCHEMA_VERSION = 2

/**
 * 生成伴奏用交接凭证文档。
 * 文档以已封存的 cue 为唯一权威内容（名单、参数、缺口、每人换气拍位与时长），
 * 同时附带对应演算快照，便于对照；登记后续删改不会改变已下载/已签发的凭证。
 */
export function cueDocument(run: Snapshot, cue: Cue) {
  return {
    documentType: CUE_DOCUMENT_TYPE,
    schemaVersion: CUE_SCHEMA_VERSION,
    workspace: meta.title,
    brand: meta.brand,
    exportedAt: new Date().toISOString(),
    handoff: cue,
    cue,
    run: {
      id: run.id,
      at: run.at,
      scenario: run.scenario,
      parameters: run.parameters,
      inputs: run.inputs,
      signature: run.signature,
      revision: run.revision,
      items: run.items,
      result: run.result,
    },
  }
}

export function exportHandoff(run: Snapshot, cue: Cue) {
  const text = JSON.stringify(cueDocument(run, cue), null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-cue-' + cue.id.slice(0, 8) + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

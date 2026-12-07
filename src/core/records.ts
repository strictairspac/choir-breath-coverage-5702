import type { Item } from './types'

export function groupNames(items: Item[]): string[] {
  return [...new Set(items.map(item => item.group.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

export function matchingRecords(items: Item[], query: string, group: string) {
  const term = query.trim().toLocaleLowerCase()
  return items.filter(item => {
    const content = [item.id, item.name, item.group, item.note, ...Object.values(item.values)]
    return (!group || item.group === group) && content.some(value => String(value).toLocaleLowerCase().includes(term))
  })
}

/** 32 位 FNV-1a 指纹：用于判断演算冻结输入与当前登记是否一致 */
export function hashText(text: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return ('0000000' + (hash >>> 0).toString(16)).slice(-8)
}

/** 登记内容指纹（忽略对象键顺序，保留拍位/时长等业务字段） */
export function itemsSignature(items: Pick<Item, 'id' | 'name' | 'group' | 'values' | 'note'>[]): string {
  const canonical = items.map(item => [
    item.id,
    item.name.trim(),
    item.group.trim(),
    item.values.beat,
    item.values.duration,
    item.note ?? '',
  ])
  return hashText(JSON.stringify(canonical))
}

/** 按声部汇总到场团员名单（姓名去重，保持首次登记顺序） */
export function rosterByGroup(items: Pick<Item, 'name' | 'group'>[]): { group: string; members: string[] }[] {
  const order: string[] = []
  const map = new Map<string, string[]>()
  const seen = new Map<string, Set<string>>()
  for (const item of items) {
    const group = item.group.trim()
    const name = item.name.trim()
    if (!group || !name) continue
    if (!map.has(group)) {
      map.set(group, [])
      seen.set(group, new Set())
      order.push(group)
    }
    const names = map.get(group)!
    const unique = seen.get(group)!
    if (!unique.has(name)) {
      unique.add(name)
      names.push(name)
    }
  }
  return order.map(group => ({ group, members: map.get(group)! }))
}

export function memberCount(items: Pick<Item, 'name' | 'group'>[]): number {
  return new Set(items.map(item => item.group.trim() + '\u0000' + item.name.trim())).size
}

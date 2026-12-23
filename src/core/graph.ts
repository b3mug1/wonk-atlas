import type { Dataset } from './types'

export interface Graph {
  /** Skill ids, foundations first. */
  order: string[]
  prereqs(id: string): string[]
  unlocks(id: string): string[]
}

export function buildGraph(d: Dataset): Graph {
  const pick = (side: 'from' | 'to', other: 'from' | 'to') => {
    const map = new Map<string, string[]>()
    for (const e of d.edges) map.set(e[side], [...(map.get(e[side]) ?? []), e[other]])
    return (id: string) => map.get(id) ?? []
  }
  const prereqs = pick('to', 'from')
  const order: string[] = []
  const seen = new Set<string>()
  const visit = (id: string) => {
    if (seen.has(id)) return
    seen.add(id)
    prereqs(id).forEach(visit)
    order.push(id)
  }
  d.skills.forEach((s) => visit(s.id))
  return { order, prereqs, unlocks: pick('from', 'to') }
}

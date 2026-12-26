import type { Dataset } from './types'

export interface Graph {
  /** Skill ids, foundations first. */
  order: string[]
  prereqs(id: string): string[]
  unlocks(id: string): string[]
  grade(id: string): number
  subject(id: string): string
}

/** Questions and study steps follow prerequisites within the same subject. */
export const subjectPrereqs = (g: Graph, id: string) => g.prereqs(id).filter((p) => g.subject(p) === g.subject(id))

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
  const grades = new Map(d.skills.map((s) => [s.id, s.grade ?? 0]))
  const subjects = new Map(d.skills.map((s) => [s.id, s.subject ?? 'math']))
  return { order, prereqs, unlocks: pick('from', 'to'), grade: (id) => grades.get(id) ?? 0, subject: (id) => subjects.get(id) ?? 'math' }
}

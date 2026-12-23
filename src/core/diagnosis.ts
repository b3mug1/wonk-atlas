import type { Graph } from './graph'
import type { Status } from './types'

export const LIMIT = 5

export interface Session {
  goalId: string
  statuses: Record<string, Status>
  queue: string[]
  asked: string[]
}
export interface Route {
  steps: string[]
  unverified: string[]
  noGaps: boolean
}

export const statusOf = (s: Session, id: string): Status => s.statuses[id] ?? 'unknown'

/** Unknown skills to ask about, looking through the ones already known to need practice. */
function toAsk(g: Graph, ids: string[], statuses: Record<string, Status>, seen = new Set<string>()): string[] {
  return ids.flatMap((id) => {
    if (seen.has(id)) return []
    seen.add(id)
    const status = statuses[id] ?? 'unknown'
    if (status === 'mastered') return []
    return status === 'practice' ? toAsk(g, g.prereqs(id), statuses, seen) : [id]
  })
}

export function startSession(g: Graph, goalId: string, statuses: Record<string, Status>): Session {
  return { goalId, statuses, queue: toAsk(g, g.prereqs(goalId), statuses), asked: [] }
}

export function currentSkill(s: Session): string | null {
  return s.asked.length >= LIMIT ? null : (s.queue[0] ?? null)
}

export function answer(g: Graph, s: Session, skillId: string, correct: boolean): Session {
  if (skillId !== currentSkill(s)) return s
  const statuses: Record<string, Status> = { ...s.statuses, [skillId]: correct ? 'mastered' : 'practice' }
  const rest = s.queue.slice(1)
  const deeper = correct ? [] : toAsk(g, g.prereqs(skillId), statuses)
  return { ...s, statuses, asked: [...s.asked, skillId], queue: [...new Set([...deeper, ...rest])] }
}

export function route(g: Graph, s: Session): Route {
  const gaps = new Set<string>()
  const visit = (id: string) => {
    for (const p of g.prereqs(id)) {
      if (gaps.has(p) || statusOf(s, p) !== 'practice') continue
      gaps.add(p)
      visit(p)
    }
  }
  visit(s.goalId)
  const steps = [...g.order.filter((id) => gaps.has(id)), s.goalId]
  return { steps, unverified: s.queue, noGaps: steps.length === 1 && s.queue.length === 0 }
}

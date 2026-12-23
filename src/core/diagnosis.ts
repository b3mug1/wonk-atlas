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
/** Known to need work, whatever the reason. */
const needsWork = (status: Status) => status !== 'mastered' && status !== 'unknown'

/** Unknown skills to ask about, looking through the ones already known to need practice. */
function toAsk(g: Graph, ids: string[], statuses: Record<string, Status>, seen = new Set<string>()): string[] {
  return ids.flatMap((id) => {
    if (seen.has(id)) return []
    seen.add(id)
    const status = statuses[id] ?? 'unknown'
    if (status === 'mastered') return []
    return needsWork(status) ? toAsk(g, g.prereqs(id), statuses, seen) : [id]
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
  const statuses: Record<string, Status> = { ...s.statuses, [skillId]: correct ? 'mastered' : 'gap' }
  const rest = s.queue.slice(1)
  const deeper = correct ? [] : toAsk(g, g.prereqs(skillId), statuses)
  return { ...s, statuses, asked: [...s.asked, skillId], queue: [...new Set([...deeper, ...rest])] }
}

export function route(g: Graph, s: Session): Route {
  const steps: string[] = []
  const seen = new Set<string>()
  // Foundations first, and one thread is finished before the next one starts.
  const visit = (id: string) => {
    seen.add(id)
    for (const p of g.prereqs(id)) if (!seen.has(p) && needsWork(statusOf(s, p))) visit(p)
    steps.push(id)
  }
  if (statusOf(s, s.goalId) !== 'mastered') visit(s.goalId)
  return { steps, unverified: s.queue, noGaps: steps.length === 1 && s.queue.length === 0 }
}

/** The result of a repeat question. Only the first step of the route can be passed. */
export function completeStep(g: Graph, s: Session, skillId: string, correct: boolean): Session {
  if (!correct || route(g, s).steps[0] !== skillId) return s
  return { ...s, statuses: { ...s.statuses, [skillId]: 'mastered' } }
}

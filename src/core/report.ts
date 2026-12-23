import type { Session } from './diagnosis'
import type { Graph } from './graph'
import type { Status } from './types'

/** What a teacher should tell apart: proved by works, answered here once, not checked. */
export function reportOf(g: Graph, s: Session, works: Record<string, Status>) {
  const chain = new Set([s.goalId])
  for (const id of chain) g.prereqs(id).forEach((p) => chain.add(p))
  const ids = [...chain]
  return {
    works: ids.filter((id) => works[id] && works[id] !== 'unknown').map((id) => ({ id, status: works[id] })),
    answers: ids
      .filter((id) => s.statuses[id] && s.statuses[id] !== works[id])
      .map((id) => ({ id, right: s.statuses[id] === 'answered' })),
    unchecked: s.queue,
  }
}

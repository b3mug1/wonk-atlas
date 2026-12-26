import type { Session } from './diagnosis'
import type { Graph } from './graph'
import type { Status } from './types'

/** Keep works, answers (including repeat attempts), and unchecked topics separate. */
export function reportOf(g: Graph, s: Session, works: Record<string, Status>) {
  const chain = new Set([s.goalId])
  for (const id of chain) g.prereqs(id).forEach((p) => chain.add(p))
  const ids = [...chain]
  const checks = (s.checkAttempts ?? []).filter((attempt) => chain.has(attempt.skillId))
  const repeats = (s.repeatAttempts ?? []).filter((attempt) => chain.has(attempt.skillId))
  const recorded = new Set([...checks, ...repeats].map((attempt) => attempt.skillId))
  return {
    works: ids.filter((id) => works[id] && works[id] !== 'unknown').map((id) => ({ id, status: works[id] })),
    answers: [
      ...ids
        .filter((id) => !recorded.has(id) && s.statuses[id] && s.statuses[id] !== works[id])
        .map((id) => ({ id, right: s.statuses[id] === 'answered' })),
      ...[...checks, ...repeats].map(({ skillId, correct }) => ({ id: skillId, right: correct })),
    ],
    unchecked: s.queue,
  }
}

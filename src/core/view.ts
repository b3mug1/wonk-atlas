import { route, statusOf, type Session } from './diagnosis'
import type { Graph } from './graph'

export const MAX_NODES = 15
export const NODE = { width: 216, height: 64 }

export type Display = 'goal' | 'mastered' | 'practice' | 'check' | 'notYet'

export function visibleIds(g: Graph, s: Session, expanded: string[]): string[] {
  const { steps } = route(g, s)
  const ids = [
    s.goalId,
    ...steps,
    ...g.prereqs(s.goalId),
    ...steps.flatMap(g.prereqs),
    ...expanded.flatMap(g.prereqs),
  ]
  return [...new Set(ids)].slice(0, MAX_NODES)
}

/** Everything the goal relies on that is not hidden behind an already mastered skill. */
function openChain(g: Graph, s: Session): Set<string> {
  const chain = new Set<string>()
  const visit = (id: string) => {
    if (chain.has(id)) return
    chain.add(id)
    if (id === s.goalId || statusOf(s, id) !== 'mastered') g.prereqs(id).forEach(visit)
  }
  visit(s.goalId)
  return chain
}

export function displayStatus(g: Graph, s: Session, id: string): Display {
  if (id === s.goalId) return 'goal'
  const status = statusOf(s, id)
  if (status !== 'unknown') return status
  return openChain(g, s).has(id) ? 'check' : 'notYet'
}

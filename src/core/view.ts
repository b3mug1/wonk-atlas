import { route, statusOf, type Session } from './diagnosis'
import type { Graph } from './graph'

export const MAX_NODES = 15
export const NODE = { width: 240, height: 72 }

export type Display = 'goal' | 'mastered' | 'practice' | 'check' | 'notYet'

export function visibleIds(g: Graph, s: Session, expanded: string[]): string[] {
  const { steps } = route(g, s)
  const ids = new Set([s.goalId, ...steps, ...g.prereqs(s.goalId), ...steps.flatMap(g.prereqs)])
  // A Set visits items added while iterating, so nested expansions open only under a visible parent.
  for (const id of ids) if (expanded.includes(id)) g.prereqs(id).forEach((p) => ids.add(p))
  return [...ids].slice(0, MAX_NODES)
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

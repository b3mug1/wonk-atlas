import { currentSkill, isDone, route, statusOf, type Session } from './diagnosis'
import type { Graph } from './graph'
import type { Status } from './types'

export const MAX_NODES = 15
export const NODE = { width: 240, height: 84 }

export type Display = 'goal' | Exclude<Status, 'unknown'> | 'check' | 'notYet'

/** Everything that is open, most important first. */
function openIds(g: Graph, s: Session, expanded: string[]): string[] {
  const { steps, via } = route(g, s)
  const asking = currentSkill(s)
  const ids = new Set([s.goalId, ...(asking ? [asking] : []), ...steps, ...via, ...g.prereqs(s.goalId), ...g.prereqs(steps[0] ?? s.goalId)])
  // A Set visits items added while iterating, so nested expansions open only under a visible parent.
  for (const id of ids) if (expanded.includes(id)) g.prereqs(id).forEach((p) => ids.add(p))
  return [...ids]
}

export const visibleIds = (g: Graph, s: Session, expanded: string[]) => openIds(g, s, expanded).slice(0, MAX_NODES)
export const hiddenCount = (g: Graph, s: Session, expanded: string[]) =>
  Math.max(0, openIds(g, s, expanded).length - MAX_NODES)

/** Everything the goal relies on that is not hidden behind an already mastered skill. */
function openChain(g: Graph, s: Session): Set<string> {
  const chain = new Set<string>()
  const visit = (id: string) => {
    if (chain.has(id)) return
    chain.add(id)
    if (id === s.goalId || !isDone(statusOf(s, id))) g.prereqs(id).forEach(visit)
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

import { currentSkill, isDone, route, statusOf, type Session } from './diagnosis'
import type { Graph } from './graph'
import { floorsOf, plan, visibleEdges } from './layout'
import type { Edge } from './types'
import { visibleIds } from './view'

/** Everything the map draws for a session. */
export function mapOf(g: Graph, edges: Edge[], s: Session, expanded: string[]) {
  const ids = visibleIds(g, s, expanded)
  const asking = currentSkill(s)
  const { steps, via } = asking ? { steps: [] as string[], via: [] as string[] } : route(g, s)
  const onWay = [...steps, ...via]
  /** How many direct foundations of a topic are not on the map yet. */
  const folded = Object.fromEntries(ids.map((id) => [id, g.prereqs(id).filter((p) => !ids.includes(p)).length]))
  const { place, lanes } = plan(ids, edges, onWay, g.grade)
  return { ids, asking, steps, onWay, folded, links: visibleEdges(ids, edges, onWay), place, lanes, floors: floorsOf(place, g.grade) }
}

/** The shortest way from a topic up to the goal; empty when there is none. */
export function wayUp(from: string, goal: string, links: Edge[]): string[] {
  const cameFrom = new Map<string, string | null>([[from, null]])
  for (const id of cameFrom.keys()) {
    if (id === goal) {
      const way: string[] = []
      for (let at: string | null = goal; at; at = cameFrom.get(at) ?? null) way.unshift(at)
      return way
    }
    for (const l of links) if (l.from === id && !cameFrom.has(l.to)) cameFrom.set(l.to, id)
  }
  return []
}

/** The way to highlight: along the route when there is one, otherwise any drawn way. */
export function wayOnMap({ links, onWay }: Pick<ReturnType<typeof mapOf>, 'links' | 'onWay'>, from: string, goal: string): string[] {
  const route = links.filter((l) => onWay.includes(l.to) && (l.from === from || onWay.includes(l.from)))
  const way = wayUp(from, goal, route)
  return way.length ? way : wayUp(from, goal, links)
}

/** Steps still ahead that rely directly on the topic just passed. */
export const closerTopics = (g: Graph, s: Session, passed: string) =>
  route(g, s).steps.filter((id) => g.prereqs(id).includes(passed) && !isDone(statusOf(s, id)))

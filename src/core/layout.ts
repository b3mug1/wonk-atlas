import { Graph, layout as dagreLayout } from '@dagrejs/dagre'
import type { Edge } from './types'
import { NODE } from './view'

const MAX_HEIGHT = 1090

/** Links between shown topics, without those a longer path already implies: fewer crossing lines.
 *  A link of the route goes only if the route itself repeats it. */
export function visibleEdges(ids: string[], edges: Edge[], onRoute: string[] = []): Edge[] {
  const shown = edges.filter((e) => ids.includes(e.from) && ids.includes(e.to))
  const route = shown.filter((e) => onRoute.includes(e.from) && onRoute.includes(e.to))
  const reaches = (links: Edge[], from: string, to: string): boolean =>
    from === to || links.some((e) => e.from === from && reaches(links, e.to, to))
  return shown.filter((e) => {
    const links = route.includes(e) ? route : shown
    return !links.some((x) => x.from === e.from && x.to !== e.to && reaches(links, x.to, e.to))
  })
}

/** Top-left corners; foundations at the bottom, the goal on top. */
export function layout(ids: string[], edges: Edge[], onRoute: string[] = []): Record<string, { x: number; y: number }> {
  const g = new Graph()
  g.setGraph({ rankdir: 'BT', nodesep: 20, ranksep: 16 })
  g.setDefaultEdgeLabel(() => ({}))
  ids.forEach((id) => g.setNode(id, { ...NODE }))
  visibleEdges(ids, edges, onRoute).forEach((e) => g.setEdge(e.from, e.to))
  dagreLayout(g)
  const levels = [...new Set(ids.map((id) => (g.node(id) as { y: number }).y))].sort((a, b) => a - b)
  // As much air as fits a laptop screen without shrinking the text below a readable size.
  const gap = Math.max(16, Math.min(56, (MAX_HEIGHT - levels.length * NODE.height) / (levels.length - 1 || 1)))
  return Object.fromEntries(
    ids.map((id) => {
      const n = g.node(id) as { x: number; y: number }
      return [id, { x: n.x - NODE.width / 2, y: levels.indexOf(n.y) * (NODE.height + gap) }]
    }),
  )
}

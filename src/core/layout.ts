import { Graph, layout as dagreLayout } from '@dagrejs/dagre'
import type { Edge } from './types'
import { NODE } from './view'

/** Links between shown topics, without those a longer path already implies: fewer crossing lines. */
export function visibleEdges(ids: string[], edges: Edge[]): Edge[] {
  const shown = edges.filter((e) => ids.includes(e.from) && ids.includes(e.to))
  const reaches = (from: string, to: string): boolean =>
    from === to || shown.some((e) => e.from === from && reaches(e.to, to))
  return shown.filter((e) => !shown.some((x) => x.from === e.from && x.to !== e.to && reaches(x.to, e.to)))
}

/** Top-left corners; foundations at the bottom, the goal on top. */
export function layout(ids: string[], edges: Edge[]): Record<string, { x: number; y: number }> {
  const g = new Graph()
  g.setGraph({ rankdir: 'BT', nodesep: 20, ranksep: 28 })
  g.setDefaultEdgeLabel(() => ({}))
  ids.forEach((id) => g.setNode(id, { ...NODE }))
  visibleEdges(ids, edges).forEach((e) => g.setEdge(e.from, e.to))
  dagreLayout(g)
  return Object.fromEntries(
    ids.map((id) => {
      const n = g.node(id) as { x: number; y: number }
      return [id, { x: n.x - NODE.width / 2, y: n.y - NODE.height / 2 }]
    }),
  )
}

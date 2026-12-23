import { Graph, layout as dagreLayout } from '@dagrejs/dagre'
import type { Edge } from './types'
import { NODE } from './view'

/** Top-left corners; foundations at the bottom, the goal on top. */
export function layout(ids: string[], edges: Edge[]): Record<string, { x: number; y: number }> {
  const g = new Graph()
  g.setGraph({ rankdir: 'BT', nodesep: 32, ranksep: 56 })
  g.setDefaultEdgeLabel(() => ({}))
  ids.forEach((id) => g.setNode(id, { ...NODE }))
  edges.filter((e) => ids.includes(e.from) && ids.includes(e.to)).forEach((e) => g.setEdge(e.from, e.to))
  dagreLayout(g)
  return Object.fromEntries(
    ids.map((id) => {
      const n = g.node(id) as { x: number; y: number }
      return [id, { x: n.x - NODE.width / 2, y: n.y - NODE.height / 2 }]
    }),
  )
}

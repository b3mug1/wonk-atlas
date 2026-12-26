import { Graph, layout as dagreLayout } from '@dagrejs/dagre'
import type { Edge } from './types'
import { NODE } from './view'

const MAX_HEIGHT = 900
const MAX_WIDTH = 1240
/** Air between a passing link and a card. */
const CLEAR = 16
/** How far each row steps aside, bottom to top and back: the road winds. */
const SWAY = [0, 1, 0, -1]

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

type Grade = (id: string) => number

/** Rows from the top. Every grade is a floor of its own: a link never leads from a higher grade to a lower one. */
function rowsOf(ids: string[], links: Edge[], grade: Grade): Record<string, number> {
  const above = (id: string): number =>
    Math.max(0, ...links.filter((e) => e.from === id && grade(e.to) === grade(id)).map((e) => above(e.to) + 1))
  const rows: Record<string, number> = {}
  let start = 0
  for (const floor of [...new Set(ids.map(grade))].sort((a, b) => b - a)) {
    const here = ids.filter((id) => grade(id) === floor)
    here.forEach((id) => { rows[id] = start + above(id) })
    start = Math.max(...here.map((id) => rows[id])) + 1
  }
  return rows
}

interface Point { x: number; y: number }

/** Top-left corners; foundations at the bottom, the goal on top. */
export const layout = (ids: string[], edges: Edge[], onRoute: string[] = [], grade: Grade = () => 0) =>
  plan(ids, edges, onRoute, grade).place

/** `lanes`: where a link passes the rows between its ends, so that it does not run behind other cards. */
export function plan(ids: string[], edges: Edge[], onRoute: string[], grade: Grade): { place: Record<string, Point>; lanes: Record<string, Point[]> } {
  const links = visibleEdges(ids, edges, onRoute)
  const rows = rowsOf(ids, links, grade)
  const g = new Graph()
  g.setGraph({ rankdir: 'BT', nodesep: 20, ranksep: 16 })
  g.setDefaultEdgeLabel(() => ({}))
  ids.forEach((id) => g.setNode(id, { ...NODE }))
  links.forEach((e) => g.setEdge(e.from, e.to, { minlen: rows[e.from] - rows[e.to] }))
  dagreLayout(g)
  const count = Math.max(...Object.values(rows)) + 1
  // As much air as fits a laptop screen without shrinking the text below a readable size.
  const gap = Math.max(10, Math.min(56, (MAX_HEIGHT - count * NODE.height) / (count - 1 || 1)))
  const x = (id: string) => (g.node(id) as { x: number }).x - NODE.width / 2
  const xs = ids.map(x)
  const spare = MAX_WIDTH - (Math.max(...xs) - Math.min(...xs) + NODE.width)
  const sway = Math.max(0, Math.min(120, gap * 4, spare / 2))
  const at = (x: number, row: number): Point => ({ x: x + SWAY[row % 4] * sway, y: row * (NODE.height + gap) })
  const rowY = Object.fromEntries(ids.map((id) => [rows[id], (g.node(id) as Point).y]))
  const place = Object.fromEntries(ids.map((id) => [id, at(x(id), rows[id])]))
  const lane = (e: Edge) => {
    let straight = place[e.from].x + NODE.width / 2
    const points = (g.edge(e.from, e.to) as { points: Point[] }).points
    return Array.from({ length: rows[e.from] - rows[e.to] - 1 }, (_, i) => {
      const row = rows[e.from] - 1 - i
      const next = points.findIndex((p) => p.y <= rowY[row])
      // Dagre's ranks and the displayed grade rows can fall outside the routed segment.
      const b = next < 0 ? points.at(-1)! : points[next]
      const a = next > 0 ? points[next - 1] : b
      const gap = at(a.y === b.y ? b.x : b.x + (a.x - b.x) * (rowY[row] - b.y) / (a.y - b.y), row)
      // Straight on while the gap between the cards allows it.
      const cards = ids.filter((id) => rows[id] === row).map((id) => place[id].x)
      const left = Math.max(-Infinity, ...cards.filter((c) => c < gap.x).map((c) => c + NODE.width + CLEAR))
      const right = Math.min(Infinity, ...cards.filter((c) => c > gap.x).map((c) => c - CLEAR))
      straight = Math.max(left, Math.min(right, straight))
      return { x: straight, y: gap.y }
    })
  }
  return {
    place,
    lanes: Object.fromEntries(links.map((e) => [`${e.from}-${e.to}`, lane(e)])),
  }
}

export interface Floor { grade: number; top: number; bottom: number }

/** Floors of the map from the top; neighbours meet halfway between their rows. */
export function floorsOf(place: Record<string, { y: number }>, grade: Grade): Floor[] {
  const floors = [...new Set(Object.keys(place).map(grade))].sort((a, b) => b - a).map((floor) => {
    const ys = Object.keys(place).filter((id) => grade(id) === floor).map((id) => place[id].y)
    return { grade: floor, top: Math.min(...ys), bottom: Math.max(...ys) + NODE.height }
  })
  floors.slice(1).forEach((f, i) => { floors[i].bottom = f.top = (floors[i].bottom + f.top) / 2 })
  return floors
}

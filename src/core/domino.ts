import { isDone, route, statusOf, type Session } from './diagnosis'
import { subjectPrereqs, type Graph } from './graph'
import type { L10n } from './types'

export interface Topic { id: string; grade: number; subject: string; title: L10n }
/** The whole WONK graph. Links hold the places of the topics: the second relies on the first. */
export interface Whole { topics: Topic[]; links: [from: number, to: number, approved: boolean][] }

export interface Wave {
  /** Topics in the order the wave reaches them, the first tile included. */
  order: number[]
  /** How many links away from the first tile a topic is. */
  step: Map<number, number>
  /** The tile that knocks this one over. */
  parent: Map<number, number>
  /** Links between the topics of the wave, and how many of them experts have confirmed. */
  links: number
  approved: number
}

export function waveFrom({ links }: Whole, root: number): Wave {
  const next = new Map<number, number[]>()
  for (const [from, to] of links) {
    const list = next.get(from)
    if (list) list.push(to)
    else next.set(from, [to])
  }
  const order = [root]
  const step = new Map([[root, 0]])
  const parent = new Map<number, number>()
  for (const from of order) for (const to of next.get(from) ?? []) {
    if (step.has(to)) continue
    step.set(to, step.get(from)! + 1)
    parent.set(to, from)
    order.push(to)
  }
  const inside = links.filter(([from, to]) => step.has(from) && step.has(to))
  return { order, step, parent, links: inside.length, approved: inside.filter(([, , approved]) => approved).length }
}

/** The shortest way from the first tile to a topic. */
export function chainTo(wave: Wave, topic: number): number[] {
  const chain = [topic]
  while (wave.parent.has(chain[0])) chain.unshift(wave.parent.get(chain[0])!)
  return chain
}

/**
 * The topic that starts the wave. With gaps it is the first step of the route.
 * Without them it is the topic that carries the most among those that are fine: `holds`.
 */
export function firstTile(g: Graph, s: Session, weight: (id: string) => number): { id: string; holds: boolean } {
  const [first] = route(g, s).steps
  if (first && (first !== s.goalId || statusOf(s, first) === 'gap')) return { id: first, holds: false }
  const chain = new Set([s.goalId])
  for (const id of chain) subjectPrereqs(g, id).forEach((p) => chain.add(p))
  const strong = [...chain].filter((id) => isDone(statusOf(s, id)))
  if (!strong.length) return { id: s.goalId, holds: false }
  return { id: strong.reduce((best, id) => (weight(id) > weight(best) ? id : best)), holds: true }
}

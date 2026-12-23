import { expect, test } from 'vitest'
import { algebra as dataset } from '../test/algebra'
import { answer, currentSkill, route, startSession } from './diagnosis'
import { buildGraph } from './graph'
import { layout, visibleEdges } from './layout'
import { MAX_NODES, NODE, displayStatus, hiddenCount, visibleIds } from './view'

const g = buildGraph(dataset)
const s1 = startSession(g, 'quad', dataset.students[0].statuses)

test('starts with the goal and what it directly needs', () => {
  expect(visibleIds(g, s1, []).sort()).toEqual(['discr', 'factor', 'lineq', 'quad'])
})
test('a mistake reveals the next level', () => {
  expect(visibleIds(g, answer(g, s1, 'factor', false), [])).toContain('shortmult')
})
test('expanding shows prerequisites', () => {
  expect(visibleIds(g, s1, ['discr'])).toEqual(expect.arrayContaining(['sqrt', 'subst']))
})
test('collapsing a topic hides everything opened under it', () => {
  expect(visibleIds(g, s1, ['powers', 'sqrt', 'discr'])).toContain('order')
  expect(visibleIds(g, s1, ['powers', 'sqrt']).sort()).toEqual(['discr', 'factor', 'lineq', 'quad'])
})
test('never more than 15 nodes and route steps always stay', () => {
  let s = startSession(g, 'quadineq', {})
  while (currentSkill(s)) s = answer(g, s, currentSkill(s)!, false)
  const ids = visibleIds(g, s, g.order)
  expect(ids).toHaveLength(MAX_NODES)
  expect(ids).toEqual(expect.arrayContaining(route(g, s).steps))
})
test('the topic being asked is always on the map', () => {
  const practice = Object.fromEntries(g.order.filter((id) => id !== 'neg').map((id) => [id, 'gap' as const]))
  const s = startSession(g, 'quadineq', practice)
  expect(currentSkill(s)).toBe('neg')
  expect(visibleIds(g, s, [])).toContain('neg')
})
test('says how many opened topics did not fit', () => {
  expect(hiddenCount(g, s1, ['discr'])).toBe(0)
  const s = startSession(g, 'quadineq', {})
  expect(hiddenCount(g, s, g.order)).toBe(21 - MAX_NODES) // the goal and its 20 foundations
})
test('display status', () => {
  expect(displayStatus(g, s1, 'quad')).toBe('goal')
  expect(displayStatus(g, s1, 'factor')).toBe('check')
  expect(displayStatus(g, s1, 'discr')).toBe('mastered')
  expect(displayStatus(g, answer(g, s1, 'factor', false), 'factor')).toBe('gap')
  const s = startSession(g, 'quad', { discr: 'mastered' })
  expect(displayStatus(g, s, 'sqrt')).toBe('notYet')
})
test('foundations are below what they support, nodes do not overlap', () => {
  const ids = visibleIds(g, answer(g, s1, 'factor', false), [])
  const p = layout(ids, dataset.edges)
  expect(p.shortmult.y).toBeGreaterThan(p.factor.y)
  expect(p.factor.y).toBeGreaterThan(p.quad.y)
  expect(new Set(ids.map((id) => `${p[id].x}:${p[id].y}`)).size).toBe(ids.length)
})
test('in progress and needs review have their own display', () => {
  const s = startSession(g, 'quad', { factor: 'in_progress', discr: 'needs_review' })
  expect(displayStatus(g, s, 'factor')).toBe('in_progress')
  expect(displayStatus(g, s, 'discr')).toBe('needs_review')
})
test('a link already implied by a longer path is not drawn', () => {
  const e = (from: string, to: string) => ({ from, to, why: null })
  const drawn = visibleEdges(['a', 'b', 'c'], [e('a', 'b'), e('b', 'c'), e('a', 'c'), e('x', 'c')])
  expect(drawn.map((x) => x.from + x.to)).toEqual(['ab', 'bc'])
})
test('a route link stays when only a topic outside the route repeats it', () => {
  const e = (from: string, to: string) => ({ from, to, why: null })
  const links = [e('a', 'x'), e('x', 'c'), e('a', 'c')]
  expect(visibleEdges(['a', 'x', 'c'], links, ['a', 'c']).map((l) => l.from + l.to)).toContain('ac')
  expect(visibleEdges(['a', 'x', 'c'], links, ['a', 'x', 'c']).map((l) => l.from + l.to)).not.toContain('ac')
})
test('a short way gets more air between levels than a long one', () => {
  const ids = Array.from({ length: 11 }, (_, i) => `n${i}`)
  const links = ids.slice(1).map((to, i) => ({ from: ids[i], to, why: null }))
  const gap = (n: number) => {
    const p = layout(ids.slice(0, n), links)
    return p.n0.y - p.n1.y - NODE.height
  }
  expect(gap(4)).toBe(56)
  expect(gap(11)).toBeGreaterThanOrEqual(16)
  expect(gap(11)).toBeLessThan(20)
})

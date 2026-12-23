import { expect, test } from 'vitest'
import { dataset } from '../data/dataset'
import { answer, currentSkill, route, startSession } from './diagnosis'
import { buildGraph } from './graph'
import { layout } from './layout'
import { MAX_NODES, displayStatus, visibleIds } from './view'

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
test('display status', () => {
  expect(displayStatus(g, s1, 'quad')).toBe('goal')
  expect(displayStatus(g, s1, 'factor')).toBe('check')
  expect(displayStatus(g, s1, 'discr')).toBe('mastered')
  expect(displayStatus(g, answer(g, s1, 'factor', false), 'factor')).toBe('practice')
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

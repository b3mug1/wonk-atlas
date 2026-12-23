import { expect, test } from 'vitest'
import { dataset } from '../data/dataset'
import { answer, currentSkill, route, startSession } from './diagnosis'
import { buildGraph } from './graph'
import { layout } from './layout'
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
  const practice = Object.fromEntries(g.order.filter((id) => id !== 'neg').map((id) => [id, 'practice' as const]))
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
  expect(displayStatus(g, answer(g, s1, 'factor', false), 'factor')).toBe('practice')
  const s = startSession(g, 'quad', { discr: 'mastered' })
  expect(displayStatus(g, s, 'sqrt')).toBe('notYet')
})
test('the longest demo routes stay readable on a 1366x768 laptop', () => {
  const zooms = dataset.students.flatMap((st) => dataset.goals.map((goal) => {
    let s = startSession(g, goal, st.statuses)
    while (currentSkill(s)) s = answer(g, s, currentSkill(s)!, false)
    const p = Object.values(layout(visibleIds(g, s, []), dataset.edges))
    const size = (axis: 'x' | 'y', card: number) =>
      Math.max(...p.map((c) => c[axis])) - Math.min(...p.map((c) => c[axis])) + card
    // Map area: 1366 - 360 panel, 768 - 61 header, 48 px padding on each side.
    return Math.min(1, 910 / size('x', NODE.width), 611 / size('y', NODE.height))
  }))
  expect(Math.min(...zooms)).toBeGreaterThanOrEqual(0.75)
})
test('foundations are below what they support, nodes do not overlap', () => {
  const ids = visibleIds(g, answer(g, s1, 'factor', false), [])
  const p = layout(ids, dataset.edges)
  expect(p.shortmult.y).toBeGreaterThan(p.factor.y)
  expect(p.factor.y).toBeGreaterThan(p.quad.y)
  expect(new Set(ids.map((id) => `${p[id].x}:${p[id].y}`)).size).toBe(ids.length)
})

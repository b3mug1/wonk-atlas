import { expect, test } from 'vitest'
import { dataset } from '../data/dataset'
import { answer, currentSkill, route, startSession, type Session } from './diagnosis'
import { buildGraph } from './graph'

const g = buildGraph(dataset)
const start = (id: string) => startSession(g, 'quad', dataset.students.find((s) => s.id === id)!.statuses)
const wrong = (s: Session) => answer(g, s, currentSkill(s)!, false)
const right = (s: Session) => answer(g, s, currentSkill(s)!, true)
const allWrong = (s: Session) => {
  while (currentSkill(s)) s = wrong(s)
  return s
}

test('s1 goes deeper only after a mistake', () => {
  let s = start('s1')
  expect(currentSkill(s)).toBe('factor')
  s = wrong(s)
  expect(currentSkill(s)).toBe('shortmult')
  s = wrong(s)
  expect(currentSkill(s)).toBeNull()
  expect(route(g, s)).toEqual({ steps: ['shortmult', 'factor', 'quad'], unverified: [], noGaps: false })
})
test('s2 gets a different route', () => {
  expect(route(g, wrong(wrong(start('s2')))).steps).toEqual(['sqrt', 'discr', 'quad'])
})
test('all correct means no gaps', () => {
  expect(route(g, right(start('s1')))).toEqual({ steps: ['quad'], unverified: [], noGaps: true })
})
test('stale double click is ignored', () => {
  const s = wrong(start('s1'))
  expect(answer(g, s, 'factor', false)).toEqual(s)
})
test('limit leaves the rest unverified, not as gaps', () => {
  const s = allWrong(startSession(g, 'quad', {}))
  expect(s.asked).toHaveLength(5)
  const r = route(g, s)
  expect(r.unverified.length).toBeGreaterThan(0)
  expect(r.steps.filter((id) => r.unverified.includes(id))).toEqual([])
  expect(r.noGaps).toBe(false)
})
test('shared prerequisite is asked once', () => {
  // brackets is needed for both common and polymult
  const known = { discr: 'mastered', lineq: 'mastered', monomials: 'mastered', like: 'mastered' } as const
  const s = allWrong(startSession(g, 'quad', known))
  expect(s.asked).toEqual(['factor', 'common', 'brackets', 'shortmult', 'polymult'])
})
test('practice from profile is a step without a question, its prerequisites are checked', () => {
  const s = startSession(g, 'quad', { factor: 'practice', discr: 'mastered', lineq: 'mastered', common: 'mastered' })
  expect(currentSkill(s)).toBe('shortmult')
  expect(route(g, s).steps).toContain('factor')
})
test('profile object is not mutated', () => {
  const before = structuredClone(dataset.students)
  wrong(start('s1'))
  expect(dataset.students).toEqual(before)
})

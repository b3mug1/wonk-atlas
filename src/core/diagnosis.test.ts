import { expect, test } from 'vitest'
import { algebra as dataset } from '../test/algebra'
import { answer, completeStep, currentSkill, route, startSession, type Session } from './diagnosis'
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
  expect(route(g, s)).toEqual({ steps: ['shortmult', 'factor', 'quad'], via: [], unverified: [], noGaps: false })
})
test('s2 gets a different route', () => {
  expect(route(g, wrong(wrong(start('s2')))).steps).toEqual(['sqrt', 'discr', 'quad'])
})
test('all correct means no gaps', () => {
  expect(route(g, right(start('s1')))).toEqual({ steps: ['quad'], via: [], unverified: [], noGaps: true })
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
  const s = startSession(g, 'quad', { factor: 'gap', discr: 'mastered', lineq: 'mastered', common: 'mastered' })
  expect(currentSkill(s)).toBe('shortmult')
  expect(route(g, s).steps).toContain('factor')
})
test('profile object is not mutated', () => {
  const before = structuredClone(dataset.students)
  wrong(start('s1'))
  expect(dataset.students).toEqual(before)
})

test('topics in progress or due for review are steps too', () => {
  const s = startSession(g, 'quad', { factor: 'in_progress', discr: 'needs_review', lineq: 'mastered', common: 'mastered', shortmult: 'mastered', sqrt: 'mastered', subst: 'mastered' })
  expect(currentSkill(s)).toBeNull()
  expect(route(g, s).steps).toEqual(['factor', 'discr', 'quad'])
})
test('one thread is finished before the next starts', () => {
  const s = startSession(g, 'quad', { shortmult: 'gap', factor: 'gap', sqrt: 'gap', discr: 'gap', lineq: 'mastered', common: 'mastered', polymult: 'mastered', powers: 'mastered', subst: 'mastered' })
  expect(route(g, s).steps).toEqual(['shortmult', 'factor', 'sqrt', 'discr', 'quad'])
})
test('a passed step leaves the route, a failed one stays', () => {
  const s = wrong(wrong(start('s1')))
  expect(route(g, completeStep(g, s, 'shortmult', true)).steps).toEqual(['factor', 'quad'])
  const failed = completeStep(g, s, 'shortmult', false)
  expect(route(g, failed)).toEqual(route(g, s))
  expect(failed.statuses).toEqual(s.statuses)
  expect(failed.repeatAttempts).toEqual([{ skillId: 'shortmult', correct: false }])
  expect(s.repeatAttempts).toBeUndefined()
})
test('only the first step can be passed', () => {
  const s = wrong(wrong(start('s1')))
  expect(completeStep(g, s, 'quad', true)).toEqual(s)
  expect(completeStep(g, s, 'quad', false)).toBe(s)
})
test('passing the goal finishes the route', () => {
  const s = completeStep(g, right(start('s1')), 'quad', true)
  expect(route(g, s).steps).toEqual([])
})
test('a right answer is not the same as a mastered topic, but the check moves on', () => {
  let s = startSession(g, 'quad', { shortmult: 'gap', factor: 'gap', sqrt: 'mastered', discr: 'mastered', lineq: 'mastered', common: 'unknown', polymult: 'mastered', powers: 'mastered', subst: 'mastered' })
  expect(currentSkill(s)).toBe('common')
  s = answer(g, s, 'common', true)
  expect(s.statuses.common).toBe('answered')
  expect(currentSkill(s)).toBeNull()
  expect(route(g, s).steps).toEqual(['shortmult', 'factor', 'quad'])
  s = completeStep(g, s, 'shortmult', true)
  expect(s.statuses.shortmult).toBe('answered')
  expect(route(g, s).steps).toEqual(['factor', 'quad'])
})

import { beforeEach, expect, test } from 'vitest'
import { currentSkill, route } from './core/diagnosis'
import { graph, useApp } from './store'

const app = () => useApp.getState()
const quad = 'g8-solving-quadratic-equations'
beforeEach(() => {
  app().setLang('ru')
  app().setStudent('amir-8b')
})
const midCheck = () => {
  app().pickGoal(quad)
  app().answer(currentSkill(app().session!)!, false)
  app().select('g8-square-roots')
}
const finishCheck = () => {
  app().pickGoal(quad)
  while (currentSkill(app().session!)) app().answer(currentSkill(app().session!)!, true)
}
const steps = () => route(graph, app().session!).steps

test('switching the student returns to that student\'s goals', () => {
  midCheck()
  app().setStudent('aidana-10a')
  expect(app()).toMatchObject({ studentId: 'aidana-10a', goalId: null, session: null, expanded: [], selected: null })
})
test('picking another goal starts clean', () => {
  midCheck()
  app().pickGoal('g8-quadratic-trinomials')
  expect(app().session).toMatchObject({ goalId: 'g8-quadratic-trinomials', asked: [] })
  expect(app().expanded).toEqual([])
})
test('language does not touch the check', () => {
  midCheck()
  const before = app().session
  app().setLang('kk')
  expect(app().session).toBe(before)
})
test('selecting a topic opens it, selecting it again closes it', () => {
  app().pickGoal(quad)
  app().select('g8-square-roots')
  expect(app()).toMatchObject({ selected: 'g8-square-roots', expanded: ['g8-square-roots'] })
  app().select('g8-square-roots')
  expect(app()).toMatchObject({ selected: null, expanded: [] })
})
test('a passed repeat question moves the route on', () => {
  finishCheck()
  app().startRepeat()
  expect(app().repeating).toBe('g7-special-products')
  app().finishRepeat('g7-special-products', true)
  expect(app()).toMatchObject({ repeating: null, outcome: { skillId: 'g7-special-products', passed: true } })
  expect(steps()[0]).toBe('g7-factorization')
})
test('a failed repeat question changes nothing but offers another question next time', () => {
  finishCheck()
  app().startRepeat()
  const before = steps()
  app().finishRepeat('g7-special-products', false)
  expect(app()).toMatchObject({ repeating: null, outcome: { passed: false }, repeats: 1 })
  expect(steps()).toEqual(before)
})
test('a stale repeat click is ignored', () => {
  finishCheck()
  app().finishRepeat('g7-special-products', true)
  expect(steps()[0]).toBe('g7-special-products')
})

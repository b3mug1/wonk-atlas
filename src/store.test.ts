import { beforeEach, expect, test } from 'vitest'
import { currentSkill } from './core/diagnosis'
import { useApp } from './store'

const app = () => useApp.getState()
beforeEach(() => {
  app().reset()
  app().setStudent('s1')
  app().setLang('ru')
})
const midCheck = () => {
  app().pickGoal('quad')
  app().answer('factor', false)
  app().select('discr')
}

test('switching the student restarts the same goal from that profile', () => {
  midCheck()
  app().setStudent('s2')
  expect(app()).toMatchObject({ goalId: 'quad', expanded: [], selected: null })
  expect(app().session!.asked).toEqual([])
  expect(currentSkill(app().session!)).toBe('discr')
})
test('picking another goal starts clean', () => {
  midCheck()
  app().pickGoal('rational')
  expect(app().session).toMatchObject({ goalId: 'rational', asked: [] })
  expect(app().session!.statuses.factor).toBeUndefined()
  expect(app().expanded).toEqual([])
})
test('language does not touch the check', () => {
  midCheck()
  const before = app().session
  app().setLang('kk')
  expect(app().session).toBe(before)
})
test('reset returns to goal choice', () => {
  midCheck()
  app().reset()
  expect(app()).toMatchObject({ goalId: null, session: null, expanded: [], selected: null })
})
test('selecting a topic opens it, selecting it again closes it', () => {
  app().pickGoal('quad')
  app().select('discr')
  expect(app()).toMatchObject({ selected: 'discr', expanded: ['discr'] })
  app().select('discr')
  expect(app()).toMatchObject({ selected: null, expanded: [] })
})

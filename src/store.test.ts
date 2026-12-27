// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest'
import { currentSkill, route } from './core/diagnosis'
import { dominoPath, goalPath } from './core/navigation'
import { graph, useApp } from './store'

const app = () => useApp.getState()
const quad = 'g8-solving-quadratic-equations'
beforeEach(() => {
  useApp.persist.clearStorage()
  useApp.setState({ goalId: null, session: null, drafts: {}, passed: {}, lastPassed: {}, exams: {} })
  app().setLang('ru')
  app().setStudent('amir-8b')
})
const loadLegacy = (state: unknown) => {
  useApp.persist.clearStorage()
  localStorage.setItem('wonk-atlas', JSON.stringify({ version: 1, state }))
  return useApp.persist.rehydrate()
}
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

test('clearing progress affects only the selected student and keeps exam dates', () => {
  const exams = { 'amir-8b': '2026-12-30', me: '2027-01-10' }
  useApp.setState({
    passed: { 'amir-8b': [quad], me: ['g6-proportions'] },
    lastPassed: { 'amir-8b': '2026-12-23', me: '2026-12-24' },
    exams,
  })
  app().clearProgress()
  expect(app()).toMatchObject({
    passed: { me: ['g6-proportions'] },
    lastPassed: { me: '2026-12-24' },
    exams,
  })
  expect(app().passed['amir-8b']).toBeUndefined()
  expect(app().lastPassed['amir-8b']).toBeUndefined()
})

test('a fresh domino check does not erase saved study progress', () => {
  const passed = { me: ['g6-proportions'] }
  useApp.setState({ passed })
  app().playDomino('g8-mole-and-molar-mass')
  expect(app().passed).toEqual(passed)
  expect(app().session?.statuses).toEqual({})
})

test('an unfinished check resumes after switching student, visiting domino, or picking the same goal again', () => {
  midCheck()
  const next = currentSkill(app().session!)
  const asked = app().session!.asked
  app().setStudent('aidana-10a')
  app().setStudent('amir-8b')
  app().pickGoal(quad)
  expect(app().session!.asked).toEqual(asked)
  expect(currentSkill(app().session!)).toBe(next)
  app().restoreRoute('me')
  app().restoreRoute('amir-8b', quad)
  expect(app().session!.asked).toEqual(asked)
  expect(currentSkill(app().session!)).toBe(next)
})

test('opening the route from domino applies previously passed steps', () => {
  const atoms = 'g7-atoms-molecules-and-elements'
  const goal = 'g8-mole-and-molar-mass'
  useApp.setState({ studentId: 'me', passed: { me: [atoms] } })
  app().playDomino(goal)
  while (currentSkill(app().session!)) app().answer(currentSkill(app().session!)!, null)
  expect(route(graph, app().session!).steps[0]).toBe(atoms)
  app().openRouteFromDomino()
  expect(route(graph, app().session!).steps).not.toContain(atoms)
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
test('selecting a topic does not rebuild the map, selecting it again clears it', () => {
  app().pickGoal(quad)
  app().select('g8-square-roots')
  expect(app()).toMatchObject({ selected: 'g8-square-roots', expanded: [] })
  app().select('g8-square-roots')
  expect(app().selected).toBeNull()
})
test('foundations of a topic unfold and fold back', () => {
  app().pickGoal(quad)
  app().unfold('g8-square-roots')
  expect(app()).toMatchObject({ selected: null, expanded: ['g8-square-roots'] })
  app().unfold('g8-square-roots')
  expect(app().expanded).toEqual([])
})
test('a passed repeat question moves the route on', () => {
  finishCheck()
  app().startRepeat()
  expect(app().repeating).toBe('g7-special-products')
  app().finishRepeat('g7-special-products', true)
  expect(app()).toMatchObject({ repeating: null, outcome: { skillId: 'g7-special-products', passed: true } })
  expect(steps()[0]).toBe('g7-factorization')
})
test('a failed repeat keeps the route and survives a reload for the teacher report', async () => {
  finishCheck()
  app().startRepeat()
  const before = steps()
  app().finishRepeat('g7-special-products', false)
  expect(app()).toMatchObject({ repeating: null, outcome: { passed: false }, repeats: 1 })
  expect(steps()).toEqual(before)
  const saved = app().session!
  expect(saved.repeatAttempts).toEqual([{ skillId: 'g7-special-products', correct: false }])
  useApp.setState({ session: null }, false)
  await loadLegacy({
    studentId: 'amir-8b', goalId: quad, session: saved,
  })
  expect(app().session).toEqual(saved)
})
test('a stale repeat click is ignored', () => {
  finishCheck()
  app().finishRepeat('g7-special-products', true)
  expect(steps()[0]).toBe('g7-special-products')
})
test('a passed step survives another goal and a reload, until progress is cleared', async () => {
  finishCheck()
  app().startRepeat()
  app().finishRepeat('g7-special-products', true)
  app().pickGoal('g8-quadratic-trinomials')
  expect(app().session!.statuses['g7-special-products']).toBe('answered')
  const saved = app().session
  useApp.setState({ session: null, goalId: null, passed: {} }, false)
  await loadLegacy({ lang: 'ru', studentId: 'amir-8b', goalId: saved!.goalId, session: saved, passed: { 'amir-8b': ['g7-special-products'] } })
  expect(app()).toMatchObject({ goalId: 'g8-quadratic-trinomials', session: saved })
  app().clearProgress()
  app().pickGoal(quad)
  expect(app().session!.statuses['g7-special-products']).toBe('gap')
})
test('saved data about topics that no longer exist is dropped', async () => {
  await loadLegacy({ lang: 'kk', studentId: 'nobody', goalId: 'old', session: { goalId: 'old', statuses: {}, queue: [], asked: [] }, passed: {} })
  expect(app()).toMatchObject({ studentId: 'amir-8b', goalId: null, session: null })
})
test('topics left after the limit can be checked too', () => {
  finishCheck()
  const left = route(graph, app().session!).unverified
  expect(left.length).toBeGreaterThan(0)
  app().checkMore()
  expect(currentSkill(app().session!)).toBe(left[0])
})
test('a check saved before right answers got their own status is not shown as mastered', async () => {
  app().pickGoal(quad)
  const asked = currentSkill(app().session!)!
  const old = { ...app().session!, asked: [asked], statuses: { ...app().session!.statuses, [asked]: 'mastered' } }
  await loadLegacy({ lang: 'ru', studentId: 'amir-8b', goalId: quad, session: old, passed: { 'amir-8b': ['g7-special-products'] } })
  expect(app().session!.statuses[asked]).toBe('answered')
  expect(app().session!.statuses['g8-square-roots']).toBe('mastered')
})

test('a saved chemistry check resumes in chemistry when its next old question was maths', async () => {
  const goalId = 'g8-mole-and-molar-mass'
  const atoms = 'g7-atoms-molecules-and-elements'
  const mass = 'g7-relative-formula-mass'
  const maths = 'g6-proportions'
  await loadLegacy({
    studentId: 'me', goalId, session: {
      goalId, statuses: { [atoms]: 'answered', [mass]: 'gap', [maths]: 'gap' },
      queue: ['g6-ratios'], asked: [atoms, mass, maths],
    },
  })
  const restored = app().session!
  expect(restored.asked).toEqual([atoms, mass])
  expect(restored.statuses[atoms]).toBe('answered')
  expect(currentSkill(restored)).toBe(goalId)
  app().answer(goalId, false)
  expect(currentSkill(app().session!)).toBeNull()
  expect(steps()).toEqual([mass, goalId])
})

test('a second round is kept when the student leaves before its first answer', () => {
  app().pickGoal(quad)
  while (currentSkill(app().session!)) app().answer(currentSkill(app().session!)!, null)
  app().checkMore()
  const before = app().session!
  app().setStudent('aidana-10a')
  app().setStudent('amir-8b')
  app().pickGoal(quad)
  expect(app().session).toEqual(before)
})

test('a check is kept when the browser history opens a domino address of another topic', () => {
  const mole = 'g8-mole-and-molar-mass'
  const open = (path: string, studentId: string, goalId: string) => {
    history.replaceState(null, '', path)
    app().restoreRoute(studentId, goalId)
  }
  midCheck()
  const before = app().session!.asked
  open(dominoPath('me', mole), 'me', mole)
  open(goalPath('amir-8b', quad), 'amir-8b', quad)
  expect(app().session!.asked).toEqual(before)
  history.replaceState(null, '', '/')
})

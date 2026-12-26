import { expect, test } from 'vitest'
import { dataset } from '../data/dataset'
import { answer, checkMore, completeStep, currentSkill, route, startSession, type Session } from './diagnosis'
import { buildGraph } from './graph'
import { codeOf, readLink, writeLink, type Snapshot } from './link'
import { reportOf } from './report'

const graph = buildGraph(dataset)
const amir = dataset.students.find((s) => s.id === 'amir-8b')!
const snapshot = (session: Session, studentId = amir.id): Snapshot =>
  ({ studentId, session, lang: 'ru', day: '2026-12-23', start: '2026-12-24', exam: '2026-12-30' })
const checked = (goal: string, works = amir.statuses) => {
  let s = startSession(graph, goal, works)
  while (currentSkill(s)) s = answer(graph, s, currentSkill(s)!, s.asked.length % 2 === 0)
  return s
}
const goal = 'g8-solving-quadratic-equations'

test('every topic has its own code', () => {
  expect(new Set(dataset.skills.map((s) => codeOf(s.id))).size).toBe(dataset.skills.length)
})
test('a link opens the same report for every student and goal', () => {
  for (const st of dataset.students) for (const g of st.goals!) {
    let s = checked(g, st.statuses)
    const step = route(graph, s).steps[0]
    s = completeStep(graph, s, step, false)
    s = completeStep(graph, s, step, true)
    const back = readLink(dataset, writeLink(dataset, snapshot(s, st.id)))!
    expect(reportOf(graph, back.session, st.statuses)).toEqual(reportOf(graph, s, st.statuses))
    expect(route(graph, back.session)).toEqual(route(graph, s))
    expect(back).toMatchObject({ studentId: st.id, lang: 'ru', day: '2026-12-23', start: '2026-12-24', exam: '2026-12-30' })
  }
})
test('a link works without a test date and in Kazakh', () => {
  const back = readLink(dataset, writeLink(dataset, { ...snapshot(checked(goal)), exam: null, start: '2026-12-23', lang: 'kk' }))
  expect(back).toMatchObject({ exam: null, start: '2026-12-23', lang: 'kk' })
})

test('skipped checks and repeats survive a shared link separately from wrong answers', () => {
  let s = startSession(graph, goal, amir.statuses)
  const skipped = currentSkill(s)!
  s = answer(graph, s, skipped, null)
  const wrong = currentSkill(s)!
  s = answer(graph, s, wrong, false)
  while (currentSkill(s)) s = answer(graph, s, currentSkill(s)!, true)
  const step = route(graph, s).steps[0]
  s = completeStep(graph, s, step, null)
  const back = readLink(dataset, writeLink(dataset, snapshot(s)))!
  const report = reportOf(graph, back.session, amir.statuses)
  expect(report.answers).toContainEqual({ id: skipped, right: null })
  expect(report.answers).toContainEqual({ id: wrong, right: false })
  expect(report.answers).toContainEqual({ id: step, right: null })
  expect(report).toEqual(reportOf(graph, s, amir.statuses))
})

test('existing version 1 reports remain readable', () => {
  const checkedId = 'g6-rational-expressions'
  const repeatedId = 'g7-special-products'
  const old = ['#report=1', amir.id, codeOf(goal), codeOf(checkedId), '', '', codeOf(repeatedId) + '0', '20261223', '20261224', '20261230', 'ru'].join('.')
  const back = readLink(dataset, old)!
  expect(back.session.statuses[checkedId]).toBe('answered')
  expect(back.session.repeatAttempts).toEqual([{ skillId: repeatedId, correct: false }])
  expect(back.session.checkAttempts).toBeUndefined()
})
test('the link is short, safe for messengers and names nobody', () => {
  let s = checked(goal)
  while (s.queue.length) {
    s = checkMore(s)
    while (currentSkill(s)) s = answer(graph, s, currentSkill(s)!, false)
  }
  const link = writeLink(dataset, snapshot(s))
  expect(link).toMatch(/^#report=[a-z0-9.-]*[a-z]$/)
  expect(link.length).toBeLessThan(200)
})
test('a damaged link is not opened as a wrong report', () => {
  const link = writeLink(dataset, snapshot(checked(goal)))
  for (let n = '#report='.length; n < link.length; n++) expect(readLink(dataset, link.slice(0, n)), link.slice(0, n)).toBeNull()
  expect(readLink(dataset, link.replace('amir-8b', 'nobody'))).toBeNull()
  expect(readLink(dataset, link.replace('20261223', '20261399'))).toBeNull()
  expect(readLink(dataset, link.replace(codeOf(goal), '~~~'))).toBeNull()
})

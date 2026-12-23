import { expect, test } from 'vitest'
import { dataset } from '../data/dataset'
import { answer, completeStep, currentSkill, startSession } from './diagnosis'
import { buildGraph } from './graph'
import { reportOf } from './report'

const graph = buildGraph(dataset)
const amir = dataset.students.find((s) => s.id === 'amir-8b')!

test('the report keeps works, answers and unchecked topics apart', () => {
  let s = startSession(graph, 'g8-solving-quadratic-equations', amir.statuses)
  const first = currentSkill(s)!
  s = answer(graph, s, first, false)
  const second = currentSkill(s)!
  while (currentSkill(s)) s = answer(graph, s, currentSkill(s)!, true)
  const r = reportOf(graph, s, amir.statuses)
  expect(r.works).toContainEqual({ id: 'g7-special-products', status: 'gap' })
  expect(r.answers).toContainEqual({ id: first, right: false })
  expect(r.answers).toContainEqual({ id: second, right: true })
  expect(r.answers).toHaveLength(5)
  expect(r.works.map((w) => w.id)).not.toContain(first)
  expect(r.unchecked).toEqual(s.queue)
})
test('a step passed here stays a gap in works and becomes a right answer', () => {
  let s = startSession(graph, 'g8-solving-quadratic-equations', amir.statuses)
  while (currentSkill(s)) s = answer(graph, s, currentSkill(s)!, true)
  s = completeStep(graph, s, 'g7-special-products', true)
  const r = reportOf(graph, s, amir.statuses)
  expect(r.works).toContainEqual({ id: 'g7-special-products', status: 'gap' })
  expect(r.answers).toContainEqual({ id: 'g7-special-products', right: true })
})
test('only topics that lead to the goal are reported', () => {
  const s = startSession(graph, 'g7-special-products', { ...amir.statuses })
  expect(reportOf(graph, s, amir.statuses).works.map((w) => w.id)).not.toContain('g8-solving-quadratic-equations')
})

test('failed repeats remain in the report after another failure and a success', () => {
  let s = startSession(graph, 'g8-solving-quadratic-equations', amir.statuses)
  while (currentSkill(s)) s = answer(graph, s, currentSkill(s)!, true)
  const id = 'g7-special-products'
  s = completeStep(graph, s, id, false)
  expect(reportOf(graph, s, amir.statuses).answers).toContainEqual({ id, right: false })
  s = completeStep(graph, s, id, false)
  s = completeStep(graph, s, id, true)
  const r = reportOf(graph, s, amir.statuses)
  expect(r.answers.filter((a) => a.id === id)).toEqual([
    { id, right: false }, { id, right: false }, { id, right: true },
  ])
  expect(r.works).toContainEqual({ id, status: 'gap' })
})

import { expect, test } from 'vitest'
import { answer, currentSkill, route, startSession } from '../core/diagnosis'
import { buildGraph } from '../core/graph'
import { layout } from '../core/layout'
import type { Dataset } from '../core/types'
import { NODE, visibleIds } from '../core/view'
import { algebra } from '../test/algebra'
import { dataset } from './dataset'
import { validate } from './validate'

const l = { ru: 'а', kk: 'ә' }
const g = buildGraph(dataset)
const student = (name: string) => dataset.students.find((s) => s.name.ru === name)!

test('WONK slice is valid', () => {
  expect(validate(dataset)).toEqual([])
  expect(dataset.skills).toHaveLength(48)
  expect(dataset.questions.every((q) => q.again)).toBe(true)
})
test('correct answers are not always in the same place', () => {
  expect(new Set(dataset.questions.map((q) => q.correct)).size).toBe(3)
})
test('Amir: works confirm 5 gaps, 14 more are only assumed and never count as known', () => {
  const amir = student('Амир')
  expect([amir.confirmedGaps, amir.assumedGaps]).toEqual([5, 14])
  expect(amir.assumed!.length).toBeGreaterThan(0)
  expect(amir.assumed!.filter((id) => id in amir.statuses)).toEqual([])
})
test('Amir: the way to quadratic equations starts at special products', () => {
  let s = startSession(g, 'g8-solving-quadratic-equations', student('Амир').statuses)
  while (currentSkill(s)) s = answer(g, s, currentSkill(s)!, true)
  expect(route(g, s).steps).toEqual([
    'g7-special-products', 'g7-factorization', 'g8-quadratic-trinomials', 'g6-linear-equations', 'g8-solving-quadratic-equations',
  ])
})
test('every student can finish every goal, and the map stays readable on a 1366x768 laptop', () => {
  for (const st of dataset.students) for (const goal of st.goals!) for (const correct of [true, false]) {
    let s = startSession(g, goal, st.statuses)
    while (currentSkill(s)) s = answer(g, s, currentSkill(s)!, correct)
    const { steps, via } = route(g, s)
    const ids = visibleIds(g, s, [])
    expect(steps.at(-1)).toBe(goal)
    expect(ids).toEqual(expect.arrayContaining(steps))
    const p = Object.values(layout(ids, dataset.edges, [...steps, ...via]))
    const size = (axis: 'x' | 'y', card: number) =>
      Math.max(...p.map((c) => c[axis])) - Math.min(...p.map((c) => c[axis])) + card
    // Map area: 1366 - 360 panel, 768 - 61 header, room for the controls on the right and the legend below.
    const zoom = Math.min(1, 918 / size('x', NODE.width), 631 / size('y', NODE.height))
    expect(zoom, `${st.id} ${goal} ${correct}`).toBeGreaterThanOrEqual(0.69)
  }
})
test.each<[string, (d: Dataset) => void, string]>([
  ['duplicate id', (d) => d.skills.push(d.skills[0]), 'neg'],
  ['edge to a missing skill', (d) => d.edges.push({ from: 'ghost', to: 'quad', why: l }), 'ghost'],
  ['cycle', (d) => d.edges.push({ from: 'quad', to: 'neg', why: l }), 'neg'],
  ['askable skill without a question', (d) => { d.questions = d.questions.filter((q) => q.skillId !== 'sqrt') }, 'sqrt'],
  ['correct out of range', (d) => { d.questions[0].correct = 9 }, 'neg'],
  ['broken repeat question', (d) => { d.questions[0].again = { ...d.questions[0], correct: 9 } }, 'neg'],
  ['missing translation', (d) => { d.skills[3].title.kk = ' ' }, 'fractions'],
  ['no students', (d) => { d.students = [] }, 'учеников'],
  ['no goals', (d) => { d.goals = [] }, 'целей'],
  ['same answer twice', (d) => { d.questions[0].options[1] = d.questions[0].options[0] }, 'neg'],
  ['missing goal', (d) => d.goals.push('nogoal'), 'nogoal'],
  ['note about a missing skill', (d) => { d.students[0].evidence = { ghost: l } }, 'ghost'],
])('reports %s', (_name, breakIt, culprit) => {
  const d = structuredClone(algebra)
  breakIt(d)
  expect(validate(d).join('\n')).toContain(culprit)
})
test('a gap confirmed by works never disappears behind a topic that was not checked', () => {
  const graph = buildGraph(dataset)
  const daniyar = dataset.students.find((s) => s.id === 'daniyar-6a')!
  let s = startSession(graph, 'g6-linear-equations', daniyar.statuses)
  const right: Record<string, boolean> = { 'g6-variable-expressions': false, 'g6-rational-expressions': false }
  while (currentSkill(s)) s = answer(graph, s, currentSkill(s)!, right[currentSkill(s)!] ?? true)
  const r = route(graph, s)
  expect(r.unverified.length).toBeGreaterThan(0)
  expect(r.steps[0]).toBe('g5-fraction-multiplication-division')
  expect(visibleIds(graph, s, [])).toEqual(expect.arrayContaining([...r.steps, ...r.via]))
})
test('links suggested by AI keep their mark', () => {
  expect(dataset.edges.filter((e) => e.proposed)).toHaveLength(64)
  const link = (from: string, to: string) => dataset.edges.find((e) => e.from === from && e.to === to)
  expect(link('g7-special-products', 'g7-factorization')?.proposed).toBe(true)
  expect(link('g7-special-products', 'g8-quadratic-trinomials')?.proposed).toBe(false)
})

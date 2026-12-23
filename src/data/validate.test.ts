import { expect, test } from 'vitest'
import type { Dataset } from '../core/types'
import { dataset } from './dataset'
import { validate } from './validate'

const copy = (): Dataset => structuredClone(dataset)
const l = { ru: 'а', kk: 'ә' }

test('demo dataset is valid', () => {
  expect(validate(dataset)).toEqual([])
  expect(dataset.skills).toHaveLength(25)
  expect(dataset.goals).toEqual(['quad', 'rational', 'quadineq'])
})
test('number line relies on negative numbers, as its reason says', () => {
  expect(dataset.edges.filter((e) => e.to === 'numline').map((e) => e.from)).toEqual(['neg'])
})
test('correct answers are not always in the same place', () => {
  expect(new Set(dataset.questions.map((q) => q.correct)).size).toBe(3)
})
test.each<[string, (d: Dataset) => void, string]>([
  ['duplicate id', (d) => d.skills.push(d.skills[0]), 'neg'],
  ['edge to a missing skill', (d) => d.edges.push({ from: 'ghost', to: 'quad', why: l }), 'ghost'],
  ['cycle', (d) => d.edges.push({ from: 'quad', to: 'neg', why: l }), 'neg'],
  ['askable skill without a question', (d) => { d.questions = d.questions.filter((q) => q.skillId !== 'sqrt') }, 'sqrt'],
  ['correct out of range', (d) => { d.questions[0].correct = 9 }, 'neg'],
  ['missing translation', (d) => { d.skills[3].title.kk = ' ' }, 'fractions'],
  ['no students', (d) => { d.students = [] }, 'учеников'],
  ['no goals', (d) => { d.goals = [] }, 'целей'],
  ['same answer twice', (d) => { d.questions[0].options[1] = d.questions[0].options[0] }, 'neg'],
  ['missing goal', (d) => d.goals.push('nogoal'), 'nogoal'],
])('reports %s', (_name, breakIt, culprit) => {
  const d = copy()
  breakIt(d)
  expect(validate(d).join('\n')).toContain(culprit)
})

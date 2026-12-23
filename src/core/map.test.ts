import { expect, test } from 'vitest'
import { dataset } from '../data/dataset'
import { answer, completeStep, currentSkill, route, startSession } from './diagnosis'
import { buildGraph } from './graph'
import { closerTopics, mapOf, wayUp } from './map'

const graph = buildGraph(dataset)
const amir = dataset.students.find((s) => s.id === 'amir-8b')!
const quad = 'g8-solving-quadratic-equations'
const checked = () => {
  let s = startSession(graph, quad, amir.statuses)
  while (currentSkill(s)) s = answer(graph, s, currentSkill(s)!, true)
  return s
}
const e = (from: string, to: string) => ({ from, to, why: null })

test('the way up is the shortest one along the links', () => {
  const links = [e('a', 'b'), e('b', 'c'), e('c', 'goal'), e('b', 'goal')]
  expect(wayUp('a', 'goal', links)).toEqual(['a', 'b', 'goal'])
  expect(wayUp('goal', 'goal', links)).toEqual(['goal'])
  expect(wayUp('x', 'goal', links)).toEqual([])
})
test('every topic on the map has a drawn way to the goal', () => {
  const s = checked()
  const { ids, links } = mapOf(graph, dataset.edges, s, [])
  ids.forEach((id) => expect(wayUp(id, quad, links).at(-1), id).toBe(quad))
})
test('a passed step brings closer the steps that rely on it', () => {
  const s = completeStep(graph, checked(), 'g7-special-products', true)
  expect(closerTopics(graph, s, 'g7-special-products').sort()).toEqual(['g7-factorization', 'g8-quadratic-trinomials'])
  expect(route(graph, s).steps).toHaveLength(4)
})
test('a topic says how many foundations are still folded under it', () => {
  const s = checked()
  const folded = mapOf(graph, dataset.edges, s, []).folded
  const id = Object.keys(folded).find((k) => folded[k] > 0)!
  expect(mapOf(graph, dataset.edges, s, [id]).folded[id]).toBe(0)
})

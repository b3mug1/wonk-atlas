// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest'
import { useApp } from './store'

const goal = 'g8-solving-quadratic-equations'
const topic = 'g7-special-products'
const saved = () => JSON.parse(sessionStorage.getItem('wonk-atlas')!)
const reload = async (change: (state: Record<string, unknown>) => void = () => {}) => {
  const data = saved()
  change(data.state)
  useApp.setState({ moved: {} })
  sessionStorage.setItem('wonk-atlas', JSON.stringify(data))
  await useApp.persist.rehydrate()
}

beforeEach(() => {
  useApp.getState().setStudent('amir-8b')
  useApp.getState().pickGoal(goal)
})

test('a moved card keeps its shift when the map is unfolded', () => {
  useApp.getState().move(topic, { x: 40, y: -10 })
  useApp.getState().unfold(topic)
  expect(useApp.getState().moved).toEqual({ [topic]: { x: 40, y: -10 } })
})
test('all cards can be put back', () => {
  useApp.getState().move(topic, { x: 40, y: -10 })
  useApp.getState().putBack()
  expect(useApp.getState().moved).toEqual({})
})
test('another goal starts with its own places', () => {
  useApp.getState().move(topic, { x: 40, y: -10 })
  useApp.getState().pickGoal(topic)
  expect(useApp.getState().moved).toEqual({})
})
test('moved cards survive a reload', async () => {
  useApp.getState().move(topic, { x: 40, y: -10 })
  await reload()
  expect(useApp.getState().moved).toEqual({ [topic]: { x: 40, y: -10 } })
})
test('a save made before cards could move, or a broken one, still opens', async () => {
  await reload((s) => { delete s.moved })
  expect(useApp.getState().moved).toEqual({})
  await reload((s) => { s.moved = { [topic]: { x: null, y: 5 }, other: null, [goal]: { x: 1, y: 2 } } })
  expect(useApp.getState().session).not.toBeNull()
  expect(useApp.getState().moved).toEqual({ [goal]: { x: 1, y: 2 } })
})

import { expect, test } from 'vitest'
import { dataset, startGoals } from '../data/dataset'
import { loadWhole } from '../data/wholeGraph'
import { algebra } from '../test/algebra'
import { answer, currentSkill, route, startSession } from './diagnosis'
import { chainTo, firstTile, waveFrom, type Whole } from './domino'
import { buildGraph } from './graph'
import { SELF_GOAL } from './navigation'

const topic = (id: string, grade = 1, subject = 'math') => ({ id, grade, subject, title: { ru: id, kk: id } })
// a → b → d, a → c → d, x stands apart
const small: Whole = {
  topics: [topic('a'), topic('b', 2), topic('c', 2), topic('d', 3, 'physics'), topic('x')],
  links: [[0, 1, true], [0, 2, false], [1, 3, false], [2, 3, false]],
}

test('the wave reaches every topic that relies on the first one, step by step', () => {
  const wave = waveFrom(small, 0)
  expect(wave.order).toEqual([0, 1, 2, 3])
  expect([...wave.step]).toEqual([[0, 0], [1, 1], [2, 1], [3, 2]])
  expect(chainTo(wave, 3)).toEqual([0, 1, 3])
  expect([wave.links, wave.approved]).toEqual([4, 1])
  expect(waveFrom(small, 3).order).toEqual([3])
})
test('the wave counts the same topics as the number shown on the route', async () => {
  const whole = await loadWhole()
  expect([whole.topics.length, whole.links.length]).toEqual([1381, 3138])
  for (const s of dataset.skills) {
    const root = whole.topics.findIndex((t) => t.id === `${s.subject ?? 'math'}/${s.id}`)
    expect(waveFrom(whole, root).order.length - 1, s.id).toBe(s.dependents)
  }
})
const g = buildGraph(algebra)
const weight = (id: string) => g.unlocks(id).length
test('the first tile is the first step of the route', () => {
  let s = startSession(g, 'quad', {})
  while (currentSkill(s)) s = answer(g, s, currentSkill(s)!, false)
  expect(firstTile(g, s, weight)).toEqual({ id: route(g, s).steps[0], holds: false })
})
test('without gaps the first tile is the strongest topic the answers confirm', () => {
  let s = startSession(g, 'quad', {})
  const asked: string[] = []
  while (currentSkill(s)) { asked.push(currentSkill(s)!); s = answer(g, s, currentSkill(s)!, true) }
  const { id, holds } = firstTile(g, s, weight)
  expect(holds).toBe(true)
  expect(asked).toContain(id)
  expect(weight(id)).toBe(Math.max(...asked.map(weight)))
})
test('the check that starts from maths always ends in a big wave, and any wave reaches the topic that was picked', async () => {
  const real = buildGraph(dataset)
  const whole = await loadWhole()
  const me = dataset.students.find((s) => s.self)!
  const skill = (id: string) => dataset.skills.find((s) => s.id === id)!
  const place = (id: string) => whole.topics.findIndex((t) => t.id === `${skill(id).subject ?? 'math'}/${id}`)
  expect(startGoals[0]).toBe(SELF_GOAL)
  for (const goal of startGoals) for (let n = 0; n < 32; n++) {
    let s = startSession(real, goal, me.statuses)
    for (let i = 0; currentSkill(s); i++) s = answer(real, s, currentSkill(s)!, Boolean(n >> i & 1))
    const first = firstTile(real, s, (id) => skill(id).dependents!).id
    if (goal === SELF_GOAL) expect(first, `${goal} ${n}`).not.toBe(goal)
    expect(real.subject(first)).toBe(real.subject(goal))
    expect(waveFrom(whole, place(first)).step.has(place(goal)), `${goal} ${n}`).toBe(true)
    if (goal === SELF_GOAL) expect(skill(first).dependents, `${n}`).toBeGreaterThan(75)
  }
})

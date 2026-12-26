import { expect, test } from 'vitest'
import { answer, checkMore, currentSkill, LIMIT, route, startSession } from '../core/diagnosis'
import { buildGraph } from '../core/graph'
import { mapOf } from '../core/map'
import type { Dataset } from '../core/types'
import { NODE, visibleIds } from '../core/view'
import { algebra } from '../test/algebra'
import { dataset, startGoals } from './dataset'
import { validate } from './validate'

const l = { ru: 'а', kk: 'ә' }
const g = buildGraph(dataset)
const skill = (id: string) => dataset.skills.find((s) => s.id === id)!
const student = (name: string) => dataset.students.find((s) => s.name.ru === name)!

test('WONK slice is valid', () => {
  expect(validate(dataset)).toEqual([])
  const of = (subject?: string) => dataset.skills.filter((s) => s.subject === subject).length
  expect([of(), of('chemistry'), of('physics')]).toEqual([50, 3, 8])
  // Every topic can be asked about, the goals too: a repeat question closes the route.
  expect(dataset.questions.map((q) => q.skillId)).toEqual(dataset.skills.map((s) => s.id))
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
test('Aidana: the way to trigonometric equations includes the identities from grade 8', () => {
  const aidana = student('Айдана')
  expect(aidana.goals).toContain('g10-trig-equations-basic')
  expect(aidana.evidence!['g8-trigonometric-identities'].ru).toContain('квадрат')
  let s = startSession(g, 'g10-trig-equations-basic', aidana.statuses)
  while (currentSkill(s)) s = answer(g, s, currentSkill(s)!, true)
  const { steps } = route(g, s)
  expect(steps).toEqual(expect.arrayContaining(['g8-trigonometric-identities', 'g9-trig-functions-unit-circle']))
  expect(steps.at(-1)).toBe('g10-trig-equations-basic')
})
test('no gap or topic to review that works confirm is left without a goal that leads to it', () => {
  for (const st of dataset.students) {
    const reached = new Set(st.goals)
    for (const id of reached) g.prereqs(id).forEach((p) => reached.add(p))
    const weak = Object.keys(st.statuses).filter((id) => st.statuses[id] !== 'mastered')
    expect(weak.filter((id) => !reached.has(id)), st.id).toEqual([])
    expect(weak.filter((id) => st.statuses[id] === 'gap'), st.id).toHaveLength(st.confirmedGaps!)
  }
})
test('every student can finish every goal, and the map stays readable on a 1366x768 laptop', () => {
  for (const st of dataset.students) for (const goal of st.goals!) for (const correct of [true, false]) {
    let s = startSession(g, goal, st.statuses)
    while (currentSkill(s)) s = answer(g, s, currentSkill(s)!, correct)
    const { steps } = route(g, s)
    const { ids, place } = mapOf(g, dataset.edges, s, [])
    if (correct && skill(goal).subject) expect(steps).toEqual([])
    else expect(steps.at(-1)).toBe(goal)
    expect(ids).toEqual(expect.arrayContaining(steps))
    const p = Object.values(place)
    const size = (axis: 'x' | 'y', card: number) =>
      Math.max(...p.map((c) => c[axis])) - Math.min(...p.map((c) => c[axis])) + card
    // Map area: 1366 - 360 panel, 768 - 61 header, room for the grades on the left, the controls on the right and the legend below.
    const zoom = Math.min(1, 870 / size('x', NODE.width), 631 / size('y', NODE.height))
    expect(zoom, `${st.id} ${goal} ${correct}`).toBeGreaterThanOrEqual(0.69)
  }
})
test('a long link goes between the cards of the rows it passes, never behind them', () => {
  let passed = 0
  for (const st of dataset.students) for (const goal of st.goals!) for (const correct of [true, false]) {
    let s = startSession(g, goal, st.statuses)
    while (currentSkill(s)) s = answer(g, s, currentSkill(s)!, correct)
    const { links, place, lanes } = mapOf(g, dataset.edges, s, [])
    for (const { from, to } of links) {
      const between = [...new Set(Object.values(place).map((p) => p.y))].filter((y) => y < place[from].y && y > place[to].y).sort((a, b) => b - a)
      const lane = lanes[`${from}-${to}`]
      expect(lane.map((p) => p.y)).toEqual(between)
      for (const p of lane) {
        passed++
        for (const card of Object.values(place)) if (card.y === p.y) {
          expect(p.x < card.x - 8 || p.x > card.x + NODE.width + 8, `${goal} ${from} ${to}`).toBe(true)
        }
      }
    }
  }
  expect(passed).toBeGreaterThan(10)
})
test('a long link turns only where a card is in its way', () => {
  const goal = 'g8-solving-quadratic-equations'
  let s = startSession(g, goal, student('Амир').statuses)
  while (currentSkill(s)) s = answer(g, s, currentSkill(s)!, false)
  const lane = mapOf(g, dataset.edges, s, []).lanes[`g6-linear-equations-${goal}`]
  expect(lane.length).toBeGreaterThan(5)
  const turns = lane.slice(1).filter((p, i) => Math.abs(p.x - lane[i].x) > 1)
  expect(turns.length).toBeLessThanOrEqual(2)
})

test.each([
  ['Амир', 'g8-quadratic-function-graphs', 'g6-variable-expressions'],
  ['Это я', 'g10-trig-equations-basic', ''],
])('long checks keep drawable lanes for %s on %s', (name, goal, right) => {
  let s = startSession(g, goal, student(name).statuses)
  let asked = 0
  while (s.queue.length) {
    if (!currentSkill(s)) s = checkMore(s)
    const id = currentSkill(s)!
    s = answer(g, s, id, id === right ? true : null)
    const { lanes } = mapOf(g, dataset.edges, s, [])
    expect(Object.values(lanes).flat().every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))).toBe(true)
    expect(++asked).toBeLessThanOrEqual(dataset.skills.length)
  }
  expect(asked).toBeGreaterThan(LIMIT)
})
test('the map is built in floors: every topic of a higher grade stands above every topic of a lower one', () => {
  for (const st of dataset.students) for (const goal of st.goals!) for (const correct of [true, false]) {
    let s = startSession(g, goal, st.statuses)
    while (currentSkill(s)) s = answer(g, s, currentSkill(s)!, correct)
    const { ids, place, floors } = mapOf(g, dataset.edges, s, [])
    const grade = (id: string) => g.grade(id)
    expect(floors.map((f) => f.grade)).toEqual([...new Set(ids.map(grade))].sort((a, b) => b - a))
    for (const id of ids) {
      const floor = floors.find((f) => f.grade === grade(id))!
      expect(place[id].y, `${st.id} ${goal} ${id}`).toBeGreaterThanOrEqual(floor.top)
      expect(place[id].y + NODE.height).toBeLessThanOrEqual(floor.bottom)
    }
    floors.slice(1).forEach((f, i) => expect(f.top).toBe(floors[i].bottom))
    for (const e of dataset.edges) if (place[e.from] && place[e.to]) expect(place[e.from].y).toBeGreaterThan(place[e.to].y)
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
test('chemistry and physics checks start with the goal and stay in its subject', () => {
  const goals = startGoals.filter((id) => skill(id).subject)
  expect(goals).toEqual(['g8-mole-and-molar-mass', 'g8-lenses-images', 'g10-projectile-motion'])
  for (const goal of goals) {
    const { queue } = startSession(g, goal, {})
    expect(queue[0], goal).toBe(goal)
    expect(queue.every((id) => skill(id).subject === skill(goal).subject), goal).toBe(true)
    expect(queue.length).toBeLessThanOrEqual(LIMIT)
    // What carries more of the graph is asked first, so a foundation never comes after what stands on it.
    const weight = queue.slice(1).map((id) => skill(id).dependents!)
    expect(weight, goal).toEqual([...weight].sort((x, y) => y - x))
  }
  expect(student('Это я').goals).toEqual(expect.arrayContaining(startGoals))
})
test('what lies under chemistry and physics and is not asked about is named with its grade', () => {
  const under = (id: string) => (skill(id).also ?? []).map((a) => `${a.title.ru}, ${a.grade}`)
  // Everything the goal itself relies on is asked about now, so the names are one step lower.
  expect(under('g8-mole-and-molar-mass')).toEqual([])
  expect(under('g7-atoms-molecules-and-elements')).toEqual(['Элементы, соединения и смеси, 7'])
  expect(under('g7-relative-formula-mass')).toEqual(['Составление формул по валентности, 7', 'Относительная атомная масса, 7'])
})
test('right answers in chemistry and physics agree with the formulas', () => {
  const right = (id: string) => {
    const q = dataset.questions.find((x) => x.skillId === id)!
    return [q, q.again!].map((v) => v.options[v.correct].ru)
  }
  const deg = Math.PI / 180
  expect(right('g7-relative-formula-mass')).toEqual([String(2 * 1 + 16), String(12 + 2 * 16)])
  expect(right('g8-mole-and-molar-mass')).toEqual([`${36 / 18} моль`, `${3 * 44} г`])
  expect(right('g8-lenses-images')).toEqual([`${Math.round(1 / (1 / 10 - 1 / 30))} см`, String(6 / 2)])
  expect(right('g9-motion-and-vectors')).toEqual([`${5 + 2} м/с`, `${Math.hypot(3, 4)} км`])
  expect(right('g10-accelerated-motion')).toEqual([`${2 * 4 ** 2 / 2} м`, `${(20 - 10) / 5} м/с²`])
  expect(right('g9-horizontal-projectile')[1]).toBe(`${Math.sqrt(2 * 20 / 10)} с`)
  expect(right('g10-gravitation')).toEqual([`Уменьшилась в ${2 ** 2} раза`, 'Увеличилась в 3 раза'])
  expect(right('g10-projectile-motion')).toEqual([`${30 ** 2 / (2 * 10)} м`, `${Math.round(20 * Math.sin(30 * deg))} м/с`])
})
test('links suggested by AI keep their mark', () => {
  // The maths part. Links of other subjects are counted apart: experts have confirmed none of them.
  const [maths, others] = [false, true].map((other) => dataset.edges.filter((e) => Boolean(skill(e.to).subject) === other))
  expect([maths.length, maths.filter((e) => e.proposed).length]).toEqual([100, 68])
  expect(others.map((e) => [e.from, e.to, e.proposed])).toEqual(expect.arrayContaining([
    ['g6-proportions', 'g8-mole-and-molar-mass', true],
    ['g6-proportions', 'g8-lenses-images', true],
    ['g8-trigonometric-ratios', 'g10-projectile-motion', true],
  ]))
  expect(others).toHaveLength(12)
  expect(others.every((e) => e.proposed)).toBe(true)
  const link = (from: string, to: string) => dataset.edges.find((e) => e.from === from && e.to === to)
  expect(link('g7-special-products', 'g7-factorization')?.proposed).toBe(true)
  expect(link('g7-special-products', 'g8-quadratic-trinomials')?.proposed).toBe(false)
})

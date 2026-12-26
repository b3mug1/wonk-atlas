import { expect, test } from 'vitest'
import { dataset } from '../data/dataset'
import { loadWhole } from '../data/wholeGraph'
import { waveFrom } from './domino'
import { fallen, fanOut, frameAll, frameWave, moveApart, project, REACH, rimOf, type Box } from './fan'

const wide = 1.7, narrow = 1.2
const roots = ['g6-add-rational-numbers', 'g8-square-roots', 'g5-fraction-meaning-and-types', 'g10-trig-equations-basic']

function inside(points: { x: number; y: number }[], box: Box, tag: string) {
  expect(Math.min(...points.map((p) => p.x)), tag).toBeGreaterThanOrEqual(box.left - 0.01)
  expect(Math.max(...points.map((p) => p.x)), tag).toBeLessThanOrEqual(box.right + 0.01)
  expect(Math.min(...points.map((p) => p.y)), tag).toBeGreaterThanOrEqual(box.top - 0.01)
  expect(Math.max(...points.map((p) => p.y)), tag).toBeLessThanOrEqual(box.bottom + 0.01)
}

test('the whole graph stands in rows, earlier grades in front, and no tile touches another', async () => {
  const { topics } = await loadWhole()
  const { spots, bands } = fanOut(topics, topics.map((_, i) => i), wide)
  expect(spots.size).toBe(topics.length)
  expect(bands.map((b) => b.grade)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  bands.slice(1).forEach((b, i) => expect(b.from).toBeGreaterThan(bands[i].to))
  const all = [...spots.values()]
  for (const a of all) for (const b of all) if (a !== b && Math.abs(a.z - b.z) < 1) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.99)
})
test('a wave is a fan: the first tile at the tip, and every row can reach the next one', async () => {
  const whole = await loadWhole()
  for (const id of roots) for (const angle of [wide, narrow]) {
    const root = whole.topics.findIndex((t) => t.id === `math/${id}`)
    const { order, step } = waveFrom(whole, root)
    const { spots, rows } = fanOut(whole.topics, order, angle, { root, step })
    expect(spots.size).toBe(order.length)
    expect(spots.get(root)).toMatchObject({ x: 0, row: 0 })
    const radius = new Map([...spots.values()].map((s) => [s.row, Math.hypot(s.x, s.z)]))
    for (let row = 1; row <= rows; row++) expect(radius.get(row)! - radius.get(row - 1)!, `${id} ${row}`).toBeLessThan(REACH)
    const rowsOf = (grade: number) => order.filter((i) => whole.topics[i].grade === grade).map((i) => spots.get(i)!.row)
    const grades = [...new Set(order.map((i) => whole.topics[i].grade))].sort((a, b) => a - b)
    grades.slice(1).forEach((grade, i) => expect(Math.max(...rowsOf(grades[i])), `${id} ${grade}`).toBeLessThan(Math.min(...rowsOf(grade))))
  }
})
test('topics of one subject stand together', async () => {
  const whole = await loadWhole()
  const root = whole.topics.findIndex((t) => t.id === 'math/g6-add-rational-numbers')
  const { order, step } = waveFrom(whole, root)
  const { spots } = fanOut(whole.topics, order, wide, { root, step })
  const turns = (grade: number, subject: string) => order.filter((i) => i !== root && whole.topics[i].grade === grade && whole.topics[i].subject === subject).map((i) => spots.get(i)!.turn)
  for (const grade of [9, 10, 11]) expect(Math.max(...turns(grade, 'physics'))).toBeLessThanOrEqual(Math.min(...turns(grade, 'math')))
})
test('the camera shows the whole wave and keeps the margins', async () => {
  const whole = await loadWhole()
  for (const s of dataset.skills) for (const [w, h, angle] of [[1006, 700, wide], [390, 400, narrow], [320, 300, narrow]]) {
    const root = whole.topics.findIndex((t) => t.id === `${s.subject ?? 'math'}/${s.id}`)
    expect(root, s.id).toBeGreaterThanOrEqual(0)
    const { order, step } = waveFrom(whole, root)
    const { spots } = fanOut(whole.topics, order, angle, { root, step })
    const box = { left: 40, top: 40, right: w - 20, bottom: h - 20 }
    const camera = frameAll([...spots.values()], box)
    inside([...spots.values()].flatMap(({ x, z }) => [0, REACH].map((y) => project(camera, x, y, z))), box, `${s.id} ${w}`)
  }
})
test('a fallen wave and the names above it stay inside the box', async () => {
  const whole = await loadWhole()
  for (const s of dataset.skills) for (const [w, h, angle] of [[1006, 700, wide], [390, 460, narrow], [320, 330, narrow]]) {
    const root = whole.topics.findIndex((t) => t.id === `${s.subject ?? 'math'}/${s.id}`)
    const { order, step } = waveFrom(whole, root)
    const fan = fanOut(whole.topics, order, angle, { root, step })
    const box = { left: 28, top: 84, right: w - 8, bottom: h - 12 }
    const camera = frameWave(fan, box)
    const lying = [...fan.spots.values()].flatMap((spot) => [-0.5, 0.5].map((side) => fallen(spot, REACH, side))).map(({ x, z }) => project(camera, x, 0, z))
    inside([...lying, ...rimOf(fan).map(({ x, up, z }) => project(camera, x, up, z))], box, `${s.id} ${w}`)
  }
})
test('names keep their order, stay inside and leave a gap between each other', () => {
  const wide = [55.3, 53.5, 74.9, 53.2, 59.2]
  for (const [screen, gap] of [[390, 12], [360, 12], [320, 4]]) {
    const names = moveApart([43, 109, 235, 299, 357], wide, 4, screen - 4)
    expect(names.gap, `${screen}`).toBeCloseTo(gap, 0)
    const left = names.at.map((x, i) => x - wide[i] / 2), right = names.at.map((x, i) => x + wide[i] / 2)
    expect(left[0]).toBeGreaterThanOrEqual(3.99)
    expect(right.at(-1)!).toBeLessThanOrEqual(screen - 3.99)
    for (let i = 1; i < wide.length; i++) expect(left[i] - right[i - 1]).toBeGreaterThanOrEqual(names.gap - 0.01)
  }
  expect(moveApart([50, 200], [40, 40], 0, 300).at).toEqual([50, 200])
})
test('a stage with no room left still gets a camera, so the page does not break', () => {
  const spots = [{ x: -2, z: -4 }, { x: 0, z: 0 }, { x: 2, z: -4 }]
  for (const box of [{ left: 34, top: 88, right: 376, bottom: 40 }, { left: 34, top: 88, right: 20, bottom: 400 }]) {
    const camera = frameAll(spots, box)
    expect(camera.scale).toBeGreaterThan(0)
    expect(Number.isFinite(project(camera, 0, 0, 0).x)).toBe(true)
  }
})

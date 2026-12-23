import { expect, test } from 'vitest'
import { dataset } from '../data/dataset'
import { loadWhole } from '../data/wholeGraph'
import { waveFrom } from './domino'
import { fanOut, frameAll, project, REACH } from './fan'

const wide = 1.7, narrow = 1.2
const roots = ['g6-add-rational-numbers', 'g8-square-roots', 'g5-fraction-meaning-and-types', 'g10-trig-equations-basic']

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
    for (const a of order) for (const b of order) {
      if (whole.topics[a].grade < whole.topics[b].grade) expect(spots.get(a)!.row).toBeLessThan(spots.get(b)!.row)
    }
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
    const root = whole.topics.findIndex((t) => t.id === `math/${s.id}`)
    const { order, step } = waveFrom(whole, root)
    const { spots } = fanOut(whole.topics, order, angle, { root, step })
    const box = { left: 40, top: 40, right: w - 20, bottom: h - 20 }
    const camera = frameAll([...spots.values()], box)
    for (const { x, z } of spots.values()) for (const y of [0, 2]) {
      const p = project(camera, x, y, z)
      expect(p.x).toBeGreaterThanOrEqual(box.left - 0.01)
      expect(p.x).toBeLessThanOrEqual(box.right + 0.01)
      expect(p.y).toBeGreaterThanOrEqual(box.top - 0.01)
      expect(p.y).toBeLessThanOrEqual(box.bottom + 0.01)
    }
  }
})

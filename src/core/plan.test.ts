import { expect, test } from 'vitest'
import { addDays, daysBetween, planOf } from './plan'

const steps = ['a', 'b', 'c']

test('days are counted over months, years and leap days', () => {
  expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
})
test('enough days: one step a day, the rest is free', () => {
  expect(planOf(steps, '2026-12-23', '2026-12-28')).toEqual({
    days: 5, dates: { a: '2026-12-23', b: '2026-12-24', c: '2026-12-25' }, late: [], perDay: 1,
  })
})
test('exactly enough days', () => {
  expect(planOf(steps, '2026-12-23', '2026-12-26')).toMatchObject({ days: 3, late: [], perDay: 1 })
})
test('too few days: says what does not fit and the pace that would', () => {
  expect(planOf(steps, '2026-12-23', '2026-12-25')).toEqual({
    days: 2, dates: { a: '2026-12-23', b: '2026-12-24' }, late: ['c'], perDay: 2,
  })
})
test('no days left', () => {
  for (const exam of ['2026-12-23', '2026-12-01']) {
    expect(planOf(steps, '2026-12-23', exam)).toEqual({ days: 0, dates: {}, late: steps, perDay: 0 })
  }
})

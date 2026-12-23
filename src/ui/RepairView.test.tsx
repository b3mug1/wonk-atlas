// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { wayUp } from '../core/map'
import { dataset } from '../data/dataset'
import { repairs, repairUi } from '../data/repairs'
import { tr, ui } from '../i18n'
import { useApp } from '../store'
import { App } from './App'

beforeEach(() => {
  useApp.getState().clearProgress()
  useApp.getState().setStudent('amir-8b')
  useApp.getState().setLang('ru')
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
})
afterEach(cleanup)

const click = (label: string) => {
  const button = screen.getAllByRole('button').find((b) =>
    b.textContent?.replace(/\s/g, '') === label.replace(/\s/g, ''))
  expect(button, `Button ${label}`).toBeTruthy()
  fireEvent.click(button!)
}
const start = () => click(repairUi.start.ru + ' →')

test.each(repairs)('$studentId returns to the same task after repairing a real graph foundation', (example) => {
  useApp.getState().setStudent(example.studentId)
  const before = structuredClone(dataset.students)
  const way = wayUp(example.foundationId, example.goalId, dataset.edges)
  expect(way.length).toBeGreaterThan(1)
  expect(dataset.students.find((s) => s.id === example.studentId)!.goals).toContain(example.goalId)
  render(<App />)
  start()
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toContain(tr(example.task.text, 'ru'))
  click(tr(example.task.options[0], 'ru'))
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.clue.ru)
  click(repairUi.checkFoundation.ru)
  click(tr(example.foundation.options[(example.foundation.correct + 1) % 3], 'ru'))
  expect(screen.getByRole('status').textContent).toContain(repairUi.hint.ru)
  click(tr(example.foundation.options[example.foundation.correct], 'ru'))
  click(repairUi.returnToTask.ru)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toContain(tr(example.task.text, 'ru'))
  click(ui.dontKnow.ru)
  expect(screen.getByRole('status').textContent).toContain(repairUi.hint.ru)
  click(tr(example.task.options[example.task.correct], 'ru'))
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.success.ru)
  expect(screen.getByRole('main').textContent).toContain(tr(example.solution, 'ru'))
  expect(dataset.students).toEqual(before)
  expect(useApp.getState().session).toBeNull()
  click(repairUi.route.ru)
  expect(useApp.getState().session?.goalId).toBe(example.goalId)
})

test('a first correct answer is acknowledged and language changes preserve the exercise', () => {
  render(<App />)
  start()
  click('x = 3')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.alreadyRight.ru)
  click('ҚАЗ')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.alreadyRight.kk)
  click(repairUi.checkFoundation.kk)
  click('−6x')
  click(repairUi.returnToTask.kk)
  click('x = 3')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.success.kk)
})

test('switching profiles starts that student’s example and leaving returns to topic selection', () => {
  render(<App />)
  start()
  click(ui.dontKnow.ru)
  click(repairUi.checkFoundation.ru)
  fireEvent.click(screen.getByRole('combobox', { name: ui.student.ru }))
  fireEvent.click(screen.getByRole('option', { name: /Данияр/ }))
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.task.ru)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toContain(tr(repairs[2].task.text, 'ru'))
  click(repairUi.home.ru)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(ui.pickTitle.ru)
  act(() => useApp.getState().setStudent('amir-8b'))
  start()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.task.ru)
})

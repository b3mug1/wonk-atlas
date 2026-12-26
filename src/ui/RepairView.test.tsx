// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { wayUp } from '../core/map'
import type { L10n } from '../core/types'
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
const clickOption = ({ label }: { label: L10n }) => click(tr(label, 'ru'))

test.each(repairs)('$studentId returns to the same task after repairing a real graph foundation', (example) => {
  useApp.getState().setStudent(example.studentId)
  const before = structuredClone(dataset.students)
  const way = wayUp(example.foundationId, example.goalId, dataset.edges)
  expect(way.length).toBeGreaterThan(1)
  expect(dataset.students.find((s) => s.id === example.studentId)!.goals).toContain(example.goalId)
  render(<App />)
  start()
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toContain(tr(example.task.text, 'ru'))
  const wrongTask = example.task.options.filter((option) => option.feedback !== null)
  const wrongFoundation = example.foundation.options.filter((option) => option.feedback !== null)
  expect(example.task.options.filter((option) => option.feedback === null)).toHaveLength(1)
  expect(example.foundation.options.filter((option) => option.feedback === null)).toHaveLength(1)
  expect(wrongTask).toHaveLength(2)
  expect(wrongFoundation).toHaveLength(2)
  clickOption(wrongTask[0])
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.clue.ru)
  expect(screen.getByRole('main').textContent).toContain(tr(wrongTask[0].feedback!, 'ru'))
  expect(screen.queryByRole('button', { name: repairUi.route.ru })).toBeNull()
  click(repairUi.checkFoundation.ru)
  for (const option of wrongFoundation) {
    clickOption(option)
    expect(screen.getByRole('status').textContent).toContain(tr(option.feedback!, 'ru'))
  }
  clickOption(example.foundation.options.find((option) => option.feedback === null)!)
  click(repairUi.returnToTask.ru)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toContain(tr(example.task.text, 'ru'))
  click(ui.dontKnow.ru)
  expect(screen.getByRole('status').textContent).toContain(repairUi.hint.ru)
  expect(screen.getByRole('status').textContent).toContain(tr(example.solution, 'ru'))
  for (const option of wrongTask) {
    clickOption(option)
    expect(screen.getByRole('status').textContent).toContain(tr(option.feedback!, 'ru'))
  }
  clickOption(example.task.options.find((option) => option.feedback === null)!)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.success.ru)
  expect(screen.getByRole('main').textContent).toContain(tr(example.solution, 'ru'))
  expect(dataset.students).toEqual(before)
  expect(useApp.getState().session).toBeNull()
  click(repairUi.route.ru)
  expect(useApp.getState().session?.goalId).toBe(example.goalId)
})

test.each(repairs)('$studentId explains the other wrong first answer in both languages', (example) => {
  useApp.getState().setStudent(example.studentId)
  render(<App />)
  start()
  const secondWrong = example.task.options.filter(({ feedback }) => feedback !== null)[1]
  clickOption(secondWrong)
  expect(screen.getByRole('main').textContent).toContain(tr(secondWrong.feedback!, 'ru'))
  click('ҚАЗ')
  expect(screen.getByRole('main').textContent).toContain(tr(secondWrong.feedback!, 'kk'))
})

test('a first correct answer is acknowledged and language changes preserve the exercise', () => {
  render(<App />)
  start()
  click('x = 3')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.alreadyRight.ru)
  expect(screen.getByText(repairUi.rightNext.ru)).toBeTruthy()
  click('ҚАЗ')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.alreadyRight.kk)
  click(repairUi.checkFoundation.kk)
  click('−6x')
  click(repairUi.returnToTask.kk)
  click('x = 3')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(repairUi.success.kk)
})

test('a correct first answer offers a direct path to the study route', () => {
  render(<App />)
  start()
  click('x = 3')
  expect(screen.queryByText(repairUi.intro.ru)).toBeNull()
  click(repairUi.route.ru)
  expect(useApp.getState().session?.goalId).toBe(repairs[0].goalId)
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

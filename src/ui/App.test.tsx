// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { tr } from '../i18n'
import { useApp } from '../store'
import { App } from './App'

beforeEach(() => {
  // Phone layout: the React Flow map needs a real browser and is checked there.
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  useApp.getState().reset()
  useApp.getState().setStudent('s1')
  useApp.getState().setLang('ru')
})
afterEach(cleanup)

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name: typeof name === 'string' ? tr({ ru: name, kk: name }, 'ru') : name }))
const steps = () => within(screen.getByRole('list', { name: /маршрут|бағытың/ })).getAllByRole('heading').map((h) => h.textContent)

test('student 1 goes from a goal to a route', () => {
  render(<App />)
  click(/^Квадратные уравнения/)
  expect(screen.getByText(/Вопрос 1/)).toBeTruthy()
  click(/^Не знаю/)
  expect(screen.getByText(/Вопрос 2/)).toBeTruthy()
  click('a² − 9')
  expect(steps()).toEqual(['Формулы сокращённого умножения', 'Разложение на множители', 'Квадратные уравнения'])
  expect(document.activeElement?.textContent).toBe('Твой маршрут')
  expect(screen.getByText(/По результатам короткой проверки/)).toBeTruthy()
})
test('the finished route scrolls into view', () => {
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  render(<App />)
  click(/^Квадратные уравнения/)
  click('(x + 2)(x + 3)')
  expect(focus.mock.lastCall?.[0]?.preventScroll).toBeFalsy()
  focus.mockRestore()
})
test('a topic nobody asked about is called unchecked, not unstudied', () => {
  render(<App />)
  click(/^Квадратные уравнения/)
  click('(x + 2)(x + 3)')
  click(/^Разложение на множители/)
  expect(screen.getByRole('button', { name: /^Формулы сокращённого умножения/ }).textContent).toContain('Не проверено')
})
test('keyboard focus is never lost', () => {
  render(<App />)
  expect(document.activeElement).toBe(document.body) // first load does not steal focus
  click(/^Квадратные уравнения/)
  click(/^Дискриминант/)
  expect(document.activeElement?.textContent).toContain('Дискриминант')
  click('Закрыть')
  expect(document.activeElement).not.toBe(document.body)
  click('Начать заново')
  expect(document.activeElement?.textContent).toBe('Что не получается?')
})
test('language switches in the middle of a check', () => {
  render(<App />)
  click(/^Квадратные уравнения/)
  click(/^Не знаю/)
  click('ҚАЗ')
  expect(screen.getByText(/Сұрақ 2/)).toBeTruthy()
  expect(document.documentElement.lang).toBe('kk')
})
test('the second click of a double click does not answer the next question', () => {
  render(<App />)
  click(/^Квадратные уравнения/)
  fireEvent.click(screen.getByRole('button', { name: /^Не знаю/ }), { detail: 1 })
  fireEvent.click(screen.getByRole('button', { name: /^Не знаю/ }), { detail: 2 })
  expect(useApp.getState().session!.asked).toEqual(['factor'])
})
test('all correct says there are no gaps', () => {
  render(<App />)
  click(/^Квадратные уравнения/)
  click('(x + 2)(x + 3)')
  expect(screen.getByText(/Пробелов не нашли/)).toBeTruthy()
})
test('unverified topics are listed apart from the steps', () => {
  render(<App />)
  click(/^Квадратные неравенства/)
  for (let i = 0; i < 5; i++) click(/^Не знаю/)
  const rest = within(screen.getByRole('list', { name: 'Стоит проверить' })).getAllByRole('listitem')
  expect(rest.length).toBeGreaterThan(0)
  rest.forEach((li) => expect(steps()).not.toContain(li.textContent))
})
test('a topic with nothing before it does not claim a check happened', () => {
  render(<App />)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'отрицат' } })
  click(/^Отрицательные числа/)
  expect(screen.getByText(/Это основа/)).toBeTruthy()
  expect(screen.queryByText(/По результатам/)).toBeNull()
  expect(screen.queryByText(/Пробелов не нашли/)).toBeNull()
})
test('broken data shows a readable error', () => {
  render(<App errors={['Нет вопроса для навыка sqrt']} />)
  expect(screen.getByRole('alert').textContent).toContain('sqrt')
})

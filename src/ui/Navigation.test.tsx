// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { goalPath, navigate, pageAt } from '../core/navigation'
import { useApp } from '../store'
import { App } from './App'

const goal = 'g8-solving-quadratic-equations'
beforeEach(() => {
  useApp.getState().clearProgress()
  useApp.getState().setStudent('amir-8b')
  useApp.getState().setLang('ru')
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => { cleanup(); history.replaceState(null, '', '/') })

test('a deep link restores the selected profile and topic without previous progress', () => {
  const path = goalPath('daniyar-6a', 'g6-proportion-word-problems')
  history.replaceState(null, '', path)
  render(<App />)
  expect(useApp.getState()).toMatchObject({ studentId: 'daniyar-6a', session: { goalId: 'g6-proportion-word-problems' } })
  expect(screen.getByRole('combobox', { name: 'Ученик' }).textContent).toContain('Данияр')
  expect(screen.getByText(/Вопрос 1/)).toBeTruthy()
  expect(location.pathname).toBe(path)
})

test('home and browser history retain the answers on the learning screen', async () => {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /^Решение квадратных уравнений/ }))
  expect(location.pathname).toBe(goalPath('amir-8b', goal))
  fireEvent.click(screen.getByRole('button', { name: /^Не знаю/ }))
  const saved = useApp.getState().session
  fireEvent.click(screen.getByRole('link', { name: 'На главную' }))
  expect(location.pathname).toBe('/')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Что не получается?')
  await act(async () => { history.back() })
  await waitFor(() => expect(location.pathname).toBe(goalPath('amir-8b', goal)))
  expect(useApp.getState().session).toBe(saved)
  expect(screen.getByText(/Вопрос 2/)).toBeTruthy()
  await act(async () => { history.forward() })
  await waitFor(() => expect(location.pathname).toBe('/'))
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Что не получается?')
})

test('repair and teacher report URLs reopen their screens', () => {
  history.replaceState(null, '', '/repair/aidana-10a')
  render(<App />)
  expect(screen.getByRole('heading', { level: 2, name: /Найди производную/ })).toBeTruthy()
  act(() => navigate(goalPath('amir-8b', goal, true)))
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Амир, 8 класс')
  expect(screen.getByRole('button', { name: 'Назад к маршруту' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Назад к маршруту' }))
  expect(location.pathname).toBe(goalPath('amir-8b', goal))
})

test('browser back to a repair URL restores its profile from This is me', async () => {
  history.replaceState(null, '', '/repair/amir-8b')
  render(<App />)
  fireEvent.click(screen.getByRole('link', { name: 'На главную' }))
  fireEvent.click(screen.getByRole('button', { name: 'Это я' }))
  expect(useApp.getState().studentId).toBe('me')
  await act(async () => { history.back() })
  await waitFor(() => expect(screen.getByRole('heading', { name: /Реши: x²/ })).toBeTruthy())
  expect(screen.getByRole('combobox', { name: 'Ученик' }).textContent).toContain('Амир')
})

test('student menu supports keyboard selection, Escape, and outside clicks', () => {
  history.replaceState(null, '', '/repair/amir-8b')
  render(<App />)
  const picker = screen.getByRole('combobox', { name: 'Ученик' })
  fireEvent.keyDown(picker, { key: 'ArrowDown' })
  expect(picker.getAttribute('aria-expanded')).toBe('true')
  fireEvent.keyDown(picker, { key: 'End' })
  fireEvent.keyDown(picker, { key: 'Enter' })
  expect(location.pathname).toBe('/repair/daniyar-6a')
  expect(picker.textContent).toContain('Данияр')
  expect(screen.queryByRole('listbox')).toBeNull()
  fireEvent.click(picker)
  fireEvent.keyDown(picker, { key: 'Escape' })
  expect(screen.queryByRole('listbox')).toBeNull()
  fireEvent.click(picker)
  fireEvent.pointerDown(document.body)
  expect(screen.queryByRole('listbox')).toBeNull()
})

test.each(['/nothing', '/learn/nobody/unknown', '/learn/amir-8b/unknown', '/repair/%ZZ', '/repair/me'])('unknown path %s offers a way home', (path) => {
  useApp.getState().setStudent('me')
  history.replaceState(null, '', path)
  render(<App />)
  expect(screen.getByRole('alert').textContent).toContain('Страница не найдена')
  expect(screen.getByRole('alert').querySelector('a')?.getAttribute('href')).toBe('/')
})

test('the short address of the domino opens the choice of a topic for the person at the screen', () => {
  history.replaceState(null, '', '/domino')
  render(<App />)
  expect(useApp.getState().studentId).toBe('me')
  expect(screen.getByRole('combobox', { name: 'Ученик' }).textContent).toContain('Это я')
  expect(screen.getByRole('heading', { name: 'Что не получается?' })).toBeTruthy()
})
test('route IDs are encoded and decoded without changing their meaning', () => {
  expect(pageAt(goalPath('student name', 'concept:math/topic'))).toEqual({ kind: 'learn', studentId: 'student name', goalId: 'concept:math/topic' })
})

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { currentSkill, route } from '../core/diagnosis'
import { dataset } from '../data/dataset'
import { topicsCount, tr } from '../i18n'
import { graph, skillOf, useApp } from '../store'
import { App } from './App'

const goal = 'g8-solving-quadratic-equations'
beforeEach(() => {
  useApp.getState().clearProgress()
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  useApp.getState().setLang('ru')
  useApp.getState().setStudent('amir-8b')
})
afterEach(() => { cleanup(); history.replaceState(null, '', '/') })

const open = (path: string) => { history.replaceState(null, '', path); return render(<App />) }
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const session = () => useApp.getState().session!
const unsure = () => { while (currentSkill(session())) click(/^Не знаю/) }
const right = () => {
  while (currentSkill(session())) {
    const q = dataset.questions.find((x) => x.skillId === currentSkill(session()))!
    click(tr(q.options[q.correct], 'ru'))
  }
}

test('the home page invites to find your own first tile', () => {
  open('/')
  expect(screen.getByText(/Одна тема из 6 класса держит 359 других/)).toBeTruthy()
  click('Найти свою')
  expect(location.pathname).toBe(`/domino/me/${goal}`)
  expect(screen.getByText(/Вопрос 1/)).toBeTruthy()
})
test('after the check the first tile falls, and the route starts from the same topic', async () => {
  open('/domino')
  unsure()
  const first = route(graph, session()).steps[0]
  const panel = screen.getByRole('complementary')
  expect(document.activeElement?.textContent).toBe('Твоя первая костяшка')
  expect(within(panel).getByRole('heading', { name: skillOf(first).title.ru })).toBeTruthy()
  expect(panel.textContent).toContain(topicsCount(skillOf(first).dependents!, 'ru'))
  expect(panel.textContent).toContain('Это не значит, что ты их не знаешь')
  // The whole graph loads on its own; then the panel says how much of the wave experts have confirmed.
  expect((await screen.findByText(/Эксперты подтвердили/)).textContent).toMatch(/Связей в волне: \d+\. Эксперты подтвердили \d+, остальные предложил ИИ/)
  expect(within(screen.getByRole('list', { name: 'По предметам' })).getByText('Физика')).toBeTruthy()
  click('Начать отсюда')
  expect(location.pathname).toBe(`/learn/me/${goal}`)
  expect(within(screen.getByRole('list', { name: 'Твой маршрут' })).getAllByRole('heading')[0].textContent).toBe(skillOf(first).title.ru)
})
test('right answers find a support instead of a gap', () => {
  open('/domino')
  right()
  expect(document.activeElement?.textContent).toBe('Твоя опора')
  expect(screen.getByRole('complementary').textContent).toContain('не доказывает')
})
test('the next person can start again with a clean page', () => {
  open('/domino')
  unsure()
  click('Пройти заново')
  expect(screen.getByText(/Вопрос 1/)).toBeTruthy()
  expect(session().asked).toEqual([])
})
test('a student with works can see the domino of their own first step', () => {
  open(`/learn/amir-8b/${goal}`)
  right()
  click('Показать эффект домино')
  expect(location.pathname).toBe(`/domino/amir-8b/${goal}`)
  expect(screen.getByRole('heading', { name: 'Формулы сокращённого умножения' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Пройти заново' })).toBeNull()
})
test('the person at the screen has no grade and no works, and no page pretends otherwise', () => {
  const { container } = open('/')
  click('Это я')
  expect(screen.getByText(/Работ здесь нет/)).toBeTruthy()
  expect(screen.queryByText(/2 минуты/)).toBeNull() // the worked example belongs to the three students
  expect(container.textContent).not.toMatch(/undefined|По работам/)
  click(/^Решение квадратных уравнений/)
  unsure()
  expect(container.textContent).not.toContain('undefined')
  click('Показать учителю')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Мой отчёт')
  expect(container.textContent).not.toMatch(/undefined|Подтверждено работами/)
})
test('the worked example is offered only for the students it exists for', () => {
  open('/repair/me')
  expect(screen.getByRole('alert').textContent).toContain('Страница не найдена')
  cleanup()
  open('/repair/amir-8b')
  fireEvent.click(screen.getByRole('combobox', { name: 'Ученик' }))
  expect(screen.getAllByRole('option')).toHaveLength(3)
})
test('Russian counts of topics agree with the number', () => {
  expect([1, 2, 5, 11, 21, 102, 359].map((n) => topicsCount(n, 'ru').replace('\u00a0', ' '))).toEqual(['1 тема', '2 темы', '5 тем', '11 тем', '21 тема', '102 темы', '359 тем'])
  expect(topicsCount(359, 'kk')).toBe('359\u00a0тақырып')
})

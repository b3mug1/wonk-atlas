// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { currentSkill } from '../core/diagnosis'
import { dataset } from '../data/dataset'
import { tr } from '../i18n'
import { mapOf } from '../core/map'
import { graph, useApp } from '../store'
import { App } from './App'

beforeEach(() => {
  useApp.getState().clearProgress()
  // Phone layout. How the map looks and moves is checked in a real browser.
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  useApp.getState().setLang('ru')
  useApp.getState().setStudent('amir-8b')
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  history.replaceState(null, '', '/')
})

const button = (name: string | RegExp) =>
  screen.getByRole('button', { name: typeof name === 'string' ? tr({ ru: name, kk: name }, 'ru') : name })
const click = (name: string | RegExp) => fireEvent.click(button(name))
const steps = () => within(screen.getByRole('list', { name: /маршрут/ })).getAllByRole('heading').map((h) => h.textContent)
const asking = () => currentSkill(useApp.getState().session!)
const answerRight = () => {
  const q = dataset.questions.find((x) => x.skillId === asking())!
  click(q.options[q.correct].ru)
}
const finishCheck = () => { while (asking()) answerRight() }

test('the first screen says what is confirmed and what is only assumed', () => {
  render(<App />)
  expect(screen.getByText(/подтверждено пробелов: 5/)).toBeTruthy()
  expect(screen.getByText(/Ещё 14 предполагает/)).toBeTruthy()
})
test('Amir goes from a goal to a route that starts with special products', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  expect(screen.getByText(/Вопрос 1/)).toBeTruthy()
  finishCheck()
  expect(steps()[0]).toBe('Формулы сокращённого умножения')
  expect(steps().at(-1)).toBe('Решение квадратных уравнений')
  expect(document.activeElement?.textContent).toBe('Твой маршрут')
  expect(screen.getByText(/потерялось удвоенное произведение/)).toBeTruthy()
  expect(screen.getAllByRole('link', { name: /Смотреть видео/ })[0].getAttribute('href')).toMatch(/^https:\/\/www\.youtube\.com\//)
})
test('an assumed topic is asked about, and the student is told why', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  expect(asking()).toBe('g6-rational-expressions')
  expect(screen.getByText(/Это пока предположение/)).toBeTruthy()
})
test('a repeat question opens the next step without waiting until tomorrow', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  finishCheck()
  click('Проверить себя')
  click('4x² + 20x + 25')
  expect(screen.getByRole('status').textContent).toContain('Следующий шаг: Разложение')
  expect(steps()[0]).toBe('Разложение выражений на множители')
  expect(button('Проверить себя')).toBeTruthy()
})
test('a failed repeat question does not scold and keeps the step', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  finishCheck()
  click('Проверить себя')
  click(/^Не знаю/)
  expect(screen.getByRole('status').textContent).toContain('Вопрос остался без ответа')
  expect(steps()[0]).toBe('Формулы сокращённого умножения')
  click('Проверить себя') // the other question this time
  expect(screen.getByRole('heading', { name: /\(a/ })).toBeTruthy()
})
test('language switches in the middle of a check', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  click(/^Не знаю/)
  click('ҚАЗ')
  expect(screen.getByText(/2-сұрақ/)).toBeTruthy()
  expect(document.documentElement.lang).toBe('kk')
})
test('the second click of a double click does not answer the next question', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  fireEvent.click(button(/^Не знаю/), { detail: 1 })
  fireEvent.click(button(/^Не знаю/), { detail: 2 })
  expect(useApp.getState().session!.asked).toHaveLength(1)
})
test('unverified topics are listed apart from the steps', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  for (let i = 0; i < 5; i++) click(/^Не знаю/)
  const rest = within(screen.getByRole('list', { name: 'Стоит проверить' })).getAllByRole('listitem')
  expect(rest.length).toBeGreaterThan(0)
  rest.forEach((li) => expect(steps()).not.toContain(li.textContent))
})
test('students have their own goals', () => {
  render(<App />)
  click(/^Данияр/)
  expect(button(/^Задачи на пропорции/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^Решение квадратных/ })).toBeNull()
})
test('keyboard focus is never lost', () => {
  render(<App />)
  expect(document.activeElement).toBe(document.body) // first load does not steal focus
  click(/^Решение квадратных уравнений/)
  button(/^Квадратный корень/).focus()
  click(/^Квадратный корень/)
  expect(document.activeElement?.textContent).toContain('Квадратный корень')
  click('Закрыть')
  expect(document.activeElement).not.toBe(document.body)
  click('Начать заново')
  expect(document.activeElement?.textContent).toBe('Что не получается?')
})
test('a phone shows the same map as a laptop', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  const map = document.querySelector<HTMLElement>('.map')!
  const { ids } = mapOf(graph, dataset.edges, useApp.getState().session!, [])
  expect(map.querySelectorAll('.node')).toHaveLength(ids.length)
  expect([...map.querySelectorAll('.floors b')].map((b) => b.textContent)).toEqual(['8', '7', '6', '5'])
})
test('a phone opens the map on the whole screen and explains a topic right there', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  const map = document.querySelector<HTMLElement>('.map')!
  expect(screen.queryByRole('button', { name: 'Двигать карточки' })).toBeNull()
  click('Открыть карту на весь экран')
  expect(map.className).toContain('full')
  expect(button('Двигать карточки').getAttribute('aria-pressed')).toBe('false')
  click(/^Квадратный корень/)
  expect(within(map).getByRole('heading', { name: 'Квадратный корень' })).toBeTruthy()
  expect(screen.getAllByRole('heading', { name: 'Квадратный корень' })).toHaveLength(1)
  fireEvent.keyDown(document.body, { key: 'Escape' })
  expect(map.className).not.toContain('full')
  expect(within(map).queryByRole('heading')).toBeNull()
  expect(screen.getByRole('heading', { name: 'Квадратный корень' })).toBeTruthy()
})
test('closing a topic on the whole-screen map returns the focus to its card', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  click('Открыть карту на весь экран')
  click(/^Квадратный корень/)
  click('Закрыть')
  expect(document.activeElement?.closest('.map')).toBeTruthy()
  expect(document.activeElement?.textContent).toContain('Квадратный корень')
})
test('the finished route scrolls into view', () => {
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  render(<App />)
  click(/^Решение квадратных уравнений/)
  finishCheck()
  expect(focus.mock.lastCall?.[0]?.preventScroll).toBeFalsy()
  focus.mockRestore()
})
test('broken data shows a readable error', () => {
  render(<App errors={['Нет вопроса для навыка sqrt']} />)
  expect(screen.getByRole('alert').textContent).toContain('sqrt')
})
test('the goal is not called reached while topics are left unchecked', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  finishCheck()
  while (useApp.getState().session!.statuses['g8-solving-quadratic-equations'] !== 'answered') {
    const step = useApp.getState()
    act(() => { step.startRepeat() })
    act(() => { step.finishRepeat(useApp.getState().repeating!, true) })
  }
  expect(screen.getByRole('status').textContent).not.toContain('Цель достигнута')
  click('Проверить ещё')
  finishCheck()
  expect(screen.getByRole('heading', { name: 'Учебный маршрут пройден' })).toBeTruthy()
})
test('the first screen draws the path known from works', () => {
  render(<App />)
  const path = within(screen.getByRole('list', { name: /^Путь к теме/ })).getAllByRole('listitem').map((li) => li.textContent)
  expect(path[0]).toContain('Формулы сокращённого умножения')
  expect(path.at(-1)).toContain('Решение квадратных уравнений')
  fireEvent.focus(button(/^Квадратный трёхчлен/))
  expect(within(screen.getByRole('list', { name: /^Путь к теме/ })).getAllByRole('listitem').at(-1)!.textContent).toContain('Квадратный трёхчлен')
})
test('the route marks links that have not been confirmed', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  finishCheck()
  const items = within(screen.getByRole('list', { name: 'Твой маршрут' })).getAllByRole('listitem')
  const step = (title: string) => items.find((li) => within(li).queryByRole('heading', { name: title }))!.textContent
  expect(step('Формулы сокращённого умножения')).toContain('Связь пока не подтверждена')
  expect(step('Квадратный трёхчлен')).not.toContain('Связь пока не подтверждена')
})
test('one right answer is shown as a right answer, not as a mastered topic', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  answerRight()
  expect(screen.getByText('Вычисления с рациональными числами: ответ верный')).toBeTruthy()
})
test('a passed step shows what came closer', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  finishCheck()
  click('Проверить себя')
  click('4x² + 20x + 25')
  const text = screen.getByRole('status').textContent
  expect(text).toContain('Ближе стало: Разложение выражений на множители, Квадратный трёхчлен')
  expect(text).toContain('До цели шагов: 4')
})
test('a topic explains its way to the goal', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  act(() => useApp.getState().select('g7-special-products'))
  const way = within(screen.getByRole('list', { name: 'Путь к цели' })).getAllByRole('listitem').map((li) => li.textContent)
  expect(way[0]).toContain('Формулы сокращённого умножения')
  expect(way.at(-1)).toContain('Решение квадратных уравнений')
})
test('the next topic is not named twice when nothing else came closer', () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  finishCheck()
  for (const passed of ['g7-special-products', 'g7-factorization']) {
    click('Проверить себя')
    act(() => useApp.getState().finishRepeat(passed, true))
  }
  const text = screen.getByRole('status').textContent!
  expect(text).toContain('Следующий шаг: Квадратный трёхчлен')
  expect(text).not.toContain('Ближе стало')
})
const toRoute = () => {
  render(<App />)
  click(/^Решение квадратных уравнений/)
  finishCheck()
}
const on = (day: string) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${day}T12:00:00`) })
const exam = (day: string) => fireEvent.change(screen.getByLabelText(/^Когда СОР/), { target: { value: day } })

test('the first step explains why it comes first', () => {
  toRoute()
  expect(screen.queryByRole('list', { name: 'Путь к цели' })).toBeNull()
  click('Почему начать отсюда?')
  const way = within(screen.getByRole('list', { name: 'Путь к цели' })).getAllByRole('listitem')
  expect(way[0].textContent).toContain('Формулы сокращённого умножения')
  click('Почему начать отсюда?')
  expect(screen.queryByRole('list', { name: 'Путь к цели' })).toBeNull()
})
test('steps get days until the test', () => {
  on('2026-12-23')
  toRoute()
  exam('2026-12-30')
  const items = within(screen.getByRole('list', { name: 'Твой маршрут' })).getAllByRole('listitem').map((li) => li.textContent)
  expect(items[0]).toContain('23 декабря')
  expect(items[4]).toContain('27 декабря')
  expect(screen.getByText(/Успеваешь/).textContent).toContain('2')
})
test('too few days are said openly', () => {
  on('2026-12-23')
  toRoute()
  exam('2026-12-26')
  expect(screen.getByText(/не успеть/).textContent).toMatch(/3.*5.*2/)
  const items = within(screen.getByRole('list', { name: 'Твой маршрут' })).getAllByRole('listitem').map((li) => li.textContent)
  expect(items[2]).toContain('25 декабря')
  expect(items[3]).toContain('Не помещается')
  exam('2026-12-23')
  expect(screen.getByText('Выбери день позже сегодняшнего')).toBeTruthy()
})
test('after a step passed today the plan starts tomorrow', () => {
  on('2026-12-23')
  toRoute()
  exam('2026-12-30')
  click('Проверить себя')
  click('4x² + 20x + 25')
  expect(within(screen.getByRole('list', { name: 'Твой маршрут' })).getAllByRole('listitem')[0].textContent).toContain('24 декабря')
})

test('tomorrow exam after a step passed today does not ask to pick a later date', () => {
  on('2026-12-23')
  toRoute()
  click('Проверить себя')
  click('4x² + 20x + 25')
  exam('2026-12-24')
  expect(screen.queryByText('Выбери день позже сегодняшнего')).toBeNull()
  expect(screen.getByText(/На сегодня шаг уже пройден, а СОР уже завтра/)).toBeTruthy()
})
test('the page for the teacher separates works from answers and can be copied', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { userAgent: navigator.userAgent, clipboard: { writeText }, share: undefined })
  toRoute()
  click('Показать учителю')
  expect(document.activeElement?.textContent).toContain('Амир')
  expect(within(screen.getByRole('main')).getByRole('img', { name: 'WONK' })).toBeTruthy()
  const works = screen.getByRole('list', { name: 'Подтверждено работами' }).textContent
  const answers = screen.getByRole('list', { name: 'Ответы и попытки' }).textContent
  expect(works).toContain('Формулы сокращённого умножения')
  expect(answers).toContain('Вычисления с рациональными числами')
  expect(works).not.toContain('Вычисления с рациональными числами')
  await act(async () => click('Поделиться'))
  expect(writeText.mock.lastCall![0]).toMatch(/^Амир, 8 класс\. Цель: Решение квадратных уравнений\. Отчёт: http\S+#report=\S+$/)
  expect(screen.getByRole('status').textContent).toBe('Ссылка скопирована')
  click('Назад к маршруту')
  expect(screen.getByRole('list', { name: 'Твой маршрут' })).toBeTruthy()
})
test('Kazakh dates do not depend on what the browser knows', () => {
  on('2026-12-23')
  toRoute()
  exam('2026-12-30')
  click('ҚАЗ')
  const spy = vi.spyOn(Date.prototype, 'toLocaleDateString')
  click('RU')
  click('ҚАЗ')
  expect(screen.getByText('23 желтоқсан')).toBeTruthy()
  expect(spy).not.toHaveBeenCalled()
  spy.mockRestore()
})

const openLink = (message: string) => act(() => {
  history.replaceState(null, '', new URL(message.match(/http\S+/)![0]).hash)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
})
test('unanswered repeats appear as skips in the teacher report and behind its link', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { userAgent: navigator.userAgent, clipboard: { writeText }, share: undefined })
  toRoute()
  for (let i = 0; i < 2; i++) {
    click('Проверить себя')
    click(/^Не знаю/)
  }
  expect(steps()[0]).toBe('Формулы сокращённого умножения')
  click('Показать учителю')
  const skipped = 'Формулы сокращённого умножения: без ответа'
  const answers = within(screen.getByRole('list', { name: 'Ответы и попытки' }))
  expect(answers.getAllByText(skipped)).toHaveLength(2)
  await act(async () => click('Поделиться'))
  openLink(writeText.mock.lastCall![0])
  expect(within(screen.getByRole('list', { name: 'Ответы и попытки' })).getAllByText(skipped)).toHaveLength(2)
})

test('a shared report opens for someone else and leaves their own progress alone', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { userAgent: navigator.userAgent, clipboard: { writeText }, share: undefined })
  on('2026-12-23')
  toRoute()
  exam('2026-12-30')
  click('Показать учителю')
  const lists = () => screen.getAllByRole('list').map((l) => l.textContent)
  const sent = lists()
  await act(async () => click('Поделиться'))
  cleanup()

  on('2026-12-26')
  act(() => {
    useApp.getState().clearProgress()
    useApp.getState().setStudent('daniyar-6a')
  })
  render(<App />)
  openLink(writeText.mock.lastCall![0])
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Амир, 8 класс')
  expect(lists()).toEqual(sent)
  expect(screen.getByText(/^23 декабря/).textContent).toContain('30 декабря')
  expect(screen.queryByRole('button', { name: 'Назад к маршруту' })).toBeNull()
  expect(screen.queryByRole('combobox')).toBeNull()
  expect(useApp.getState()).toMatchObject({ studentId: 'daniyar-6a', session: null, exams: { 'amir-8b': '2026-12-30' } })
  expect(screen.getByRole('link', { name: 'Открыть WONK Atlas' }).getAttribute('href')).toBe('/')
})
test('a damaged report link says so', () => {
  history.replaceState(null, '', '#report=1.amir')
  render(<App />)
  expect(screen.getByRole('alert').textContent).toContain('Ссылка на отчёт повреждена')
  expect(screen.getByRole('link', { name: 'Открыть WONK Atlas' })).toBeTruthy()
})

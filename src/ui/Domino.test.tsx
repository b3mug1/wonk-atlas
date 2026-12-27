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
  vi.stubGlobal('scrollTo', () => {})
  useApp.getState().setLang('ru')
  useApp.getState().setStudent('amir-8b')
})
afterEach(() => { cleanup(); history.replaceState(null, '', '/') })

const open = (path: string) => { history.replaceState(null, '', path); return render(<App />) }
const start = (topic = /Решение квадратных уравнений/) => { const page = open('/domino'); click(topic); return page }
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
  expect(location.pathname).toBe('/domino')
  expect(screen.getByRole('heading', { name: 'Что не получается?' })).toBeTruthy()
  // Tiles of six subjects stand on the stage, so the page says at once what it can ask about.
  expect(screen.getByText(/Темы с вопросами: математика — 50, физика — 8, химия — 3/)).toBeTruthy()
  click(/Решение квадратных уравнений/)
  expect(location.pathname).toBe(`/domino/me/${goal}`)
  expect(screen.getByText(/Вопрос 1/)).toBeTruthy()
})
test('text mode keeps the full result and the study route without a canvas', async () => {
  start(/Моль, молярная масса/)
  fireEvent.click(await screen.findByRole('button', { name: 'Без 3D' }))
  unsure()

  const diagram = screen.getByRole('region', { name: 'Схема домино' })
  expect(within(diagram).getByRole('heading', { name: 'Как это доходит до твоей темы' })).toBeTruthy()
  expect(within(diagram).getByRole('list', { name: 'По предметам' })).toBeTruthy()
  expect(screen.queryByRole('img', { name: /Весь граф WONK/ })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Запустить волну ещё раз' })).toBeNull()
  const count = screen.getByText('289 тем')
  expect(count.parentElement?.parentElement?.textContent).toContain('Всего — 599, подтверждено экспертами — 0, предложено ИИ — 599')
  click('Начать отсюда')
  expect(screen.getByRole('heading', { name: 'Твой маршрут' })).toBeTruthy()
})

test('the domino switches to text when WebGL cannot be initialized', async () => {
  const resizeObserver = globalThis.ResizeObserver
  globalThis.ResizeObserver = class {
    private readonly resize: ResizeObserverCallback
    constructor(resize: ResizeObserverCallback) { this.resize = resize }
    observe() { this.resize([], this) }
    unobserve() {}
    disconnect() {}
  }
  const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
  const height = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  try {
    open('/domino')
    expect(await screen.findByText(/3D недоступно/)).toBeTruthy()
    expect(context).toHaveBeenCalledWith('webgl2', expect.anything())
    expect(screen.getByRole('button', { name: 'Включить 3D' })).toBeTruthy()
    click(/Линзы и изображения/)
    expect(screen.getByText(/Вопрос 1/)).toBeTruthy()
  } finally {
    cleanup()
    context.mockRestore()
    height.mockRestore()
    width.mockRestore()
    globalThis.ResizeObserver = resizeObserver
  }
})

test('losing the 3D context keeps the current question open in text mode', async () => {
  start(/Линзы и изображения/)
  const canvas = await screen.findByRole('img', { name: /Весь граф WONK/ })
  fireEvent(canvas, new Event('webglcontextlost'))
  expect(screen.getByText(/3D недоступно/)).toBeTruthy()
  expect(screen.getByText(/Вопрос 1/)).toBeTruthy()
  expect(screen.getByRole('heading', { name: /Фокусное расстояние/ })).toBeTruthy()
})

test('the chemistry domino checks the chosen topic and its chemistry prerequisites', async () => {
  start(/Моль, молярная масса/)
  expect(location.pathname).toBe('/domino/me/g8-mole-and-molar-mass')
  const panel = screen.getByRole('complementary')
  expect(panel.textContent).toContain('Проверяем тему: Моль, молярная масса и количество вещества')
  click(/^Не знаю/)
  expect(panel.textContent).toContain('Проверяем тему: Атомы, молекулы и химические элементы')
  expect(panel.textContent).toContain('Химия, 7 класс')
  expect(panel.textContent).not.toContain('Это математика')
  click(/^Не знаю/)
  expect(panel.textContent).toContain('Проверяем тему: Относительная формульная масса')
  unsure()
  // The wave starts in chemistry and shows the way to the very topic that was picked.
  await screen.findByRole('heading', { name: 'Как это доходит до твоей темы' })
  const names = [...document.querySelectorAll('.way strong')].map((e) => e.textContent)
  expect(names).toEqual(['Атомы, молекулы и химические элементы', 'Моль, молярная масса и количество вещества'])
  expect(screen.getByText('Связь с предыдущей темой предложил ИИ')).toBeTruthy()
  click('Начать отсюда')
  const steps = within(screen.getByRole('list', { name: 'Твой маршрут' })).getAllByRole('listitem')
  expect(steps[0].textContent).toContain('Химия, 7 класс')
  expect(steps.every((step) => step.textContent?.includes('Химия'))).toBe(true)
  expect(panel.textContent).toContain('Пропорции (6 класс)')
  expect(steps.at(-1)!.textContent).toContain('Моль, молярная масса и количество вещества')
})
test('when only the goal answer is wrong, the first tile is the chemistry goal', () => {
  start(/Моль, молярная масса/)
  click(/^Не знаю/)
  right()
  expect(screen.getByRole('heading', { name: 'Твоя первая костяшка' })).toBeTruthy()
  expect(route(graph, session()).steps).toEqual(['g8-mole-and-molar-mass'])
  click('Начать отсюда')
  click('Проверить себя')
  expect(screen.getByRole('complementary').textContent).toContain('Проверяем тему: Моль, молярная масса и количество вещества')
})
test('a successful chemistry check still names the topics outside the check', () => {
  start(/Моль, молярная масса/)
  right()
  const panel = screen.getByRole('complementary')
  const unchecked = 'пока не проверяем: Элементы, соединения и смеси (7 класс); Составление формул по валентности (7 класс); Относительная атомная масса (7 класс)'
  expect(panel.textContent).toContain('В проверенных темах пробелов не нашли')
  expect(panel.textContent).toContain(unchecked)
  click('Начать отсюда')
  expect(screen.getByRole('heading', { name: 'В проверенных темах пробелов не нашли.' })).toBeTruthy()
  expect(screen.getByRole('complementary').textContent).toContain(unchecked)
  click('Показать учителю')
  expect(within(screen.getByRole('list', { name: 'Не проверено' })).getByText('Относительная атомная масса (7 класс)')).toBeTruthy()
  expect(within(screen.getByRole('list', { name: 'Не проверено' })).getByText('Пропорции (6 класс)')).toBeTruthy()
})
test('the page goes back to its top before the wave: on a phone the answers are below the stage', () => {
  // New browsers answer with a promise: it must not get into React as the end of an effect.
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => Promise.resolve() as never)
  start(/Моль, молярная масса/)
  while (currentSkill(session())) {
    expect(scroll).not.toHaveBeenCalled()
    click(/^Не знаю/)
  }
  expect(screen.getByRole('button', { name: 'Начать отсюда' })).toBeTruthy()
  expect(scroll).toHaveBeenCalledExactlyOnceWith({ top: 0 })
  click('Начать заново')
  expect(screen.getByRole('button', { name: 'Найти свою' })).toBeTruthy()
  scroll.mockRestore()
})
test('a wave of one topic speaks about one topic', () => {
  start(/Движение тела в гравитационном поле/)
  while (currentSkill(session())) {
    const q = dataset.questions.find((x) => x.skillId === currentSkill(session()))!
    if (q.skillId === 'g9-horizontal-projectile') click(/^Не знаю/)
    else click(tr(q.options[q.correct], 'ru'))
  }
  const text = screen.getByRole('complementary').textContent!
  expect(text).toContain('Тело, брошенное горизонтально')
  expect(text).toContain('Это не значит, что ты её не знаешь')
})
test('physics names every unchecked topic once', () => {
  start(/Движение тела в гравитационном поле/)
  expect(screen.getByRole('complementary').textContent).toContain('Физика, 10 класс')
  right()
  const text = screen.getByRole('complementary').textContent!
  expect(text.split('Равноускоренное движение (9 класс)')).toHaveLength(2)
})
test('after the check the first tile falls, and the route starts from the same topic', async () => {
  start()
  unsure()
  const first = route(graph, session()).steps[0]
  const panel = screen.getByRole('complementary')
  expect(document.activeElement?.textContent).toBe('Твоя первая костяшка')
  expect(within(panel).getByRole('heading', { name: skillOf(first).title.ru })).toBeTruthy()
  expect(panel.textContent).toContain(topicsCount(skillOf(first).dependents!, 'ru'))
  expect(panel.textContent).toContain('Это не значит, что ты их не знаешь')
  // The whole graph loads on its own; then the panel says how much of the wave experts have confirmed.
  expect((await screen.findByText(/Учтены все связи волны/)).textContent).toMatch(/Всего — \d+, подтверждено экспертами — \d+, предложено ИИ — \d+/)
  expect(within(screen.getByRole('list', { name: 'По предметам' })).getByText('Физика')).toBeTruthy()
  click('Начать отсюда')
  expect(location.pathname).toBe(`/learn/me/${goal}`)
  expect(within(screen.getByRole('list', { name: 'Твой маршрут' })).getAllByRole('heading')[0].textContent).toBe(skillOf(first).title.ru)
})
test('right answers find a support instead of a gap', () => {
  start()
  right()
  expect(document.activeElement?.textContent).toBe('Твоя опора')
  expect(screen.getByRole('complementary').textContent).toContain('не доказывает')
})
test('the next person can start again with a clean page', () => {
  start()
  unsure()
  click('Пройти заново')
  expect(location.pathname).toBe('/domino')
  click(/Линзы и изображения/)
  expect(screen.getByText(/Вопрос 1/)).toBeTruthy()
  expect(session().asked).toEqual([])
})

test('starting the route from domino skips steps already passed earlier', () => {
  useApp.setState({ studentId: 'me', passed: { me: ['g7-atoms-molecules-and-elements'] } })
  start(/Моль, молярная масса/)
  unsure()
  click('Начать отсюда')
  const items = within(screen.getByRole('list', { name: 'Твой маршрут' })).getAllByRole('heading').map((h) => h.textContent)
  expect(items).not.toContain('Атомы, молекулы и химические элементы')
  expect(items[0]).toBe('Относительная формульная масса')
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
test.each([
  [/Моль, молярная масса/, /количество вещества в 36\sг воды/, 'chemistry'],
  [/Линзы и изображения/, /Фокусное расстояние собирающей линзы/, 'physics'],
  [/Движение тела в гравитационном поле/, /Мяч бросили вертикально вверх/, 'physics'],
] as const)('the self profile opens a subject-specific question for %s', (topic, question, subject) => {
  open('/')
  click('Это я')
  click(topic)
  const panel = screen.getByRole('complementary')
  expect(within(panel).getByRole('heading', { name: question })).toBeTruthy()
  unsure()
  expect(session().asked.length).toBeGreaterThan(1)
  expect(session().asked.every((id) => skillOf(id).subject === subject)).toBe(true)
  expect(route(graph, session()).steps.every((id) => skillOf(id).subject === subject)).toBe(true)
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

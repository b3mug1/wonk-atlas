// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { L10n } from './core/types'
import { questions } from './data/questions'
import { repairs, repairUi } from './data/repairs'
import { aboutKk, evidence, studentTexts, whyKk } from './data/texts'
import { ui } from './i18n'
import { useApp } from './store'
import { App } from './ui/App'

// Правила: emle.kz (орфография, § 27, 43, 44; дефис, п. 3, 4, 7, 10). Термины: цели обучения из данных WONK.

/** Every Kazakh text written for the site; the titles of topics come from WONK and are left as they are. */
const own: string[] = [...Object.values(aboutKk), ...Object.values(whyKk)]
const collect = (value: unknown): void => {
  if (!value || typeof value !== 'object') return
  if (typeof (value as L10n).kk === 'string') own.push((value as L10n).kk)
  else Object.values(value).forEach(collect)
}
;[ui, repairs, repairUi, evidence, studentTexts].forEach(collect)
Object.values(questions).flat(2).forEach((t) => { if (typeof t !== 'string') own.push(t[1]) })

const letter = '[а-яёәғқңөұүһі]'
test.each([
  ['a class is written with a hyphen: 5-сынып', new RegExp('\\d сынып')],
  ['an ending after a number or a percent sign takes a hyphen: 5-ке, 15%-ын', new RegExp(`[\\d%₸]${letter}`, 'i')],
  ['an ending after an abbreviation takes a hyphen: БЖБ-да', new RegExp(`(БЖБ|ҰБТ|ЖИ)${letter}`)],
  ['an ending after a name in Latin letters takes a hyphen: Atlas-ты', /Atlas аш/],
  ['no ending stands outside the quotation marks', new RegExp(`»-?${letter}`, 'i')],
  ['no Latin letter hides inside a Kazakh word', new RegExp(`${letter}[a-z]|[a-z]${letter}`, 'i')],
  ['әртүрлі is one word', /әр түрлі/i],
  ['a hyphen is not used for a dash', / - /],
])('%s', (_, wrong) => {
  expect(own.length).toBeGreaterThan(300)
  expect(own.filter((t) => wrong.test(t))).toEqual([])
})

test.each([
  [/үлкейту/i, 'ұлғаю'],
  [/толық квадратын ажырат/i, 'толық квадратын бөліп ал'],
  [/таңба тұрақтылы/i, 'таңбатұрақтылық'],
  [/ жұптығын/i, 'жұптылығын'],
  [/графигін жылжыт|бірлікке \S+ жылжыту/i, 'көшіру'],
  [/(^|[.:] )Себебі /, 'Қиындықтың себебі: «себебі» в начале фразы читается как «потому что»'],
])('the school term is used instead of %s: %s', (wrong) => {
  expect(own.filter((t) => wrong.test(t))).toEqual([])
})

beforeEach(() => {
  useApp.getState().clearProgress()
  // Phone layout. How the map looks and moves is checked in a real browser.
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  useApp.getState().setLang('kk')
  useApp.getState().setStudent('amir-8b')
})
afterEach(() => {
  cleanup()
  useApp.getState().setLang('ru')
  history.replaceState(null, '', '/')
})
const text = () => document.body.textContent!

test('numbers stand where Kazakh puts them on every screen', () => {
  render(<App />)
  const seen = [text()]
  fireEvent.click(screen.getByRole('button', { name: /^Квадрат теңдеулерді шешу/ }))
  expect(screen.getByText(/^1-сұрақ, /)).toBeTruthy()
  seen.push(text())
  while (screen.queryByRole('button', { name: /^Білмеймін/ })) fireEvent.click(screen.getByRole('button', { name: /^Білмеймін/ }))
  // On the map the word stands under a large number, so the hyphen stays with the number.
  expect([...document.querySelectorAll('.floors b')].map((b) => b.textContent)).toContain('8-')
  seen.push(text())
  fireEvent.click(screen.getByRole('button', { name: 'Мұғалімге көрсету' }))
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Әмір, 8-сынып')
  seen.push(text())
  expect(seen.join(' ')).toMatch(/\d-сынып/)
  seen.forEach((s) => expect(s).not.toMatch(/\d сынып|Сұрақ \d|undefined|[{}]/))
})

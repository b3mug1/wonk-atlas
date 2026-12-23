import { expect, test } from 'vitest'
import { tr, ui } from './i18n'

test('every ui string has both languages', () => {
  const bad = Object.entries(ui).filter(([, v]) => !v.ru.trim() || !v.kk.trim())
  expect(bad).toEqual([])
})
test('tr picks the language', () => {
  expect(tr(ui.dontKnow, 'ru')).toBe('Не знаю')
  expect(tr(ui.dontKnow, 'kk')).not.toBe('Не знаю')
})

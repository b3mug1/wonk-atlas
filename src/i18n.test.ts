import { expect, test } from 'vitest'
import { tr, ui } from './i18n'

test('every ui string has both languages', () => {
  const bad = Object.entries(ui).filter(([, v]) => !v.ru.trim() || !v.kk.trim())
  expect(bad).toEqual([])
})
test('formulas break only before an equals sign', () => {
  const text = 'Реши: x² − 5x + 6 = 0, если x > 1 — да'
  expect(tr({ ru: text, kk: text }, 'ru')).toBe(
    'Реши: x²\u00a0−\u00a05x\u00a0+\u00a06 =\u00a00, если x\u00a0>\u00a01 — да')
})
test('tr picks the language', () => {
  expect(tr(ui.dontKnow, 'ru')).toBe('Не знаю')
  expect(tr(ui.dontKnow, 'kk')).not.toBe('Не знаю')
})

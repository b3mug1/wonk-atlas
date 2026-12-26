// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { MathText } from './MathText'

afterEach(cleanup)

test.each([
  ['Запиши 11/4 смешанным числом', 1],
  ['2 3/4', 1],
  ['[−π/2; π/2]', 2],
  ['3π/4?', 1],
  ['3/4-ке бөл', 1],
  ['5/(x − 2)', 0],
  ['60 км/ч', 0],
])('%s has %i fractions and keeps its text', (text, count) => {
  const { container } = render(<MathText>{text}</MathText>)
  expect(container.querySelectorAll('.frac')).toHaveLength(count)
  expect(container.textContent).toBe(text)
})

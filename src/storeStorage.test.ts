// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { atlasStorage, type SavedState } from './storeStorage'

function tab(): Storage {
  const values = new Map<string, string>()
  return {
    get length() { return values.size },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value) },
    removeItem: (key) => { values.delete(key) },
    clear: () => values.clear(),
  }
}

test('a second tab cannot replace an active check or overwrite progress by switching language', async () => {
  const shared = tab()
  const firstTab = tab()
  const a = atlasStorage(shared, firstTab)
  const b = atlasStorage(shared, tab())
  const name = 'wonk-atlas'
  const first = (await a.getItem(name))!.state
  const goalId = 'g8-solving-quadratic-equations'
  const sharedState: SavedState = {
    ...first, lang: 'ru', studentId: 'me',
    passed: { me: ['g7-power-properties'] }, lastPassed: { me: '2026-12-26' },
    goalId, session: { goalId, statuses: {}, queue: ['g6-linear-equations'], asked: ['g7-power-properties'] },
  }
  a.setItem(name, { version: 1, state: sharedState })
  const stale = (await b.getItem(name))!.state
  a.setItem(name, { version: 1, state: { ...sharedState, passed: { me: ['g7-power-properties', 'g7-polynomials'] } } })
  b.setItem(name, { version: 1, state: { ...stale, lang: 'kk', studentId: 'amir-8b' } })

  const reloaded = (await atlasStorage(shared, firstTab).getItem(name))!.state
  expect(reloaded).toMatchObject({
    lang: 'kk', studentId: 'me', goalId, session: sharedState.session,
    passed: { me: ['g7-power-properties', 'g7-polynomials'] },
  })
  expect((await b.getItem(name))!.state).toMatchObject({ studentId: 'amir-8b', session: null })
})

test('independent step completions accumulate and a reset overrides legacy progress for that profile', async () => {
  const shared = tab()
  const name = 'wonk-atlas'
  shared.setItem(name, JSON.stringify({ version: 1, state: { passed: { me: ['old'], 'amir-8b': ['keep'] } } }))
  const a = atlasStorage(shared, tab())
  const b = atlasStorage(shared, tab())
  const first = (await a.getItem(name))!.state
  const second = (await b.getItem(name))!.state
  a.setItem(name, { version: 1, state: { ...first, passed: { ...first.passed, me: ['old', 'first'] } } })
  b.setItem(name, { version: 1, state: { ...second, passed: { ...second.passed, me: ['old', 'second'] } } })
  expect((await atlasStorage(shared, tab()).getItem(name))!.state.passed.me).toEqual(['old', 'first', 'second'])

  a.setItem(name, { version: 1, state: { ...first, passed: { 'amir-8b': ['keep'] } } })
  expect((await b.getItem(name))!.state.passed).toEqual({ 'amir-8b': ['keep'] })
})

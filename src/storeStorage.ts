import type { PersistStorage, StorageValue } from 'zustand/middleware'
import type { Session } from './core/diagnosis'
import type { Lang } from './core/types'

interface SharedState {
  lang?: Lang
  studentId?: string
  passed: Record<string, string[]>
  exams: Record<string, string>
  lastPassed: Record<string, string>
}

export type SavedState = SharedState & {
  goalId: string | null
  session: Session | null
  drafts: Record<string, Session>
  moved: Record<string, { x: number; y: number }>
}

function savedIn(storage: Storage, name: string): StorageValue<Partial<SavedState>> | null {
  try {
    const raw = storage.getItem(name)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function sharedFields(state?: Partial<SavedState>): SharedState {
  return {
    lang: state?.lang, studentId: state?.studentId,
    passed: state?.passed ?? {}, exams: state?.exams ?? {}, lastPassed: state?.lastPassed ?? {},
  }
}

function keysWith(storage: Storage, prefix: string): string[] {
  return Array.from({ length: storage.length }, (_, index) => storage.key(index))
    .filter((key): key is string => key !== null && key.startsWith(prefix))
}

function readShared(storage: Storage, name: string, legacy?: Partial<SavedState>): SharedState {
  const shared = sharedFields(legacy)
  const prefix = `${name}:`
  const steps = new Map(Object.entries(shared.passed).map(([id, passed]) => [id, new Set(passed)]))
  const dates = { exam: { ...shared.exams }, last: { ...shared.lastPassed } }
  for (const key of keysWith(storage, prefix)) {
    const [field, id, skillId] = key.slice(prefix.length).split(':')
    const value = storage.getItem(key)
    if (value === null) continue
    if (field === 'lang') shared.lang = value === 'kk' ? 'kk' : 'ru'
    if (field === 'student') shared.studentId = value
    if (field === 'exam' || field === 'last') {
      if (value) dates[field][id] = value
      else delete dates[field][id]
    }
    if (field === 'step' && id && skillId) {
      const own = steps.get(id) ?? new Set<string>()
      if (value === '1') own.add(skillId)
      else own.delete(skillId)
      steps.set(id, own)
    }
  }
  shared.passed = Object.fromEntries([...steps].filter(([, own]) => own.size > 0).map(([id, own]) => [id, [...own]]))
  shared.exams = dates.exam
  shared.lastPassed = dates.last
  return shared
}

/** Shared updates write only the fields that changed; active checks and map positions belong to the tab. */
export function atlasStorage(sharedStorage: Storage, tabStorage: Storage): PersistStorage<SavedState> {
  let previous = sharedFields()
  return {
    getItem(name) {
      const legacy = savedIn(sharedStorage, name)
      const localTab = savedIn(tabStorage, name)
      const state = localTab?.state ?? legacy?.state
      const shared = readShared(sharedStorage, name, legacy?.state)
      previous = { ...shared, studentId: state?.studentId ?? shared.studentId }
      return {
        version: localTab?.version ?? legacy?.version ?? 1,
        state: {
          ...previous,
          goalId: state?.goalId ?? null, session: state?.session ?? null, drafts: state?.drafts ?? {}, moved: state?.moved ?? {},
        },
      }
    },
    setItem(name, { state, version }) {
      const { studentId, goalId, session, drafts, moved } = state
      tabStorage.setItem(name, JSON.stringify({ version, state: { studentId, goalId, session, drafts, moved } }))
      const put = (key: string, value: string) => sharedStorage.setItem(`${name}:${key}`, value)
      if (state.lang !== previous.lang) put('lang', state.lang ?? 'ru')
      if (studentId !== previous.studentId) put('student', studentId ?? '')
      for (const [key, before, after] of [
        ['exam', previous.exams, state.exams],
        ['last', previous.lastPassed, state.lastPassed],
      ] as const) {
        for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
          if (before[id] !== after[id]) put(`${key}:${id}`, after[id] ?? '')
        }
      }
      for (const id of new Set([...Object.keys(previous.passed), ...Object.keys(state.passed)])) {
        const after = state.passed[id]
        const before = previous.passed[id]
        if (before === after) continue
        // A profile reset also clears steps saved by a different tab since this one was opened.
        const removed = after ? before : readShared(sharedStorage, name, savedIn(sharedStorage, name)?.state).passed[id]
        for (const skillId of removed ?? []) if (!after?.includes(skillId)) put(`step:${id}:${skillId}`, '0')
        for (const skillId of after ?? []) if (!before?.includes(skillId)) put(`step:${id}:${skillId}`, '1')
      }
      previous = sharedFields(state)
    },
    removeItem(name) {
      tabStorage.removeItem(name)
      sharedStorage.removeItem(name)
      for (const key of keysWith(sharedStorage, `${name}:`)) sharedStorage.removeItem(key)
      previous = sharedFields()
    },
  }
}

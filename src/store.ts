import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { answer, checkMore, completeStep, route, startSession, type Session } from './core/diagnosis'
import { buildGraph } from './core/graph'
import type { Lang, Status } from './core/types'
import { dataset } from './data/dataset'

export const graph = buildGraph(dataset)
/** A direct link that only AI has suggested so far. */
export const isProposed = (from: string, to?: string) =>
  dataset.edges.some((e) => e.from === from && e.to === to && e.proposed)
export const skillOf = (id: string) => dataset.skills.find((s) => s.id === id)!

interface AppState {
  lang: Lang
  studentId: string
  goalId: string | null
  session: Session | null
  expanded: string[]
  selected: string | null
  /** The step being checked again after revision. */
  repeating: string | null
  /** Failed repeats so far: picks which of the two questions comes next. */
  repeats: number
  outcome: { skillId: string; passed: boolean } | null
  /** Topics passed with a repeat question, per student. Kept in this browser. */
  passed: Record<string, string[]>
  setLang(lang: Lang): void
  setStudent(id: string): void
  pickGoal(id: string): void
  answer(skillId: string, correct: boolean): void
  checkMore(): void
  clearProgress(): void
  startRepeat(): void
  finishRepeat(skillId: string, passed: boolean): void
  /** Highlights a topic and its way to the goal; the same topic again clears it. */
  select(id: string | null): void
  /** Shows or hides the foundations of a topic on the map. */
  unfold(id: string): void
  reset(): void
}

const fresh = { expanded: [], selected: null, repeating: null, repeats: 0, outcome: null }
export const profileOf = (studentId: string, passed: AppState['passed']) => ({
  ...dataset.students.find((s) => s.id === studentId)!.statuses,
  ...Object.fromEntries((passed[studentId] ?? []).map((id) => [id, 'answered' as const])),
})
const begin = (goalId: string, studentId: string, passed: AppState['passed']) => ({
  ...fresh,
  goalId,
  session: startSession(graph, goalId, profileOf(studentId, passed)),
})

/** Only works make a topic mastered. Older versions also saved right answers that way. */
const honest = (statuses: Record<string, Status>, studentId: string) => {
  const works = profileOf(studentId, {})
  return Object.fromEntries(Object.entries(statuses).map(([id, status]) =>
    [id, status === 'mastered' && works[id] !== 'mastered' ? 'answered' : status])) as Record<string, Status>
}

export const useApp = create<AppState>()(persist((set) => ({
  lang: 'ru',
  studentId: dataset.students[0]?.id ?? '',
  goalId: null,
  session: null,
  passed: {},
  ...fresh,
  setLang: (lang) => set({ lang }),
  setStudent: (studentId) => set({ studentId, goalId: null, session: null, ...fresh }),
  pickGoal: (goalId) => set((s) => begin(goalId, s.studentId, s.passed)),
  answer: (skillId, correct) =>
    set((s) => (s.session ? { session: answer(graph, s.session, skillId, correct), selected: null } : s)),
  checkMore: () => set((s) => (s.session ? { session: checkMore(s.session), outcome: null, selected: null } : s)),
  clearProgress: () => set({ goalId: null, session: null, passed: {}, ...fresh }),
  startRepeat: () =>
    set((s) => (s.session ? { repeating: route(graph, s.session).steps[0] ?? null, outcome: null, selected: null } : s)),
  finishRepeat: (skillId, passed) =>
    set((s) => {
      if (!s.session || s.repeating !== skillId) return s
      return {
        session: completeStep(graph, s.session, skillId, passed),
        repeating: null,
        repeats: passed ? 0 : s.repeats + 1,
        outcome: { skillId, passed },
        passed: passed
          ? { ...s.passed, [s.studentId]: [...new Set([...(s.passed[s.studentId] ?? []), skillId])] }
          : s.passed,
      }
    }),
  select: (id) => set((s) => ({ selected: id === s.selected ? null : id })),
  unfold: (id) =>
    set((s) => ({ expanded: s.expanded.includes(id) ? s.expanded.filter((e) => e !== id) : [...s.expanded, id] })),
  reset: () => set({ goalId: null, session: null, ...fresh }),
}), {
  name: 'wonk-atlas',
  version: 1,
  partialize: ({ lang, studentId, goalId, session, passed }) => ({ lang, studentId, goalId, session, passed }),
  // Topics can change between releases: a saved check that no longer fits is dropped.
  merge: (saved, now) => {
    const s = saved as Partial<AppState> | undefined
    if (!s) return now
    const known = (ids: string[]) => ids.every((id) => skillOf(id))
    const student = dataset.students.some((x) => x.id === s.studentId)
    const check = s.session
    const fits = student && check && check.goalId === s.goalId && known([check.goalId, ...check.queue, ...check.asked])
    return {
      ...now,
      lang: s.lang === 'kk' ? 'kk' : 'ru',
      studentId: student ? s.studentId! : now.studentId,
      passed: s.passed ?? {},
      ...(fits ? { session: { ...check, statuses: honest(check.statuses, s.studentId!) }, goalId: check.goalId } : {}),
    }
  },
}))

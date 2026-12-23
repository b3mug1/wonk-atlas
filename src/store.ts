import { create } from 'zustand'
import { answer, startSession, type Session } from './core/diagnosis'
import { buildGraph } from './core/graph'
import type { Lang } from './core/types'
import { dataset } from './data/dataset'

export const graph = buildGraph(dataset)
export const skillOf = (id: string) => dataset.skills.find((s) => s.id === id)!

interface AppState {
  lang: Lang
  studentId: string
  goalId: string | null
  session: Session | null
  expanded: string[]
  selected: string | null
  setLang(lang: Lang): void
  setStudent(id: string): void
  pickGoal(id: string): void
  answer(skillId: string, correct: boolean): void
  /** Opens a topic on the map; the same topic again closes it. */
  select(id: string | null): void
  reset(): void
}

const fresh = { expanded: [], selected: null }
const begin = (goalId: string, studentId: string) => ({
  ...fresh,
  goalId,
  session: startSession(graph, goalId, dataset.students.find((s) => s.id === studentId)!.statuses),
})

export const useApp = create<AppState>()((set) => ({
  lang: 'ru',
  studentId: dataset.students[0]?.id ?? '',
  goalId: null,
  session: null,
  ...fresh,
  setLang: (lang) => set({ lang }),
  setStudent: (studentId) => set((s) => ({ studentId, ...(s.goalId ? begin(s.goalId, studentId) : fresh) })),
  pickGoal: (goalId) => set((s) => begin(goalId, s.studentId)),
  answer: (skillId, correct) =>
    set((s) => (s.session ? { session: answer(graph, s.session, skillId, correct), selected: null } : s)),
  select: (id) =>
    set((s) => {
      if (id === null) return { selected: null }
      if (id === s.selected) return { selected: null, expanded: s.expanded.filter((e) => e !== id) }
      return { selected: id, expanded: [...new Set([...s.expanded, id])] }
    }),
  reset: () => set({ goalId: null, session: null, ...fresh }),
}))

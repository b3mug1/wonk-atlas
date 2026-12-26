import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { answer, checkMore, completeStep, route, startSession, statusOf, type Response, type Session } from './core/diagnosis'
import { addDays, planOf, today } from './core/plan'
import { buildGraph, subjectPrereqs } from './core/graph'
import type { Lang, Status } from './core/types'
import { dataset } from './data/dataset'
import { repairs } from './data/repairs'
import { dominoPath, goalPath, navigate, pageAt, repairPath, SELF } from './core/navigation'
import { atlasStorage } from './storeStorage'

export const graph = buildGraph(dataset)
/** A direct link that only AI has suggested so far. */
export const isProposed = (from: string, to?: string) =>
  dataset.edges.some((e) => e.from === from && e.to === to && e.proposed)
/** The worked example exists only for some students. */
export const hasRepair = (studentId: string) => repairs.some((r) => r.studentId === studentId)
export const skillOf = (id: string) => dataset.skills.find((s) => s.id === id)!
/** Additional prerequisites that are outside the subject check. */
export const uncheckedUnder = (goalId: string) => {
  const subject = graph.subject(goalId)
  if (subject === 'math') return []
  const own = new Set([goalId])
  for (const id of own) subjectPrereqs(graph, id).forEach((p) => own.add(p))
  const outside = [...own].flatMap((id) => graph.prereqs(id).filter((p) => graph.subject(p) !== subject))
  const all = [
    ...[...own].flatMap((id) => skillOf(id).also ?? []),
    ...outside.flatMap((id) => {
      const { title, grade } = skillOf(id)
      return grade === undefined ? [] : [{ title, grade }]
    }),
  ]
  return all.filter((a, i) => all.findIndex((b) => b.title.ru === a.title.ru && b.grade === a.grade) === i)
}

export interface Shift { x: number; y: number }

interface AppState {
  lang: Lang
  studentId: string
  goalId: string | null
  session: Session | null
  /** Unfinished or previous checks kept per student and goal for this tab. */
  drafts: Record<string, Session>
  expanded: string[]
  selected: string | null
  /** The step being checked again after revision. */
  repeating: string | null
  /** Failed repeats so far: picks which of the two questions comes next. */
  repeats: number
  outcome: { skillId: string; passed: Response } | null
  /** Topics passed with a repeat question, per student. Kept in this browser. */
  passed: Record<string, string[]>
  /** The day of the test, per student. */
  exams: Record<string, string>
  /** The last day a step was passed, per student, for suggested study dates. */
  lastPassed: Record<string, string>
  /** The way from the first step is explained and highlighted. */
  explaining: boolean
  report: boolean
  /** How far the student has dragged cards from their places on the map. */
  moved: Record<string, Shift>
  move(id: string, by: Shift): void
  putBack(): void
  setExam(day: string): void
  explain(): void
  showReport(show: boolean): void
  setLang(lang: Lang): void
  setStudent(id: string): void
  pickGoal(id: string): void
  /** A clean check of the person at the screen, for the domino. */
  playDomino(goalId: string): void
  openRouteFromDomino(): void
  restoreRoute(studentId: string, goalId?: string): void
  answer(skillId: string, correct: Response): void
  checkMore(): void
  clearProgress(): void
  startRepeat(): void
  finishRepeat(skillId: string, passed: Response): void
  /** Highlights a topic and its way to the goal; the same topic again clears it. */
  select(id: string | null): void
  /** Shows or hides the foundations of a topic on the map. */
  unfold(id: string): void
  reset(): void
}

const fresh = { moved: {}, expanded: [], selected: null, repeating: null, repeats: 0, outcome: null, explaining: false, report: false }
export const profileOf = (studentId: string, passed: AppState['passed']) => ({
  ...dataset.students.find((s) => s.id === studentId)!.statuses,
  ...Object.fromEntries((passed[studentId] ?? []).map((id) => [id, 'answered' as const])),
})
const begin = (goalId: string, studentId: string, passed: AppState['passed']) => ({
  ...fresh,
  goalId,
  session: startSession(graph, goalId, profileOf(studentId, passed)),
})

/** The first study day still ahead: tomorrow when a step has been passed today. */
export const planStart = (s: Pick<AppState, 'studentId' | 'lastPassed'>) =>
  s.lastPassed[s.studentId] === today() ? addDays(today(), 1) : today()

/** The day-by-day plan, once the student has named the day of the test. */
export function planFor(s: Pick<AppState, 'studentId' | 'exams' | 'lastPassed'>, steps: string[]) {
  const exam = s.exams[s.studentId]
  if (!exam || steps.length === 0) return null
  return planOf(steps, planStart(s), exam)
}

/** Only works make a topic mastered. Older versions also saved right answers that way. */
const honest = (statuses: Record<string, Status>, studentId: string) => {
  const works = profileOf(studentId, {})
  return Object.fromEntries(Object.entries(statuses).map(([id, status]) =>
    [id, status === 'mastered' && works[id] !== 'mastered' ? 'answered' : status])) as Record<string, Status>
}

const realShifts = (moved: AppState['moved'] = {}) =>
  Object.fromEntries(Object.entries(moved).filter(([, by]) => Number.isFinite(by?.x) && Number.isFinite(by?.y)))

function browserStorage() {
  try {
    return atlasStorage(localStorage, sessionStorage)
  } catch {
    return undefined
  }
}

/** Bring saved checks that mixed subjects into line with the current question selection. */
function restoreCheck(check: Session, studentId: string): Session {
  const session = { ...check, statuses: honest(check.statuses, studentId) }
  const { goalId } = session
  const subject = graph.subject(goalId)
  if (subject === 'math') return session
  const own = (id: string) => graph.subject(id) === subject
  const queue = session.queue.filter(own)
  if (statusOf(session, goalId) === 'unknown' && !queue.includes(goalId)) queue.unshift(goalId)
  return { ...session, queue, asked: session.asked.filter(own) }
}

const draftKey = (studentId: string, goalId: string) => `${studentId}:${goalId}`
const withPassed = (session: Session, studentId: string, passed: AppState['passed']): Session => {
  const own = passed[studentId] ?? []
  if (!own.length) return session
  return {
    ...session,
    statuses: {
      ...session.statuses,
      ...Object.fromEntries(own.map((id) => [id, 'answered' as const])),
    },
  }
}
const stashDraft = (s: Pick<AppState, 'studentId' | 'session' | 'drafts'>): Record<string, Session> => {
  const check = s.session
  // Only a check nobody has answered yet can be dropped. «Проверить ещё» empties `asked`, not the attempts.
  if (!check || !(check.asked.length || check.checkAttempts?.length || check.repeatAttempts?.length)) return s.drafts
  return { ...s.drafts, [draftKey(s.studentId, check.goalId)]: check }
}
const dropDraftsOf = (drafts: Record<string, Session>, studentId: string): Record<string, Session> => {
  const prefix = `${studentId}:`
  return Object.fromEntries(Object.entries(drafts).filter(([key]) => !key.startsWith(prefix)))
}

export const useApp = create<AppState>()(persist((set, get) => ({
  lang: 'ru',
  studentId: dataset.students[0]?.id ?? '',
  goalId: null,
  session: null,
  drafts: {},
  passed: {},
  exams: {},
  lastPassed: {},
  ...fresh,
  setLang: (lang) => set({ lang }),
  setExam: (day) => set((s) => ({ exams: { ...s.exams, [s.studentId]: day } })),
  explain: () => set((s) => ({ explaining: !s.explaining, selected: null })),
  showReport: (report) => {
    const s = get()
    if (s.session) navigate(goalPath(s.studentId, s.session.goalId, report))
    set({ report })
  },
  move: (id, by) => set((s) => ({ moved: { ...s.moved, [id]: by } })),
  putBack: () => set({ moved: {} }),
  setStudent: (studentId) => {
    const repair = pageAt(location.pathname).kind === 'repair'
    set((s) => ({ studentId, goalId: null, session: null, drafts: stashDraft(s), ...fresh }))
    navigate(repair && hasRepair(studentId) ? repairPath(studentId) : '/')
  },
  pickGoal: (goalId) => {
    const s = get()
    const drafts = stashDraft(s)
    const saved = drafts[draftKey(s.studentId, goalId)]
    if (saved) set({ ...fresh, goalId, session: withPassed(saved, s.studentId, s.passed), drafts })
    else set({ ...begin(goalId, s.studentId, s.passed), drafts })
    navigate(goalPath(s.studentId, goalId))
  },
  playDomino: (goalId) => {
    // A fresh check uses no prior answers. Saved study progress remains available outside it.
    set((s) => ({ studentId: SELF, drafts: stashDraft(s), ...begin(goalId, SELF, {}) }))
    navigate(dominoPath(SELF, goalId))
  },
  openRouteFromDomino: () => {
    const s = get()
    if (!s.session) return
    const session = withPassed(s.session, s.studentId, s.passed)
    set({ session })
    navigate(goalPath(s.studentId, s.session.goalId))
  },
  restoreRoute: (studentId, goalId) => set((s) => {
    if (goalId) {
      if (s.studentId === studentId && s.session?.goalId === goalId) return s
      const drafts = stashDraft(s)
      const saved = drafts[draftKey(studentId, goalId)]
      if (saved) return { studentId, goalId, session: withPassed(saved, studentId, s.passed), drafts, ...fresh }
      return { studentId, drafts, ...begin(goalId, studentId, s.passed) }
    }
    return s.studentId === studentId ? s : { studentId, goalId: null, session: null, drafts: stashDraft(s), ...fresh }
  }),
  answer: (skillId, correct) =>
    set((s) => (s.session ? { session: answer(graph, s.session, skillId, correct), selected: null } : s)),
  checkMore: () => set((s) => (s.session ? { session: checkMore(s.session), outcome: null, selected: null } : s)),
  clearProgress: () => {
    set((s) => {
      const passed = { ...s.passed }
      const lastPassed = { ...s.lastPassed }
      delete passed[s.studentId]
      delete lastPassed[s.studentId]
      return { goalId: null, session: null, drafts: dropDraftsOf(s.drafts, s.studentId), passed, lastPassed, ...fresh }
    })
    navigate('/')
  },
  startRepeat: () =>
    set((s) => {
      const step = s.session && route(graph, s.session).steps[0]
      return step ? { repeating: step, outcome: null, selected: null, explaining: false } : s
    }),
  finishRepeat: (skillId, passed) =>
    set((s) => {
      if (!s.session || s.repeating !== skillId) return s
      return {
        session: completeStep(graph, s.session, skillId, passed),
        repeating: null,
        repeats: passed ? 0 : s.repeats + 1,
        outcome: { skillId, passed },
        lastPassed: passed ? { ...s.lastPassed, [s.studentId]: today() } : s.lastPassed,
        passed: passed
          ? { ...s.passed, [s.studentId]: [...new Set([...(s.passed[s.studentId] ?? []), skillId])] }
          : s.passed,
      }
    }),
  select: (id) => set((s) => ({ selected: id === s.selected ? null : id })),
  unfold: (id) =>
    set((s) => ({ expanded: s.expanded.includes(id) ? s.expanded.filter((e) => e !== id) : [...s.expanded, id] })),
  reset: () => {
    set((s) => {
      const drafts = { ...s.drafts }
      if (s.goalId) delete drafts[draftKey(s.studentId, s.goalId)]
      return { goalId: null, session: null, drafts, ...fresh }
    })
    navigate('/')
  },
}), {
  name: 'wonk-atlas',
  version: 1,
  storage: browserStorage(),
  partialize: ({ lang, studentId, goalId, session, drafts, passed, exams, lastPassed, moved }) => ({ lang, studentId, goalId, session, drafts, passed, exams, lastPassed, moved }),
  // Topics can change between releases: a saved check that no longer fits is dropped.
  merge: (saved, now) => {
    const s = saved as Partial<AppState> | undefined
    if (!s) return now
    const known = (ids: string[]) => ids.every((id) => skillOf(id))
    const student = dataset.students.some((x) => x.id === s.studentId)
    const check = s.session
    const fits = student && check && check.goalId === s.goalId && known([check.goalId, ...check.queue, ...check.asked])
    const drafts = Object.fromEntries(Object.entries(s.drafts ?? {}).flatMap(([key, draft]) => {
      const [owner, goal] = key.split(':')
      if (!dataset.students.some((x) => x.id === owner) || !draft || draft.goalId !== goal) return []
      if (!known([draft.goalId, ...draft.queue, ...draft.asked])) return []
      return [[key, restoreCheck(draft, owner)]]
    }))
    return {
      ...now,
      lang: s.lang === 'kk' ? 'kk' : 'ru',
      studentId: student ? s.studentId! : now.studentId,
      drafts,
      passed: s.passed ?? {},
      exams: s.exams ?? {},
      lastPassed: s.lastPassed ?? {},
      ...(fits ? { session: restoreCheck(check, s.studentId!), goalId: check.goalId, moved: realShifts(s.moved) } : {}),
    }
  },
}))

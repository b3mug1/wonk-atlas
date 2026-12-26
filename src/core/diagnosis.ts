import { subjectPrereqs, type Graph } from './graph'
import type { Status } from './types'

export const LIMIT = 5
export type Response = boolean | null

interface Attempt {
  skillId: string
  correct: Response
}

export interface Session {
  goalId: string
  statuses: Record<string, Status>
  queue: string[]
  asked: string[]
  checkAttempts?: Attempt[]
  /** Repeat attempts are kept separately from knowledge inferred from works. */
  repeatAttempts?: Attempt[]
}
export interface Route {
  steps: string[]
  /** Unchecked topics that link a step to the goal. */
  via: string[]
  unverified: string[]
  noGaps: boolean
}

export const statusOf = (s: Session, id: string): Status => s.statuses[id] ?? 'unknown'
/** Nothing to do here for now. */
export const isDone = (status: Status) => status === 'mastered' || status === 'answered'
/** Known to need work, whatever the reason. */
const needsWork = (status: Status) => !isDone(status) && status !== 'unknown'

/** Unknown skills to ask about, looking through the ones already known to need practice. */
function toAsk(g: Graph, ids: string[], statuses: Record<string, Status>, seen = new Set<string>()): string[] {
  return ids.flatMap((id) => {
    if (seen.has(id)) return []
    seen.add(id)
    const status = statuses[id] ?? 'unknown'
    if (isDone(status)) return []
    return needsWork(status) ? toAsk(g, subjectPrereqs(g, id), statuses, seen) : [id]
  })
}

export function startSession(g: Graph, goalId: string, statuses: Record<string, Status>): Session {
  const prereqs = subjectPrereqs(g, goalId)
  const topics = g.subject(goalId) !== 'math' && (statuses[goalId] ?? 'unknown') === 'unknown'
    ? [goalId, ...prereqs]
    : prereqs
  return { goalId, statuses, queue: toAsk(g, topics, statuses), asked: [] }
}

export function currentSkill(s: Session): string | null {
  return s.asked.length >= LIMIT ? null : (s.queue[0] ?? null)
}

export function answer(g: Graph, s: Session, skillId: string, correct: Response): Session {
  if (skillId !== currentSkill(s)) return s
  const statuses: Record<string, Status> = { ...s.statuses, [skillId]: correct ? 'answered' : 'gap' }
  const rest = s.queue.slice(1)
  const deeper = correct ? [] : toAsk(g, subjectPrereqs(g, skillId), statuses)
  return {
    ...s, statuses, asked: [...s.asked, skillId], queue: [...new Set([...deeper, ...rest])],
    checkAttempts: [...(s.checkAttempts ?? []), { skillId, correct }],
  }
}

/** `through`: also look for known gaps behind topics nobody has checked. */
export function route(g: Graph, s: Session, through = true): Route {
  const steps: string[] = []
  const via: string[] = []
  const seen = new Set<string>()
  // Foundations first, and one thread is finished before the next one starts.
  const visit = (id: string) => {
    seen.add(id)
    const before = steps.length
    for (const p of subjectPrereqs(g, id)) {
      if (!seen.has(p) && (needsWork(statusOf(s, p)) || (through && statusOf(s, p) === 'unknown'))) visit(p)
    }
    const status = statusOf(s, id)
    if (needsWork(status) || (id === s.goalId && !isDone(status))) steps.push(id)
    else if (id !== s.goalId && steps.length > before) via.push(id)
  }
  visit(s.goalId)
  return { steps, via, unverified: s.queue, noGaps: steps.length === 1 && steps[0] === s.goalId && statusOf(s, s.goalId) === 'unknown' && s.queue.length === 0 }
}

/** Another short check for the topics the limit left out. */
export const checkMore = (s: Session): Session => ({ ...s, asked: [] })

/** What the works already say about the way to a goal, before any question. */
export function preview(g: Graph, s: Session): { id: string; known: boolean }[] {
  const { steps } = route(g, s, false)
  if (steps.length > 1) return steps.map((id) => ({ id, known: true }))
  return [...s.queue.filter((id) => id !== s.goalId).slice(0, 3).map((id) => ({ id, known: false })), { id: s.goalId, known: true }]
}

/** The step that `id` leads to, directly or through topics outside the route. */
export function nextStep(g: Graph, steps: string[], id: string): string | undefined {
  const later = steps.slice(steps.indexOf(id) + 1)
  const reaches = (to: string): boolean => g.prereqs(to).some((p) => p === id || reaches(p))
  return later.find((s) => g.prereqs(s).includes(id)) ?? later.find(reaches)
}

/** The result of a repeat question. Only the first step of the route can be passed. */
export function completeStep(g: Graph, s: Session, skillId: string, correct: Response): Session {
  if (route(g, s).steps[0] !== skillId) return s
  return {
    ...s,
    statuses: correct ? { ...s.statuses, [skillId]: 'answered' } : s.statuses,
    repeatAttempts: [...(s.repeatAttempts ?? []), { skillId, correct }],
  }
}

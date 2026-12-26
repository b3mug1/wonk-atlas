import type { Response, Session } from './diagnosis'
import type { Dataset, Lang } from './types'

/** A report as it was on the day it was shared. */
export interface Snapshot {
  studentId: string
  session: Session
  lang: Lang
  day: string
  /** The day the first step of the plan falls on. */
  start: string
  exam: string | null
}

const PREFIX = '#report='
const VERSION = '2'
const SIZE = 3

/** Three characters made from the topic's id, so links survive changes in the list of topics. */
export function codeOf(id: string): string {
  let hash = 2166136261
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0
  return (hash % 36 ** SIZE).toString(36).padStart(SIZE, '0')
}

const packDay = (day: string | null) => day?.replaceAll('-', '') ?? ''
function readDay(text: string): string {
  const day = text.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3')
  if (new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day) throw new Error('day')
  return day
}

/**
 * The report travels in the part of the address after `#`, which browsers do not send to the server.
 * Works come from the dataset, so the link only carries what was answered here.
 */
export function writeLink(data: Dataset, { studentId, session, lang, day, start, exam }: Snapshot): string {
  const works = data.students.find((s) => s.id === studentId)!.statuses
  const checks = session.checkAttempts ?? []
  const checked = new Map(checks.map(({ skillId, correct }) => [skillId, correct ? 'answered' : 'gap']))
  const changed = Object.keys(session.statuses).filter((id) => session.statuses[id] !== (checked.get(id) ?? works[id]))
  const codes = (ids: string[]) => ids.map(codeOf).join('')
  const attempts = (entries: Session['checkAttempts']) =>
    (entries ?? []).map(({ skillId, correct }) => codeOf(skillId) + (correct === null ? '2' : correct ? '1' : '0')).join('')
  return PREFIX + [
    VERSION, studentId, codeOf(session.goalId),
    codes(changed.filter((id) => session.statuses[id] === 'answered')),
    codes(changed.filter((id) => session.statuses[id] === 'gap')),
    codes(session.queue),
    attempts(session.repeatAttempts),
    packDay(day), packDay(start), packDay(exam), attempts(checks), lang,
  ].join('.')
}

/** Null when the link is damaged or no longer fits the topics. */
export function readLink(data: Dataset, hash: string): Snapshot | null {
  const byCode = new Map(data.skills.map((s) => [codeOf(s.id), s.id]))
  const skill = (code: string) => {
    const id = byCode.get(code)
    if (!id) throw new Error('topic')
    return id
  }
  const parts = (text: string, size: number) => {
    if (text.length % size) throw new Error('length')
    return Array.from({ length: text.length / size }, (_, i) => text.slice(i * size, (i + 1) * size))
  }
  try {
    const fields = hash.slice(PREFIX.length).split('.')
    const version = fields[0]
    if (!isReportLink(hash) || !((version === '1' && fields.length === 11) || (version === VERSION && fields.length === 12))) return null
    const [, studentId, goal, right, wrong, queue, repeats, day, start, exam] = fields
    const lang = fields.at(-1)
    const student = data.students.find((s) => s.id === studentId)
    if (!student || (lang !== 'ru' && lang !== 'kk')) return null
    const as = (text: string, status: 'answered' | 'gap') => parts(text, SIZE).map((c) => [skill(c), status] as const)
    const attempts = (value: string) => parts(value, SIZE + 1).map((p) => {
      const result = p[SIZE]
      if (result !== '0' && result !== '1' && !(version === VERSION && result === '2')) throw new Error('answer')
      const correct: Response = result === '2' ? null : result === '1'
      return { skillId: skill(p.slice(0, SIZE)), correct }
    })
    const checkAttempts = version === VERSION ? attempts(fields[10]) : []
    const checked = checkAttempts.map(({ skillId, correct }) => [skillId, correct ? 'answered' : 'gap'] as const)
    return {
      studentId, lang, day: readDay(day), start: readDay(start), exam: exam ? readDay(exam) : null,
      session: {
        goalId: skill(goal),
        statuses: { ...student.statuses, ...Object.fromEntries([...checked, ...as(right, 'answered'), ...as(wrong, 'gap')]) },
        queue: parts(queue, SIZE).map(skill),
        asked: [],
        ...(checkAttempts.length ? { checkAttempts } : {}),
        repeatAttempts: attempts(repeats),
      },
    }
  } catch {
    return null
  }
}

export const isReportLink = (hash: string) => hash.startsWith(PREFIX)

export type Lang = 'ru' | 'kk'
export type L10n = { ru: string; kk: string }
/** `mastered` is confirmed by the student's works, `answered` only by a right answer here.
 *  `unknown` means nobody checked, which is not the same as "does not know". */
export type Status = 'mastered' | 'answered' | 'in_progress' | 'needs_review' | 'gap' | 'unknown'

export interface Video { title: string; url: string; lang: Lang }
export interface Skill {
  id: string
  grade?: number
  title: L10n
  material: L10n
  /** A topic of another subject. It can only be a goal: the questions are about the maths under it. */
  subject?: string
  /** What else a topic of another subject relies on. Nobody asks about these topics here. */
  also?: L10n[]
  /** How many topics of the whole WONK graph rely on this one. */
  dependents?: number
  video?: { ru?: Video; kk?: Video }
}
/** `from` is needed to understand `to`. */
export interface Edge { from: string; to: string; why: L10n | null; /** Suggested by AI, not confirmed by experts. */ proposed?: boolean }
export interface Variant { text: L10n; options: L10n[]; correct: number }
/** `again` is asked after the student has revised the topic. */
export interface Question extends Variant { skillId: string; again?: Variant }
export interface Student {
  id: string
  name: L10n
  grade?: number
  goal?: L10n
  goals?: string[]
  /** Only what the student's own work confirms. */
  statuses: Record<string, Status>
  /** Topics an algorithm suspects without any work to prove it: ask first, never call them gaps. */
  assumed?: string[]
  evidence?: Record<string, L10n>
  confirmedGaps?: number
  assumedGaps?: number
  /** The person at the screen: there are no works, only the answers given here. */
  self?: boolean
}
export interface Dataset {
  skills: Skill[]
  edges: Edge[]
  questions: Question[]
  goals: string[]
  students: Student[]
}

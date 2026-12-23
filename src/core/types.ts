export type Lang = 'ru' | 'kk'
export type L10n = { ru: string; kk: string }
export type Status = 'mastered' | 'practice' | 'unknown'

export interface Skill { id: string; title: L10n; material: L10n }
/** `from` is needed to understand `to`. */
export interface Edge { from: string; to: string; why: L10n }
export interface Question { skillId: string; text: L10n; options: L10n[]; correct: number }
/** A skill missing from `statuses` is unknown: not checked, which is not the same as "does not know". */
export interface Student { id: string; name: L10n; statuses: Record<string, Status> }
export interface Dataset {
  skills: Skill[]
  edges: Edge[]
  questions: Question[]
  goals: string[]
  students: Student[]
}

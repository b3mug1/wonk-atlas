import { SELF, SELF_GOAL } from '../core/navigation'
import type { Dataset, L10n, Skill, Status, Variant } from '../core/types'
import { questions, type Draft } from './questions'
import { aboutKk, aboutRuFixes, evidence, studentTexts, whyKk } from './texts'
import wonk from './wonk.json'

const l = (t: string | [string, string]): L10n => (typeof t === 'string' ? { ru: t, kk: t } : { ru: t[0], kk: t[1] })
/** Drafts keep the right answer first; on screen its place rotates. */
const variant = ([text, ...options]: Draft, seed: number): Variant => {
  const [right, ...wrong] = options.map(l)
  const correct = seed % 3
  return { text: l(text), options: wrong.toSpliced(correct, 0, right), correct }
}

/** What the domino check can start from: maths first, then the topics of other subjects that nothing else here relies on. */
export const startGoals = [SELF_GOAL, ...wonk.skills.filter((s) => s.subject && !wonk.edges.some((e) => e.from === s.id)).map((s) => s.id)]

export const dataset: Dataset = {
  skills: wonk.skills.map((s) => ({
    id: s.id,
    grade: s.grade,
    title: s.title,
    subject: s.subject,
    also: s.also,
    dependents: s.dependents,
    video: s.video as Skill['video'],
    material: { ru: aboutRuFixes[s.id] ?? s.about_ru, kk: aboutKk[s.id] ?? '' },
  })),
  edges: wonk.edges.map((e) => ({
    from: e.from, to: e.to, why: e.why_ru ? { ru: e.why_ru, kk: whyKk[e.why_ru] ?? '' } : null,
    proposed: !e.approved,
  })),
  questions: wonk.skills.flatMap(({ id }, i) => {
    const pair = questions[id]
    return pair ? [{ skillId: id, ...variant(pair[0], i), again: variant(pair[1], i + 1) }] : []
  }),
  goals: [...new Set(wonk.students.flatMap((s) => s.goals))],
  students: [
    ...wonk.students.map((s) => ({
      ...s,
      ...studentTexts[s.id],
      statuses: s.statuses as unknown as Record<string, Status>,
      evidence: evidence[s.id] ?? {},
    })),
    {
      id: SELF, self: true, name: { ru: 'Это я', kk: 'Бұл мен' }, statuses: {}, confirmedGaps: 0,
      goals: [...startGoals, 'g6-proportion-word-problems', 'g10-trig-equations-basic'],
    },
  ],
}

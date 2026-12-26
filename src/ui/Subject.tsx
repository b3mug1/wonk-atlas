import { subjects, ui } from '../i18n'
import { dataset } from '../data/dataset'
import { skillOf, uncheckedUnder } from '../store'
import { useT } from './hooks'

/** The subject and the grade of a topic. */
export function SubjectTag({ id }: { id: string }) {
  const t = useT()
  const { subject = 'math', grade } = skillOf(id)
  return <span className="subject"><i style={{ background: subjects[subject].color }} aria-hidden="true" />{t(subjects[subject].name)}, {grade}{t(ui.grade)}</span>
}

/** A topic of another subject relies on more than is asked about here. What was not checked is named, not hidden. */
export function AlsoNeeds({ goalId }: { goalId: string }) {
  const t = useT()
  const also = uncheckedUnder(goalId)
  if (!also.length) return null
  return <p className="hint">{t(ui.alsoNeeds).replace('{topic}', t(skillOf(goalId).title)).replace('{list}', also.map((a) => `${t(a.title)} (${a.grade}${t(ui.grade)})`).join('; '))}</p>
}

/** Tiles of six subjects stand on the stage, but there are questions only for some topics. */
export function Askable({ className }: { className: string }) {
  const t = useT()
  const count = (subject: string) => String(dataset.questions.filter((q) => (skillOf(q.skillId).subject ?? 'math') === subject).length)
  return <p className={className}>{t(ui.askable).replace('{math}', count('math')).replace('{physics}', count('physics')).replace('{chemistry}', count('chemistry'))}</p>
}

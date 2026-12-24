import { subjects, ui } from '../i18n'
import { skillOf } from '../store'
import { useT } from './hooks'

/** The subject and the grade of a topic. */
export function SubjectTag({ id }: { id: string }) {
  const t = useT()
  const { subject = 'math', grade } = skillOf(id)
  return <span className="subject"><i style={{ background: subjects[subject].color }} aria-hidden="true" />{t(subjects[subject].name)}, {grade}{t(ui.grade)}</span>
}

/** A topic of another subject relies on more than maths. What was not checked is named, not hidden. */
export function AlsoNeeds({ goalId }: { goalId: string }) {
  const t = useT()
  const { title, also } = skillOf(goalId)
  if (!also?.length) return null
  return <p className="hint">{t(ui.alsoNeeds).replace('{topic}', t(title)).replace('{list}', also.map(t).join(', '))}</p>
}

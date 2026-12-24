import { LIMIT, type Session } from '../core/diagnosis'
import { displayStatus } from '../core/view'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, skillOf, useApp } from '../store'
import { useT } from './hooks'
import { QuestionPanel } from './QuestionPanel'
import { StatusIcon } from './StatusIcon'

const questionOf = (id: string) => dataset.questions.find((q) => q.skillId === id)!

/** The short check before the route. */
export function CheckPanel({ session, skillId }: { session: Session; skillId: string }) {
  const t = useT()
  const { answer, studentId } = useApp()
  const assumed = dataset.students.find((s) => s.id === studentId)?.assumed?.includes(skillId)
  const last = session.asked.at(-1)
  const goal = skillOf(session.goalId)
  const status = last && displayStatus(graph, session, last)
  return (
    <QuestionPanel title={`${t(ui.question).replace('{n}', String(session.asked.length + 1))}, ${t(ui.atMost)}`}
      skillId={skillId} question={questionOf(skillId)} hint={assumed ? t(ui.assumedHint) : goal.subject ? t(ui.underMath).replace('{topic}', t(goal.title)) : undefined}
      onAnswer={(correct) => answer(skillId, correct)}
      progress={
        <div className="progress" aria-hidden="true">
          {Array.from({ length: LIMIT }, (_, i) => {
            const id = session.asked[i]
            return <i key={i} className={id ? `is-${displayStatus(graph, session, id)}` : i === session.asked.length ? 'now' : undefined} />
          })}
        </div>
      }>
      <p className="last" aria-live="polite">
        {last && status && <><StatusIcon status={status} /><span>{t(skillOf(last).title)}: {t(ui[status]).toLowerCase()}</span></>}
      </p>
    </QuestionPanel>
  )
}

/** One question after the student has revised the first step. */
export function RepeatPanel({ skillId }: { skillId: string }) {
  const t = useT()
  const { finishRepeat, repeats } = useApp()
  const q = questionOf(skillId)
  return (
    <QuestionPanel title={t(ui.repeatTitle)} skillId={skillId}
      question={repeats % 2 === 0 ? (q.again ?? q) : q} onAnswer={(correct) => finishRepeat(skillId, correct)} />
  )
}

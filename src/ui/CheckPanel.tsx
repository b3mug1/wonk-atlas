import { LIMIT, statusOf, type Session } from '../core/diagnosis'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { skillOf, useApp } from '../store'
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
  const status = last && statusOf(session, last)
  const skipped = session.checkAttempts?.at(-1)?.correct === null
  return (
    <QuestionPanel title={`${t(ui.question).replace('{n}', String(session.asked.length + 1))}, ${t(ui.atMost)}`}
      skillId={skillId} question={questionOf(skillId)} withSubject={Boolean(goal.subject)}
      hint={assumed ? t(ui.assumedHint) : undefined}
      onAnswer={(correct) => answer(skillId, correct)}
      progress={
        <div className="progress" aria-hidden="true">
          {Array.from({ length: LIMIT }, (_, i) => {
            const id = session.asked[i]
            return <i key={i} className={id ? `is-${statusOf(session, id)}` : i === session.asked.length ? 'now' : undefined} />
          })}
        </div>
      }>
      <p className="last" aria-live="polite">
        {last && status && status !== 'unknown' && <><StatusIcon status={skipped ? 'check' : status} /><span>{t(skillOf(last).title)}: {t(skipped ? ui.unanswered : ui[status]).toLowerCase()}</span></>}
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
    <QuestionPanel title={t(ui.repeatTitle)} skillId={skillId} withSubject={Boolean(skillOf(skillId).subject)}
      question={repeats % 2 === 0 ? (q.again ?? q) : q} onAnswer={(correct) => finishRepeat(skillId, correct)} />
  )
}

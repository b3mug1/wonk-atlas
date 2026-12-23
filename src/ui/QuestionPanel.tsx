import { useEffect, useRef } from 'react'
import type { Session } from '../core/diagnosis'
import { displayStatus } from '../core/view'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, skillOf, useApp } from '../store'
import { useT } from './hooks'
import { StatusIcon } from './StatusIcon'

export function QuestionPanel({ session, skillId }: { session: Session; skillId: string }) {
  const t = useT()
  const answer = useApp((s) => s.answer)
  const heading = useRef<HTMLHeadingElement>(null)
  const question = dataset.questions.find((q) => q.skillId === skillId)!
  const last = session.asked.at(-1)

  // Moves keyboard users to the new question, so a held Enter cannot answer it.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [skillId])

  // `detail` counts clicks in a row: the tail of a double click must not answer the next question.
  const reply = (correct: boolean) => (e: React.MouseEvent) => {
    if (e.detail < 2) answer(skillId, correct)
  }
  return (
    <section className="panel">
      <p className="counter">{t(ui.question)} {session.asked.length + 1}, {t(ui.atMost)}</p>
      <p className="muted">{t(ui.checking)}: {t(skillOf(skillId).title)}</p>
      <h2 ref={heading} tabIndex={-1}>{t(question.text)}</h2>
      <div className="options">
        {question.options.map((option, i) => (
          <button key={i} onClick={reply(i === question.correct)}>{t(option)}</button>
        ))}
        <button className="unsure" onClick={reply(false)}>
          {t(ui.dontKnow)}<small>{t(ui.dontKnowHint)}</small>
        </button>
      </div>
      <p className="last" aria-live="polite">
        {last && <>
          <StatusIcon status={displayStatus(graph, session, last)} />
          <span>{t(skillOf(last).title)}: {t(ui[displayStatus(graph, session, last)]).toLowerCase()}</span>
        </>}
      </p>
    </section>
  )
}

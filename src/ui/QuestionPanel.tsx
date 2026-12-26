import type { Variant } from '../core/types'
import type { Response } from '../core/diagnosis'
import { ui } from '../i18n'
import { skillOf } from '../store'
import { useFocusOn, useT } from './hooks'
import { MathText } from './MathText'
import { SubjectTag } from './Subject'

interface Props {
  title: string
  skillId: string
  question: Variant
  hint?: string
  /** Show the subject and grade above the question. */
  withSubject?: boolean
  onAnswer(correct: Response): void
  progress?: React.ReactNode
  children?: React.ReactNode
}

export function QuestionPanel({ title, skillId, question, hint, withSubject, onAnswer, progress, children }: Props) {
  const t = useT()
  const heading = useFocusOn(skillId) // also keeps a held Enter from answering the next question
  // `detail` counts clicks in a row: the tail of a double click must not answer the next question.
  const reply = (correct: Response) => (e: React.MouseEvent) => {
    if (e.detail < 2) onAnswer(correct)
  }
  return (
    <section className="panel">
      <p className="counter">{title}</p>
      {progress}
      <div className="card" key={skillId}>
      <p className="muted">{t(ui.checking)}: {t(skillOf(skillId).title)}</p>
      {withSubject && <SubjectTag id={skillId} />}
      <h2 ref={heading} tabIndex={-1}><MathText>{t(question.text)}</MathText></h2>
      <div className="options">
        {question.options.map((option, i) => (
          <button key={i} style={{ '--i': i } as React.CSSProperties} onClick={reply(i === question.correct)}><MathText>{t(option)}</MathText></button>
        ))}
        <button className="unsure" onClick={reply(null)}>
          {t(ui.dontKnow)}<small>{t(ui.dontKnowHint)}</small>
        </button>
      </div>
      {hint && <p className="hint">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

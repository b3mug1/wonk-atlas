import { useState } from 'react'
import { wayUp } from '../core/map'
import { dataset } from '../data/dataset'
import { repairs, repairUi as text } from '../data/repairs'
import { ui } from '../i18n'
import { skillOf, useApp } from '../store'
import { useFocusOn, useT } from './hooks'
import { MathText } from './MathText'

type Stage = 'task' | 'clue' | 'foundation' | 'return' | 'retry' | 'done'

/** A guided practice loop, separate from the student's assessed knowledge. */
export function RepairView({ onRoute }: { onRoute(goalId: string): void }) {
  const t = useT()
  const studentId = useApp((s) => s.studentId)
  const example = repairs.find((r) => r.studentId === studentId)!
  const [stage, setStage] = useState<Stage>('task')
  const [first, setFirst] = useState<number | null>(null)
  const [failed, setFailed] = useState<number | null>(null)
  const heading = useFocusOn(stage)
  const way = wayUp(example.foundationId, example.goalId, dataset.edges)
  const step = stage === 'task' || stage === 'clue' ? 0 : stage === 'foundation' || stage === 'return' ? 1 : 2
  const question = stage === 'foundation' ? example.foundation : example.task
  const firstOption = first === null ? null : example.task.options[first]
  const firstRight = firstOption?.feedback === null
  const failedFeedback = failed === null ? null : question.options[failed]?.feedback
  const choosing = stage === 'task' || stage === 'foundation' || stage === 'retry'
  const title = stage === 'done' ? text.success : stage === 'return' ? text.foundationDone
    : stage === 'clue' ? (firstRight ? text.alreadyRight : text.clue)
    : [text.task, text.foundation, text.retry][step]
  const next = (to: Stage) => { setFailed(null); setStage(to) }
  const reply = (index: number | null) => {
    if (stage === 'task') { setFirst(index); next('clue') }
    else if (index !== null && question.options[index].feedback === null) next(stage === 'foundation' ? 'return' : 'done')
    else setFailed(index ?? -1)
  }

  return (
    <main className="repair">
      <div className="repair-intro"><p className="counter">{t(text.title)}</p><p className="muted">{t(text.demo)}</p></div>
      <ol className="repair-progress" aria-label={t(text.title)}>
        {[text.task, text.foundation, text.retry].map((label, i) => <li key={i} aria-current={i === step ? 'step' : undefined} className={i <= step ? 'active' : undefined}>{t(label)}</li>)}
      </ol>
      <section className={`repair-card ${stage === 'done' ? 'repair-done' : ''}`}>
        <h1 ref={heading} tabIndex={-1}>{t(title)}</h1>
        {choosing && <>
          {stage === 'retry' && <p className="hint"><MathText>{t(example.explanation)}</MathText></p>}
          <h2><MathText>{t(question.text)}</MathText></h2>
          <div className="options" key={stage}>
            {question.options.map(({ label }, i) => (
              <button key={i} className={failed === i ? 'repair-wrong' : undefined} onClick={(e) => { if (e.detail < 2) reply(i) }}><MathText>{t(label)}</MathText></button>
            ))}
            <button className="unsure" onClick={(e) => { if (e.detail < 2) reply(null) }}>{t(ui.dontKnow)}</button>
          </div>
          {failed !== null && <div className="hint" role="status"><p>{t(text.hint)}</p><p><MathText>{t(failedFeedback ?? (stage === 'foundation' ? example.explanation : example.solution))}</MathText></p></div>}
        </>}
        {stage === 'clue' && <>
          <p className="note"><strong>{t(text.before)}: </strong><MathText>{t(firstOption?.label ?? ui.dontKnow)}</MathText></p>
          {firstOption?.feedback && <p className="hint"><MathText>{t(firstOption.feedback)}</MathText></p>}
          <p>{t(firstRight ? text.rightNext : text.hypothesis)}</p>
          <button className="primary" onClick={() => next('foundation')}>{t(text.checkFoundation)}</button>
          {firstRight && <button className="ghost" onClick={() => onRoute(example.goalId)}>{t(text.route)}</button>}
        </>}
        {stage === 'return' && <>
          <p><MathText>{t(example.explanation)}</MathText></p>
          <button className="primary" onClick={() => next('retry')}>{t(text.returnToTask)}</button>
        </>}
        {stage === 'done' && <>
          <div className="repair-comparison">
            <div><h2>{t(text.before)}</h2><p><MathText>{t(firstOption?.label ?? ui.dontKnow)}</MathText></p></div>
            <div><h2>{t(text.after)}</h2><p><MathText>{t(example.task.options.find(({ feedback }) => feedback === null)!.label)}</MathText></p></div>
          </div>
          <p><MathText>{t(example.solution)}</MathText></p>
          <button className="primary" onClick={() => onRoute(example.goalId)}>{t(text.route)}</button>
          <button className="ghost" onClick={() => { setFirst(null); next('task') }}>{t(text.again)}</button>
        </>}
      </section>
      <section className={`repair-map ${stage === 'done' ? 'connected' : ''}`} aria-label={t(text.path)}>
        <h2>{t(text.path)}</h2>
        <ol className="repair-chain">
          {way.map((id, i) => <li key={id} className={stage === 'done' || (step === 1 ? i === 0 : i === way.length - 1) ? 'lit' : undefined}>
            <span className="repair-dot" aria-hidden="true">{stage === 'done' ? '✓' : i + 1}</span>
            <strong>{t(skillOf(id).title)}</strong><small>{skillOf(id).grade}{t(ui.grade)}</small>
          </li>)}
        </ol>
      </section>
    </main>
  )
}

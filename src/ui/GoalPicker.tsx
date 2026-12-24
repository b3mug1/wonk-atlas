import { useEffect, useRef, useState } from 'react'
import { dataset } from '../data/dataset'
import { repairUi } from '../data/repairs'
import { ui } from '../i18n'
import { graph, hasRepair, skillOf, useApp } from '../store'
import { DominoEntry } from './DominoView'
import { useT } from './hooks'
import { PathPreview } from './PathPreview'
import { SubjectTag } from './Subject'

export function GoalPicker({ returning, onRepair }: { returning: boolean; onRepair?: () => void }) {
  const t = useT()
  const { studentId, setStudent, pickGoal, passed, clearProgress } = useApp()
  const student = dataset.students.find((s) => s.id === studentId)!
  const goals = student.goals ?? dataset.goals
  const [pointed, setPointed] = useState<string | null>(null)
  const shown = pointed && goals.includes(pointed) ? pointed : goals[0]
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (returning) heading.current?.focus() }, [returning])

  const confirmed = student.confirmedGaps ?? 0
  const visible = Object.values(student.statuses).filter((s) => s === 'gap').length
  return (
    <main className="picker">
      <DominoEntry />
      <div className="choose">
        <div className="students" role="group" aria-label={t(ui.who)}>
          {dataset.students.map((s) => (
            <button key={s.id} aria-pressed={s.id === studentId} onClick={() => setStudent(s.id)}>
              {t(s.name)}{!s.self && `, ${s.grade}${t(ui.grade)}`}
            </button>
          ))}
        </div>
        <h1 ref={heading} tabIndex={-1}>{t(ui.pickTitle)}</h1>
        <p className="lead">{t(ui.pickHint)}</p>
        {onRepair && hasRepair(studentId) && <section className="repair-entry">
          <h2>{t(repairUi.title)}</h2>
          <p>{t(repairUi.intro)}</p>
          <button className="primary" onClick={onRepair}>{t(repairUi.start)} →</button>
        </section>}
        <ul className="goals" key={studentId}>
          {goals.map((id, i) => (
            <li key={id} style={{ '--i': i } as React.CSSProperties}>
              <button className={id === shown ? 'goal-card shown' : 'goal-card'} onClick={() => pickGoal(id)}
                onPointerEnter={() => setPointed(id)} onFocus={() => setPointed(id)}>
                <span>
                  <strong>{t(skillOf(id).title)}</strong>
                  {/* Only the person at the screen can start from other subjects too. */}
                  {student.self && <SubjectTag id={id} />}
                  <small>{t(ui.needFirst)}: {graph.prereqs(id).slice(0, 3).map((p) => t(skillOf(p).title).toLowerCase()).join(', ')}</small>
                </span>
                <span className="go" aria-hidden="true">→</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <PathPreview goalId={shown} />
      <section className="profile">
        {student.goal && <p><strong>{t(ui.goal)}:</strong> {t(student.goal)}</p>}
        {student.self ? <p className="muted">{t(ui.selfHint)}</p> : <p className="muted">{t(ui.confirmedGaps)}: {confirmed}{visible < confirmed && ` (${t(ui.inSlice)}: ${visible})`}</p>}
        {!!student.assumedGaps && <p className="muted">{t(ui.assumedGaps).replace('{n}', String(student.assumedGaps))}</p>}
        {!!passed[studentId]?.length && <button className="ghost" onClick={clearProgress}>{t(ui.clearProgress)}</button>}
      </section>
    </main>
  )
}

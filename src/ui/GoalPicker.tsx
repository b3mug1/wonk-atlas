import { useEffect, useRef } from 'react'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, skillOf, useApp } from '../store'
import { useT } from './hooks'

export function GoalPicker({ returning }: { returning: boolean }) {
  const t = useT()
  const { studentId, setStudent, pickGoal } = useApp()
  const student = dataset.students.find((s) => s.id === studentId)!
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (returning) heading.current?.focus() }, [returning])

  return (
    <main className="picker">
      <div className="students" role="group" aria-label={t(ui.who)}>
        {dataset.students.map((s) => (
          <button key={s.id} aria-pressed={s.id === studentId} onClick={() => setStudent(s.id)}>
            {t(s.name)}, {s.grade} {t(ui.grade)}
          </button>
        ))}
      </div>
      <h1 ref={heading} tabIndex={-1}>{t(ui.pickTitle)}</h1>
      <p className="lead">{t(ui.pickHint)}</p>
      <ul className="goals">
        {(student.goals ?? dataset.goals).map((id) => (
          <li key={id}>
            <button className="goal-card" onClick={() => pickGoal(id)}>
              <strong>{t(skillOf(id).title)}</strong>
              <small>{t(ui.needFirst)}: {graph.prereqs(id).map((p) => t(skillOf(p).title).toLowerCase()).join(', ')}</small>
            </button>
          </li>
        ))}
      </ul>
      <section className="profile">
        {student.goal && <p><strong>{t(ui.goal)}:</strong> {t(student.goal)}</p>}
        <p className="muted">{t(ui.confirmedGaps)}: {student.confirmedGaps ?? 0}</p>
        {!!student.assumedGaps && <p className="muted">{t(ui.assumedGaps).replace('{n}', String(student.assumedGaps))}</p>}
      </section>
    </main>
  )
}

import { useState } from 'react'
import { route, type Session } from '../core/diagnosis'
import { today } from '../core/plan'
import { reportOf } from '../core/report'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, planFor, skillOf, useApp } from '../store'
import { useDay, useFocusOn, useT } from './hooks'
import { Logo } from './Logo'

/** A page a student can print or send to a teacher. Nothing leaves the browser on its own. */
export function ReportView({ session }: { session: Session }) {
  const t = useT()
  const day = useDay()
  const app = useApp()
  const heading = useFocusOn('report')
  const [note, setNote] = useState<'copied' | 'copyFailed' | null>(null)
  const student = dataset.students.find((s) => s.id === app.studentId)!
  const { steps } = route(graph, session)
  const plan = planFor(app, steps)
  const { works, answers, unchecked } = reportOf(graph, session, student.statuses)
  const name = (id: string) => t(skillOf(id).title)

  const blocks = [
    { title: ui.reportRoute, ordered: true, items: steps.map((id) => name(id) + (plan?.dates[id] ? ` (${day(plan.dates[id])})` : '')) },
    { title: ui.byWorks, items: works.map(({ id, status }) => {
      const proof = student.evidence?.[id]
      return `${name(id)}: ${t(ui[status as Exclude<typeof status, 'unknown'>]).toLowerCase()}${proof ? `. ${t(proof)}` : ''}`
    }) },
    { title: ui.byAnswers, items: answers.map(({ id, right }) => `${name(id)}: ${t(right ? ui.answered : ui.wrong).toLowerCase()}`) },
    { title: ui.notChecked, items: unchecked.map(name) },
  ].filter((b) => b.items.length > 0)
  const title = `${t(student.name)}, ${student.grade} ${t(ui.grade)}`
  const goal = `${t(ui.reportGoal)}: ${name(session.goalId)}`

  const share = async () => {
    const text = [`WONK Atlas. ${title}`, goal, ...blocks.map((b) =>
      [`\n${t(b.title)}`, ...b.items.map((item, i) => `${b.ordered ? `${i + 1}.` : '-'} ${item}`)].join('\n'),
    ), `\n${t(ui.reportNote)}`].join('\n')
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        setNote('copied')
      }
    } catch (e) {
      // The student closed the share window: nothing went wrong.
      if ((e as Error).name !== 'AbortError') setNote('copyFailed')
    }
  }

  return (
    <main className="report">
      <div className="report-actions">
        <button className="ghost" onClick={() => app.showReport(false)}><span aria-hidden="true">← </span>{t(ui.backToRoute)}</button>
        <button onClick={() => window.print()}>{t(ui.print)}</button>
        <button className="primary" onClick={share}>{t(ui.share)}</button>
        <p role="status">{note && t(ui[note])}</p>
      </div>
      {/* The page header is not printed, so the sheet carries its own logo. */}
      <p className="brand print-only"><Logo /> <span>Atlas</span></p>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p className="report-goal">{goal}</p>
      <p className="muted">{day(today())}{app.exams[app.studentId] && `. ${t(ui.examShort)}: ${day(app.exams[app.studentId])}`}</p>
      {blocks.map((b) => {
        const List = b.ordered ? 'ol' : 'ul'
        return (
          <section key={b.title.ru}>
            <h2>{t(b.title)}</h2>
            <List aria-label={t(b.title)}>{b.items.map((item) => <li key={item}>{item}</li>)}</List>
          </section>
        )
      })}
      <p className="muted">{t(ui.reportNote)}</p>
    </main>
  )
}

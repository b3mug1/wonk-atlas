import { useState } from 'react'
import { route } from '../core/diagnosis'
import { goalPath, navigate } from '../core/navigation'
import { writeLink, type Snapshot } from '../core/link'
import { planOf } from '../core/plan'
import { reportOf } from '../core/report'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, skillOf, uncheckedUnder, useApp } from '../store'
import { useDay, useFocusOn, useT } from './hooks'
import { Logo } from './Logo'

/**
 * A page a student can print or send to a teacher. Nothing leaves the browser on its own.
 * `shared`: opened from a link, so there is no route to go back to.
 */
export function ReportView({ report, shared = false }: { report: Snapshot; shared?: boolean }) {
  const t = useT()
  const day = useDay()
  const { lang, showReport } = useApp()
  const { session, exam } = report
  const heading = useFocusOn('report')
  const [note, setNote] = useState<'copied' | 'copyFailed' | null>(null)
  const student = dataset.students.find((s) => s.id === report.studentId)!
  const { steps } = route(graph, session)
  const plan = exam && steps.length ? planOf(steps, report.start, exam) : null
  const { works, answers, unchecked } = reportOf(graph, session, student.statuses)
  const name = (id: string) => t(skillOf(id).title)
  const also = uncheckedUnder(session.goalId)

  const blocks = [
    { title: ui.reportRoute, ordered: true, items: steps.map((id) => name(id) + (plan?.dates[id] ? ` (${day(plan.dates[id])})` : '')) },
    { title: ui.byWorks, items: works.map(({ id, status }) => {
      const proof = student.evidence?.[id]
      return `${name(id)}: ${t(ui[status as Exclude<typeof status, 'unknown'>]).toLowerCase()}${proof ? `. ${t(proof)}` : ''}`
    }) },
    { title: ui.byAnswers, items: answers.map(({ id, right }) => `${name(id)}: ${t(right === null ? ui.unanswered : right ? ui.answered : ui.wrong).toLowerCase()}`) },
    { title: ui.notChecked, items: [...unchecked.map(name), ...also.map((a) => `${t(a.title)} (${a.grade}${t(ui.grade)})`)] },
  ].filter((b) => b.items.length > 0)
  const title = student.self ? t(ui.myReport) : `${t(student.name)}, ${student.grade}${t(ui.grade)}`
  const goal = `${t(ui.reportGoal)}: ${name(session.goalId)}`

  const share = async () => {
    const text = `${title}. ${goal}. ${t(ui.reportLink)}:`
    const url = location.origin + goalPath(report.studentId, session.goalId, true) + writeLink(dataset, { ...report, lang })
    try {
      if (navigator.share) await navigator.share({ text, url })
      else {
        await navigator.clipboard.writeText(`${text} ${url}`)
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
        {shared ? <a href="/" onClick={(e) => { e.preventDefault(); navigate('/') }}>{t(ui.openSite)}</a>
          : <button className="ghost" onClick={() => showReport(false)}><span aria-hidden="true">← </span>{t(ui.backToRoute)}</button>}
        <button onClick={() => window.print()}>{t(ui.print)}</button>
        <button className="primary" onClick={share}>{t(ui.share)}</button>
        <p role="status">{note && t(ui[note])}</p>
      </div>
      {/* The page header is not printed, so the sheet carries its own logo. */}
      <p className="brand print-only"><Logo /> <span>Atlas</span></p>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p className="report-goal">{goal}</p>
      <p className="muted">{day(report.day)}{exam && `. ${t(ui.examShort)}: ${day(exam)}`}</p>
      {blocks.map((b) => {
        const List = b.ordered ? 'ol' : 'ul'
        return (
          <section key={b.title.ru}>
            <h2>{t(b.title)}</h2>
            <List aria-label={t(b.title)}>{b.items.map((item, i) => <li key={`${i}-${item}`}>{item}</li>)}</List>
          </section>
        )
      })}
      <p className="muted">{t(ui.reportNote)}</p>
    </main>
  )
}

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { currentSkill } from '../core/diagnosis'
import { isReportLink, readLink } from '../core/link'
import { today } from '../core/plan'
import { dataset } from '../data/dataset'
import { validate } from '../data/validate'
import { ui } from '../i18n'
import { planStart, useApp } from '../store'
import { CheckPanel, RepeatPanel } from './CheckPanel'
import { GoalPicker } from './GoalPicker'
import { Header } from './Header'
import { useIsPhone, useT } from './hooks'
import { LensView } from './LensView'
import { PathMap } from './PathMap'
import { ReportView } from './ReportView'
import { RepairView } from './RepairView'
import { RoutePanel } from './RoutePanel'
import { TopicCard } from './TopicCard'

const datasetErrors = validate(dataset)

const onHash = (changed: () => void) => {
  window.addEventListener('hashchange', changed)
  return () => window.removeEventListener('hashchange', changed)
}

export function App({ errors = datasetErrors }: { errors?: string[] }) {
  const t = useT()
  const isPhone = useIsPhone()
  const app = useApp()
  const { lang, session, selected, repeating, report, setLang } = app
  const hash = useSyncExternalStore(onHash, () => location.hash)
  const shared = useMemo(() => readLink(dataset, hash), [hash])
  useEffect(() => { if (shared) setLang(shared.lang) }, [shared, setLang])
  const [started, setStarted] = useState(false)
  const [repair, setRepair] = useState(false)
  if (session && !started) setStarted(true)
  useEffect(() => { document.documentElement.lang = lang }, [lang])

  if (errors.length) {
    return (
      <main className="picker" role="alert">
        <h1>{t(ui.dataError)}</h1>
        <ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul>
      </main>
    )
  }
  if (shared) return <><Header shared /><ReportView key={hash} report={shared} shared /></>
  if (isReportLink(hash)) {
    return (
      <>
        <Header shared />
        <main className="picker" role="alert"><p>{t(ui.brokenLink)}</p><a href="#">{t(ui.openSite)}</a></main>
      </>
    )
  }
  if (repair) return <><Header onExitRepair={() => setRepair(false)} /><RepairView key={app.studentId} onRoute={(goalId) => { app.pickGoal(goalId); setRepair(false) }} /></>
  if (!session) return <><Header /><GoalPicker returning={started} onRepair={() => { setStarted(true); setRepair(true) }} /></>

  if (report) {
    const { studentId, exams } = app
    const now = { studentId, session, lang, day: today(), start: planStart(app), exam: exams[studentId] || null }
    return <><Header /><ReportView report={now} /></>
  }

  const asking = currentSkill(session)
  const panel = asking ? <CheckPanel session={session} skillId={asking} />
    : repeating ? <RepeatPanel skillId={repeating} />
    : <RoutePanel session={session} />
  return (
    <>
      <Header />
      <main className="work">
        {isPhone ? <LensView session={session} /> : <PathMap session={session} />}
        <aside className={asking || repeating ? 'side' : 'side done'}>
          {selected && <TopicCard session={session} id={selected} />}
          {panel}
        </aside>
      </main>
    </>
  )
}

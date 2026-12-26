import { useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { currentSkill } from '../core/diagnosis'
import { isReportLink, readLink } from '../core/link'
import { today } from '../core/plan'
import { currentLocation, navigate, onNavigation, pageAt, repairPath } from '../core/navigation'
import { dataset } from '../data/dataset'
import { validate } from '../data/validate'
import { ui } from '../i18n'
import { hasRepair, planStart, useApp } from '../store'
import { CheckPanel, RepeatPanel } from './CheckPanel'
import { DominoView } from './DominoView'
import { GoalPicker } from './GoalPicker'
import { Header } from './Header'
import { useIsPhone, useT } from './hooks'
import { PathMap } from './PathMap'
import { ReportView } from './ReportView'
import { RepairView } from './RepairView'
import { RoutePanel } from './RoutePanel'
import { TopicCard } from './TopicCard'

const datasetErrors = validate(dataset)

export function App({ errors = datasetErrors }: { errors?: string[] }) {
  const t = useT()
  const isPhone = useIsPhone()
  const app = useApp()
  const { lang, session, selected, repeating, setLang, restoreRoute } = app
  const address = useSyncExternalStore(onNavigation, currentLocation)
  const [pathname, hashPart] = address.split('#')
  const hash = hashPart === undefined ? '' : `#${hashPart}`
  const page = useMemo(() => pageAt(pathname), [pathname])
  const student = 'studentId' in page ? dataset.students.find((s) => s.id === page.studentId) : undefined
  const valid = page.kind === 'home' || page.kind === 'start' || (student && ('goalId' in page ? student.goals?.includes(page.goalId) : hasRepair(student.id)))
  const shared = useMemo(() => readLink(dataset, hash), [hash])
  useEffect(() => { if (shared) setLang(shared.lang) }, [shared, setLang])
  useEffect(() => {
    if (!shared && !isReportLink(hash) && valid && 'studentId' in page) restoreRoute(page.studentId, 'goalId' in page ? page.goalId : undefined)
  }, [page, valid, shared, hash, restoreRoute])
  const [started, setStarted] = useState(false)
  const [wide, setWide] = useState(false)
  if (session && !started) setStarted(true)
  // Before anything is measured: Kazakh numbers have a font of their own.
  useLayoutEffect(() => { document.documentElement.lang = lang }, [lang])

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
        <main className="picker" role="alert"><p>{t(ui.brokenLink)}</p><a href="/" onClick={(e) => { e.preventDefault(); navigate('/') }}>{t(ui.openSite)}</a></main>
      </>
    )
  }
  if (!valid) return <><Header shared /><main className="picker" role="alert"><h1>{t(ui.pageMissing)}</h1><a href="/" onClick={(e) => { e.preventDefault(); navigate('/') }}>{t(ui.home)}</a></main></>
  if (page.kind === 'home') return <><Header /><GoalPicker returning={started} onRepair={() => { setStarted(true); navigate(repairPath(app.studentId)) }} /></>
  if ('studentId' in page && app.studentId !== page.studentId || 'goalId' in page && session?.goalId !== page.goalId) {
    return <><Header shared /><main className="picker" aria-busy="true">{t(ui.loading)}</main></>
  }
  if (page.kind === 'start') return <><Header /><DominoView session={null} /></>
  if (page.kind === 'repair') return <><Header onExitRepair={() => navigate('/')} /><RepairView key={app.studentId} onRoute={app.pickGoal} /></>
  if (!session) return null
  if (page.kind === 'domino') return <><Header /><DominoView session={session} /></>

  if (page.kind === 'report') {
    const { studentId, exams } = app
    const now = { studentId, session, lang, day: today(), start: planStart(app), exam: exams[studentId] || null }
    return <><Header /><ReportView report={now} /></>
  }

  const asking = currentSkill(session)
  const full = wide && isPhone
  const panel = asking ? <CheckPanel session={session} skillId={asking} />
    : repeating ? <RepeatPanel skillId={repeating} />
    : <RoutePanel session={session} />
  return (
    <>
      <Header />
      <main className="work">
        <PathMap session={session} full={full} setFull={setWide} />
        <aside className={asking || repeating ? 'side' : 'side done'} inert={full}>
          {selected && !full && <TopicCard session={session} id={selected} />}
          {panel}
        </aside>
      </main>
    </>
  )
}

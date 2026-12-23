import { useEffect, useState } from 'react'
import { currentSkill } from '../core/diagnosis'
import { dataset } from '../data/dataset'
import { validate } from '../data/validate'
import { ui } from '../i18n'
import { useApp } from '../store'
import { CheckPanel, RepeatPanel } from './CheckPanel'
import { GoalPicker } from './GoalPicker'
import { Header } from './Header'
import { useIsPhone, useT } from './hooks'
import { LensView } from './LensView'
import { PathMap } from './PathMap'
import { ReportView } from './ReportView'
import { RoutePanel } from './RoutePanel'
import { TopicCard } from './TopicCard'

const datasetErrors = validate(dataset)

export function App({ errors = datasetErrors }: { errors?: string[] }) {
  const t = useT()
  const isPhone = useIsPhone()
  const { lang, session, selected, repeating, report } = useApp()
  const [started, setStarted] = useState(false)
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
  if (!session) return <><Header /><GoalPicker returning={started} /></>

  if (report) return <><Header /><ReportView session={session} /></>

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

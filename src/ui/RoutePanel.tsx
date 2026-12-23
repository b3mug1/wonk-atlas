import { route, type Session } from '../core/diagnosis'
import { ui } from '../i18n'
import { graph, skillOf, useApp } from '../store'
import { useFocusOn, useT } from './hooks'

export function RoutePanel({ session }: { session: Session }) {
  const t = useT()
  const heading = useFocusOn(session.goalId)
  const selected = useApp((s) => s.selected)
  const { steps, unverified, noGaps } = route(graph, session)
  const isFoundation = graph.prereqs(session.goalId).length === 0

  return (
    <section className="panel">
      <h2 ref={heading} tabIndex={-1}>{t(ui.routeTitle)}</h2>
      {steps.length > 1 && <p className="lead">{t(ui.whatNext)}</p>}
      {isFoundation ? <p className="lead">{t(ui.foundation)}</p> : noGaps && <p className="lead">{t(ui.noGaps)}</p>}
      {session.asked.length > 0 && <p className="muted">{t(ui.byShortCheck)}</p>}
      <ol className="steps" aria-label={t(ui.routeTitle)}>
        {steps.map((id, i) => {
          const next = steps.find((s) => graph.prereqs(s).includes(id))
          return (
            <li key={id} className={id === selected ? 'selected' : undefined}>
              <span className="num" aria-hidden="true">{i + 1}</span>
              <div>
                {i === 0 && <p className="start">{t(ui.startHere)}</p>}
                <h3>{t(skillOf(id).title)}</h3>
                <p className="muted">
                  {next ? `${t(ui.neededFor)} «${t(skillOf(next).title)}»` : t(ui.goal)}
                </p>
                <p>{t(skillOf(id).material)}</p>
              </div>
            </li>
          )
        })}
      </ol>
      {unverified.length > 0 && <>
        <h3>{t(ui.check)}</h3>
        <p className="muted">{t(ui.unverifiedHint)}</p>
        <ul className="unverified" aria-label={t(ui.check)}>
          {unverified.map((id) => <li key={id}>{t(skillOf(id).title)}</li>)}
        </ul>
      </>}
    </section>
  )
}

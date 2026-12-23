import type { Session } from '../core/diagnosis'
import { mapOf, wayUp } from '../core/map'
import { displayStatus } from '../core/view'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, skillOf, useApp } from '../store'
import { useT } from './hooks'
import { StatusIcon } from './StatusIcon'

/** Why the topic selected on the map matters: its way to the goal, link by link. */
export function TopicCard({ session, id }: { session: Session; id: string }) {
  const t = useT()
  const { select, expanded } = useApp()
  const status = displayStatus(graph, session, id)
  // The same way the map highlights; topics outside the map fall back to the whole graph.
  const drawn = wayUp(id, session.goalId, mapOf(graph, dataset.edges, session, expanded).links)
  const way = drawn.length ? drawn : wayUp(id, session.goalId, dataset.edges)
  const close = () => {
    select(null)
    document.querySelector<HTMLElement>('.panel h2')?.focus()
  }
  return (
    <section className="topic" aria-live="polite">
      <button className="ghost close" aria-label={t(ui.close)} onClick={close}>×</button>
      <h3>{t(skillOf(id).title)}</h3>
      <p className="status"><StatusIcon status={status} />{t(ui[status])}</p>
      {!!skillOf(id).dependents && <p>{t(ui.dependents)}: {skillOf(id).dependents}</p>}
      {way.length > 1 && <>
        <p><strong>{t(ui.wayToGoal)}</strong></p>
        <ol className="way" aria-label={t(ui.wayToGoal)}>
          {way.map((step, i) => {
            const link = dataset.edges.find((e) => e.from === step && e.to === way[i + 1])
            return (
              <li key={step}>
                <strong>{t(skillOf(step).title)}</strong>
                {link?.why && <p>{t(link.why)}.</p>}
                {link?.proposed && <span className="ai">{t(ui.proposed)}</span>}
              </li>
            )
          })}
        </ol>
      </>}
    </section>
  )
}

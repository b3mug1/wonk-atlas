import type { Session } from '../core/diagnosis'
import { mapOf, wayOnMap, wayUp } from '../core/map'
import { displayStatus } from '../core/view'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, skillOf, useApp } from '../store'
import { useT } from './hooks'
import { StatusIcon } from './StatusIcon'
import { WayList } from './WayList'

/** Why the topic selected on the map matters: its way to the goal, link by link. */
export function TopicCard({ session, id }: { session: Session; id: string }) {
  const t = useT()
  const { select, expanded } = useApp()
  const status = displayStatus(graph, session, id)
  // The same way the map highlights; topics outside the map fall back to the whole graph.
  const drawn = wayOnMap(mapOf(graph, dataset.edges, session, expanded), id, session.goalId)
  const way = drawn.length ? drawn : wayUp(id, session.goalId, dataset.edges)
  const close = () => {
    select(null)
    // On the whole-screen map of a phone the panel is out of reach, so the focus goes back to the card.
    const card = document.querySelector<HTMLElement>(`.map.full [data-id="${id}"] button`)
    if (card) card.focus({ preventScroll: true })
    else document.querySelector<HTMLElement>('.panel h2')?.focus()
  }
  return (
    <section className="topic" aria-live="polite">
      <button className="ghost close" aria-label={t(ui.close)} onClick={close}>×</button>
      <h3>{t(skillOf(id).title)}</h3>
      <p className="status"><StatusIcon status={status} />{t(ui[status])}</p>
      {!!skillOf(id).dependents && <p>{t(ui.dependents)}: {skillOf(id).dependents}</p>}
      {way.length > 1 && <>
        <p><strong>{t(ui.wayToGoal)}</strong></p>
        <WayList way={way} />
      </>}
    </section>
  )
}

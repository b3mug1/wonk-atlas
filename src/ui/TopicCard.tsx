import type { Session } from '../core/diagnosis'
import { displayStatus } from '../core/view'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, skillOf, useApp } from '../store'
import { useT } from './hooks'
import { StatusIcon } from './StatusIcon'

/** Why the topic selected on the map matters. */
export function TopicCard({ session, id }: { session: Session; id: string }) {
  const t = useT()
  const select = useApp((s) => s.select)
  const status = displayStatus(graph, session, id)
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
      <ul>
        {dataset.edges.filter((e) => e.from === id).map((e) => (
          <li key={e.to}><span className="muted">{t(ui.neededFor)} «{t(skillOf(e.to).title)}».</span>{e.why && ` ${t(e.why)}.`}{e.proposed && <span className="ai">{t(ui.proposed)}</span>}</li>
        ))}
      </ul>
    </section>
  )
}

import { useEffect, useRef } from 'react'
import type { Session } from '../core/diagnosis'
import { displayStatus } from '../core/view'
import { ui } from '../i18n'
import { graph, isProposed, skillOf, useApp } from '../store'
import { useT } from './hooks'
import { StatusIcon } from './StatusIcon'

/** Phone view: one topic with its neighbours instead of the whole map. */
export function LensView({ session }: { session: Session }) {
  const t = useT()
  const { selected, select } = useApp()
  const id = selected ?? session.goalId
  // The pressed button disappears when the topic changes, so focus follows the topic.
  const center = useRef<HTMLDivElement>(null)
  const shown = useRef(id)
  useEffect(() => {
    if (shown.current !== id) center.current?.focus()
    shown.current = id
  }, [id])
  const status = displayStatus(graph, session, id)

  const neighbours = (title: string, ids: string[]) => ids.length > 0 && (
    <div>
      <h3>{title}</h3>
      <ul>
        {ids.map((n) => {
          const s = displayStatus(graph, session, n)
          return (
            <li key={n}>
              <button onClick={() => select(n === session.goalId ? null : n)}>
                <StatusIcon status={s} />
                <span>{t(skillOf(n).title)}<small>{t(ui[s])}{(isProposed(n, id) || isProposed(id, n)) && `. ${t(ui.proposed)}`}</small></span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
  return (
    <section className="lens" aria-label={t(ui.map)}>
      {selected && <button className="ghost" onClick={() => select(null)}>← {t(ui.backToGoal)}</button>}
      {selected && neighbours(t(ui.opensNext), graph.unlocks(id))}
      <div ref={center} tabIndex={-1} className={`lens-center is-${status}`}>
        <StatusIcon status={status} />
        <span><strong>{t(skillOf(id).title)}</strong><small>{t(ui[status])}</small></span>
      </div>
      {neighbours(t(ui.needFirst), graph.prereqs(id))}
    </section>
  )
}

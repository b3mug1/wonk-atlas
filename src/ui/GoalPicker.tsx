import { useEffect, useRef, useState } from 'react'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, skillOf, useApp } from '../store'
import { useT } from './hooks'

export function GoalPicker({ returning }: { returning: boolean }) {
  const t = useT()
  const pickGoal = useApp((s) => s.pickGoal)
  const [query, setQuery] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (returning) heading.current?.focus() }, [returning])
  const needle = query.trim().toLowerCase()
  const found = needle ? dataset.skills.filter((s) => t(s.title).toLowerCase().includes(needle)) : []

  return (
    <main className="picker">
      <h1 ref={heading} tabIndex={-1}>{t(ui.pickTitle)}</h1>
      <p className="lead">{t(ui.pickHint)}</p>
      <ul className="goals">
        {dataset.goals.map((id) => (
          <li key={id}>
            <button className="goal-card" onClick={() => pickGoal(id)}>
              <strong>{t(skillOf(id).title)}</strong>
              <small>{t(ui.needFirst)}: {graph.prereqs(id).map((p) => t(skillOf(p).title).toLowerCase()).join(', ')}</small>
            </button>
          </li>
        ))}
      </ul>
      <label className="search">
        {t(ui.search)}
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {needle && (found.length ? (
        <ul className="found">
          {found.map((s) => <li key={s.id}><button onClick={() => pickGoal(s.id)}>{t(s.title)}</button></li>)}
        </ul>
      ) : <p className="muted">{t(ui.nothingFound)}</p>)}
    </main>
  )
}

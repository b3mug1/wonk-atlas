import { preview, startSession } from '../core/diagnosis'
import { SELF } from '../core/navigation'
import { ui } from '../i18n'
import { graph, profileOf, skillOf, useApp } from '../store'
import { useT } from './hooks'
import { SubjectTag } from './Subject'

const ROW = 72
const SWING = [28, 60, 84, 60]
const x = (i: number) => SWING[i % SWING.length]

/** The way to a goal, climbing from the first foundation up to the goal. */
export function PathPreview({ goalId }: { goalId: string }) {
  const t = useT()
  const { studentId, passed } = useApp()
  const stops = preview(graph, startSession(graph, goalId, profileOf(studentId, passed)))
  const height = stops.length * ROW
  const y = (i: number) => height - ROW / 2 - i * ROW
  const line = stops.map((_, i) => i === 0
    ? `M${x(0)} ${y(0)}`
    : `C${x(i - 1)} ${y(i - 1) - ROW / 2} ${x(i)} ${y(i) + ROW / 2} ${x(i)} ${y(i)}`).join(' ')

  return (
    <section className="climb">
      {/* The key restarts the climb for every goal. */}
      <div className="climb-path" key={`${studentId}-${goalId}`} style={{ height }}>
        <svg width="112" height={height} aria-hidden="true">
          <path className="climb-line" d={line} pathLength={1} />
          <path className="climb-light" d={line} pathLength={1} />
        </svg>
        <ol aria-label={`${t(ui.pathTo)}: ${t(skillOf(goalId).title)}`}>
          {stops.map(({ id, known }, i) => {
            const goal = i === stops.length - 1
            return (
              <li key={id} className={goal ? 'goal' : known ? undefined : 'unknown'}
                style={{ top: y(i) - ROW / 2, height: ROW, '--x': `${x(i)}px`, '--i': i } as React.CSSProperties}>
                <span className="dot" aria-hidden="true">{goal ? '★' : known ? i + 1 : '?'}</span>
                <span className="label">{t(skillOf(id).title)}<small>{skillOf(goalId).subject ? <SubjectTag id={id} /> : <>{skillOf(id).grade}{t(ui.grade)}</>}</small></span>
              </li>
            )
          })}
        </ol>
      </div>
      <p>{t(studentId === SELF ? ui.pathSelf : stops[0].known && stops.length > 1 ? ui.pathKnown : ui.pathUnknown)}</p>
    </section>
  )
}

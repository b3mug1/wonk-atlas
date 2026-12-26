import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { skillOf } from '../store'
import { useT } from './hooks'

/** Topics from a foundation up to the goal, with the reason for every link. */
export function WayList({ way }: { way: string[] }) {
  const t = useT()
  return (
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
  )
}

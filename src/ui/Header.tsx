import type { Lang } from '../core/types'
import { dataset } from '../data/dataset'
import { repairUi } from '../data/repairs'
import { ui } from '../i18n'
import { useApp } from '../store'
import { useT } from './hooks'
import { Logo } from './Logo'

const languages: [Lang, string][] = [['ru', 'RU'], ['kk', 'ҚАЗ']]

/** `shared`: a report opened from a link belongs to someone else, so there is nothing to switch. */
export function Header({ shared = false, onExitRepair }: { shared?: boolean; onExitRepair?: () => void }) {
  const t = useT()
  const { lang, setLang, studentId, setStudent, goalId, reset } = useApp()
  const own = (goalId || onExitRepair) && !shared
  return (
    <header className="header">
      <p className="brand"><Logo /> <span>Atlas</span></p>
      <span className="demo">{t(ui.demoData)}</span>
      <div className="controls">
        {own && <button className="ghost" onClick={onExitRepair ?? reset}>{t(onExitRepair ? repairUi.home : ui.reset)}</button>}
        {own && <select aria-label={t(ui.student)} value={studentId} onChange={(e) => setStudent(e.target.value)}>
          {dataset.students.map((s) => <option key={s.id} value={s.id}>{t(s.name)}</option>)}
        </select>}
        <div className="langs" role="group" aria-label={t(ui.language)}>
          {languages.map(([id, label]) => (
            <button key={id} aria-pressed={lang === id} onClick={() => setLang(id)}>{label}</button>
          ))}
        </div>
      </div>
    </header>
  )
}

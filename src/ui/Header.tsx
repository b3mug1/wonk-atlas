import type { Lang } from '../core/types'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { useApp } from '../store'
import { useT } from './hooks'
import { Logo } from './Logo'

const languages: [Lang, string][] = [['ru', 'RU'], ['kk', 'ҚАЗ']]

export function Header() {
  const t = useT()
  const { lang, setLang, studentId, setStudent, goalId, reset } = useApp()
  return (
    <header className="header">
      <p className="brand"><Logo /> <span>Atlas</span></p>
      <span className="demo">{t(ui.demoData)}</span>
      <div className="controls">
        {goalId && <button className="ghost" onClick={reset}>{t(ui.reset)}</button>}
        {goalId && <select aria-label={t(ui.student)} value={studentId} onChange={(e) => setStudent(e.target.value)}>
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

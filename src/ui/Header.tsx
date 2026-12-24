import type { Lang } from '../core/types'
import { repairUi } from '../data/repairs'
import { navigate, pageAt } from '../core/navigation'
import { ui } from '../i18n'
import { useApp } from '../store'
import { useT } from './hooks'
import { Logo } from './Logo'
import { StudentPicker } from './StudentPicker'

const languages: [Lang, string][] = [['ru', 'RU'], ['kk', 'ҚАЗ']]

/** `shared`: a report opened from a link belongs to someone else, so there is nothing to switch. */
export function Header({ shared = false, onExitRepair }: { shared?: boolean; onExitRepair?: () => void }) {
  const t = useT()
  const { lang, setLang, reset } = useApp()
  const own = ['learn', 'report', 'repair', 'domino', 'start'].includes(pageAt(location.pathname).kind) && !shared
  return (
    <header className="header">
      <a className="brand brand-home" href="/" aria-label={t(ui.home)} onClick={(e) => {
        if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { e.preventDefault(); navigate('/') }
      }}><Logo /> <span>Atlas</span></a>
      <span className="demo">{t(ui.demoData)}</span>
      <div className="controls">
        {own && <button className="ghost" onClick={onExitRepair ?? reset}>{t(onExitRepair ? repairUi.home : ui.reset)}</button>}
        {own && <StudentPicker />}
        <div className="langs" role="group" aria-label={t(ui.language)}>
          {languages.map(([id, label]) => (
            <button key={id} aria-pressed={lang === id} onClick={() => setLang(id)}>{label}</button>
          ))}
        </div>
      </div>
    </header>
  )
}

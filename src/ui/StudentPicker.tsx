import { useEffect, useId, useRef, useState } from 'react'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { pageAt } from '../core/navigation'
import type { Student } from '../core/types'
import { hasRepair, useApp } from '../store'
import { useT } from './hooks'

/** Select-only combobox: keyboard navigation stays on the trigger. */
export function StudentPicker() {
  const t = useT()
  const { studentId, setStudent } = useApp()
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  // The worked example is there only for some students.
  const students = pageAt(location.pathname).kind === 'repair' ? dataset.students.filter((s) => hasRepair(s.id)) : dataset.students
  const letter = (s: Student) => (s.self ? '★' : t(s.name).slice(0, 1))
  const selected = students.findIndex((s) => s.id === studentId)
  const [active, setActive] = useState(selected)
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  const choose = (index: number) => { setOpen(false); setStudent(students[index].id) }
  return (
    <div className="student-picker" ref={root} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <button role="combobox" aria-label={t(ui.student)} aria-haspopup="listbox" aria-expanded={open}
        aria-controls={id} aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => { setActive(selected); setOpen(!open) }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' || e.key === 'Tab') { setOpen(false); return }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setActive(open ? (active + (e.key === 'ArrowDown' ? 1 : -1) + students.length) % students.length : selected)
            setOpen(true)
          } else if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault(); setActive(e.key === 'Home' ? 0 : students.length - 1); setOpen(true)
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            if (open) choose(active)
            else { setActive(selected); setOpen(true) }
          }
        }}>
        <span className="student-avatar" aria-hidden="true">{letter(students[selected])}</span>
        <span>{t(students[selected].name)}</span>
        <svg className={open ? 'student-chevron open' : 'student-chevron'} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
      </button>
      {open && <ul id={id} role="listbox" aria-label={t(ui.student)} className="student-options">
        {students.map((student, i) => <li key={student.id} id={`${id}-${i}`} role="option" aria-selected={student.id === studentId}
          className={active === i ? 'highlighted' : undefined} onPointerMove={() => setActive(i)}
          onMouseDown={(e) => e.preventDefault()} onClick={() => choose(i)}>
          <span className="student-avatar" aria-hidden="true">{letter(student)}</span>
          <span><strong>{t(student.name)}</strong><small>{student.self ? t(ui.onlyAnswers) : `${student.grade} ${t(ui.grade)}`}</small></span>
          {student.id === studentId && <span className="student-check" aria-hidden="true">✓</span>}
        </li>)}
      </ul>}
    </div>
  )
}

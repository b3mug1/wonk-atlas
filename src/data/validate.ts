import type { Dataset, L10n } from '../core/types'

/** Problems in the dataset, in plain words. Empty means it is safe to use. */
export function validate(d: Dataset): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  for (const s of d.skills) {
    if (ids.has(s.id)) errors.push(`Повторяется навык ${s.id}`)
    ids.add(s.id)
  }
  const exists = (id: string, where: string) => {
    if (!ids.has(id)) errors.push(`Нет навыка ${id} (${where})`)
  }
  const translated = (t: L10n, where: string) => {
    if (!t.ru.trim() || !t.kk.trim()) errors.push(`Нет перевода: ${where}`)
  }

  if (!d.students.length) errors.push('Нет учеников')
  if (!d.goals.length) errors.push('Нет целей')
  d.skills.forEach((s) => [s.title, s.material].forEach((t) => translated(t, s.id)))
  d.edges.forEach((e) => {
    exists(e.from, `связь с ${e.to}`)
    exists(e.to, `связь с ${e.from}`)
    if (e.why) translated(e.why, `${e.from} → ${e.to}`)
  })
  d.goals.forEach((id) => exists(id, 'цель'))
  d.students.forEach((s) => {
    translated(s.name, s.id)
    if (s.goal) translated(s.goal, s.id)
    const mentioned = [...Object.keys(s.statuses), ...Object.keys(s.evidence ?? {}), ...(s.assumed ?? []), ...(s.goals ?? [])]
    mentioned.forEach((id) => exists(id, s.id))
    Object.values(s.evidence ?? {}).forEach((note) => translated(note, s.id))
  })
  d.questions.forEach((q) => {
    exists(q.skillId, 'вопрос')
    for (const v of q.again ? [q, q.again] : [q]) {
      ;[v.text, ...v.options].forEach((t) => translated(t, `вопрос ${q.skillId}`))
      for (const lang of ['ru', 'kk'] as const) {
        if (new Set(v.options.map((o) => o[lang])).size < v.options.length) {
          errors.push(`Одинаковые варианты ответа (${lang}): вопрос ${q.skillId}`)
        }
      }
      if (!v.options[v.correct]) errors.push(`Нет верного варианта: вопрос ${q.skillId}`)
    }
  })

  // Any skill that something depends on may be asked about.
  const withQuestion = new Set(d.questions.map((q) => q.skillId))
  new Set(d.edges.map((e) => e.from)).forEach((id) => {
    if (!withQuestion.has(id)) errors.push(`Нет вопроса для навыка ${id}`)
  })

  const state = new Map<string, 'open' | 'done'>()
  const visit = (id: string, path: string[]) => {
    if (state.get(id) === 'done') return
    if (state.get(id) === 'open') {
      errors.push(`Цикл: ${[...path.slice(path.indexOf(id)), id].join(' → ')}`)
      return
    }
    state.set(id, 'open')
    d.edges.filter((e) => e.from === id).forEach((e) => visit(e.to, [...path, id]))
    state.set(id, 'done')
  }
  ids.forEach((id) => visit(id, []))
  return errors
}

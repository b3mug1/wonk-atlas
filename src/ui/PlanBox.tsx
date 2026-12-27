import { addDays, today, type Plan } from '../core/plan'
import { ui } from '../i18n'
import { useApp } from '../store'
import { useT } from './hooks'

export function PlanBox({ plan, total }: { plan: Plan | null; total: number }) {
  const t = useT()
  const { studentId, exams, setExam } = useApp()
  const exam = exams[studentId] ?? ''
  const afterToday = Boolean(exam) && exam > today()
  const fill = (text: string) => text
    .replace('{days}', String(plan?.days)).replace('{steps}', String(total))
    .replace('{perDay}', String(plan?.perDay)).replace('{free}', String((plan?.days ?? 0) - total))
  return (
    <div className="plan">
      <label>
        {t(ui.examDate)}
        <input type="date" min={addDays(today(), 1)} value={exam} onChange={(e) => setExam(e.target.value)} />
      </label>
      <p aria-live="polite">
        {plan && (plan.days === 0
          ? t(afterToday ? ui.planDoneToday : ui.planNoDays)
          : plan.late.length > 0 ? fill(t(ui.planLate)) : fill(t(ui.planFits)))}
      </p>
    </div>
  )
}

import type { Display } from '../core/view'

const shapes: Record<Display, React.ReactNode> = {
  goal: <path fill="currentColor" d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z" />,
  answered: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  mastered: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16.2 9.5" /></>,
  gap: <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.300L19.5 9m0-5v5h-5" />,
  in_progress: <><circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" /></>,
  needs_review: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  check: <><circle cx="12" cy="12" r="9" strokeDasharray="3 2.65" /><path d="M9.7 9.700a2.4 2.4 0 1 1 3.5 2.100c-.8.45-1.2.9-1.2 1.700m0 2.600v.1" /></>,
  notYet: <circle cx="12" cy="12" r="9" />,
}

/** Always shown next to a text label, so it is hidden from screen readers. */
export function StatusIcon({ status }: { status: Display }) {
  return (
    <svg className={`icon is-${status}`} viewBox="0 0 24 24" width="24" height="24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {shapes[status]}
    </svg>
  )
}

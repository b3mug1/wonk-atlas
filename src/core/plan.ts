/** Days are plain `YYYY-MM-DD` strings in the student's own time zone. */
const DAY = 86_400_000
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`)

export const addDays = (day: string, n: number) => new Date(utc(day) + n * DAY).toISOString().slice(0, 10)
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY)
export function today(): string {
  const d = new Date()
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10)
}

export interface Plan {
  /** Study days left before the test. */
  days: number
  dates: Record<string, string>
  /** Steps that do not fit at one step a day. */
  late: string[]
  /** Steps a day needed to finish everything; 0 when no days are left. */
  perDay: number
}

/** One step a day from `start` up to the day before the test. */
export function planOf(steps: string[], start: string, exam: string): Plan {
  const days = Math.max(0, daysBetween(start, exam))
  return {
    days,
    dates: Object.fromEntries(steps.slice(0, days).map((id, i) => [id, addDays(start, i)])),
    late: steps.slice(days),
    perDay: days ? Math.ceil(steps.length / days) : 0,
  }
}

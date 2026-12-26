/** The person at the screen, and the topic their check starts from. */
export const SELF = 'me'
export const SELF_GOAL = 'g8-solving-quadratic-equations'

export type Page =
  | { kind: 'home' | 'missing' }
  | { kind: 'start'; studentId: string }
  | { kind: 'repair'; studentId: string }
  | { kind: 'learn' | 'report' | 'domino'; studentId: string; goalId: string }

export const repairPath = (studentId: string) => `/repair/${encodeURIComponent(studentId)}`
export const goalPath = (studentId: string, goalId: string, report = false) =>
  `/${report ? 'report' : 'learn'}/${encodeURIComponent(studentId)}/${encodeURIComponent(goalId)}`

/** The choice of a topic for the domino. The short address is for a poster or a QR code. */
export const DOMINO = '/domino'
export const dominoPath = (studentId: string, goalId: string) => `/domino/${encodeURIComponent(studentId)}/${encodeURIComponent(goalId)}`

/** The URL selects the screen; saved progress supplies the answers on that screen. */
export function pageAt(path: string): Page {
  if (path === '/') return { kind: 'home' }
  try {
    const parts = path.replace(/\/$/, '').split('/').slice(1).map(decodeURIComponent)
    if (parts[0] === 'repair' && parts.length === 2 && parts[1]) return { kind: 'repair', studentId: parts[1] }
    if (parts[0] === 'domino' && parts.length === 1) return { kind: 'start', studentId: SELF }
    if ((parts[0] === 'learn' || parts[0] === 'report' || parts[0] === 'domino') && parts.length === 3 && parts[1] && parts[2]) {
      return { kind: parts[0], studentId: parts[1], goalId: parts[2] }
    }
  } catch { /* Malformed percent encoding is an unknown page. */ }
  return { kind: 'missing' }
}

const EVENT = 'atlas:navigate'
export const currentLocation = () => location.pathname + location.hash
export function navigate(path: string) {
  if (currentLocation() === path) return
  history.pushState(null, '', path)
  window.dispatchEvent(new Event(EVENT))
}
export function onNavigation(changed: () => void) {
  for (const event of ['popstate', 'hashchange', EVENT]) window.addEventListener(event, changed)
  return () => { for (const event of ['popstate', 'hashchange', EVENT]) window.removeEventListener(event, changed) }
}

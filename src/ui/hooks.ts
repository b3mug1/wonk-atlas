import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { L10n } from '../core/types'
import { tr } from '../i18n'
import { useApp } from '../store'

export function useT() {
  const lang = useApp((s) => s.lang)
  return (text: L10n) => tr(text, lang)
}

/** Moves focus to a heading when `key` changes, so keyboard and screen reader users follow the flow. */
export function useFocusOn(key: string) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => ref.current?.focus(), [key])
  return ref
}

/** Phones and tablets: the map needs a wide screen to stay readable. */
const PHONE = '(max-width: 1023px)'
export function useIsPhone() {
  return useSyncExternalStore(
    (notify) => {
      const query = matchMedia(PHONE)
      query.addEventListener('change', notify)
      return () => query.removeEventListener('change', notify)
    },
    () => matchMedia(PHONE).matches,
  )
}

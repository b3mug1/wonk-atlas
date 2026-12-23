import { useSyncExternalStore } from 'react'
import type { L10n } from '../core/types'
import { tr } from '../i18n'
import { useApp } from '../store'

export function useT() {
  const lang = useApp((s) => s.lang)
  return (text: L10n) => tr(text, lang)
}

const PHONE = '(max-width: 767px)'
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

import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { L10n, Lang } from '../core/types'
import { tr } from '../i18n'
import { useApp } from '../store'

export function useT() {
  const lang = useApp((s) => s.lang)
  return (text: L10n) => tr(text, lang)
}

/** Not every browser knows Kazakh month names, so they are written out here. */
const months: Record<Lang, string[]> = {
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  kk: ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'],
}
/** Formats a `YYYY-MM-DD` day, for example «24 декабря». */
export function useDay() {
  const lang = useApp((s) => s.lang)
  return (day: string) => `${Number(day.slice(8))} ${months[lang][Number(day.slice(5, 7)) - 1]}`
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

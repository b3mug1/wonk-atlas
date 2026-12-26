import type { Whole } from '../core/domino'

/** The whole graph is large, so it is loaded only for the domino screen. */
export async function loadWhole(): Promise<Whole> {
  const { default: raw } = await import('./whole.json')
  return {
    topics: (raw.topics as [string, number, string, string, string][]).map(([id, grade, subject, ru, kk]) => ({ id, grade, subject, title: { ru, kk } })),
    links: (raw.links as [number, number, number][]).map(([from, to, approved]) => [from, to, approved === 1]),
  }
}

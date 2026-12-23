// Cuts the part of the WONK graph the app needs.
// Usage: node scripts/build-data.mjs <folder with concepts.json and students.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
const read = (name) => JSON.parse(readFileSync(join(dir, name), 'utf8'))
const { nodes, links } = read('concepts.json')
const slice = readFileSync(new URL('./slice.txt', import.meta.url), 'utf8').split(/\s+/).filter(Boolean)
const full = (id) => `concept:math/${id}`
const short = (id) => id.replace('concept:math/', '')

const byId = new Map(nodes.map((n) => [n.id, n]))
const dependents = new Map()
for (const l of links) dependents.set(l.target, [...(dependents.get(l.target) ?? []), l.source])
const countDependents = (id) => {
  const seen = new Set()
  const walk = (x) => (dependents.get(x) ?? []).forEach((d) => { if (!seen.has(d)) { seen.add(d); walk(d) } })
  walk(id)
  return seen.size
}
const video = (n, lang) => {
  const own = n.videos.filter((v) => v.lang === lang)
  const v = own.find((x) => x.type === 'explanation') ?? own[0]
  return v && { title: v.title, url: v.url, lang }
}

const skills = slice.map((id) => {
  const n = byId.get(full(id))
  if (!n) throw new Error(`No concept ${id}`)
  return {
    id, grade: n.grade, title: { ru: n.title_ru, kk: n.title_kk }, about_ru: n.about_ru,
    dependents: countDependents(n.id), video: { ru: video(n, 'ru'), kk: video(n, 'kk') },
  }
})
const inSlice = new Set(slice.map(full))
const edges = links.filter((l) => inSlice.has(l.source) && inSlice.has(l.target))
  .map((l) => ({ from: short(l.target), to: short(l.source), why_ru: l.why_ru || null, approved: l.status === 'approved' }))

const students = read('students.json').map((s) => {
  const all = Object.entries(s.concepts)
  const confirmed = all.filter(([, c]) => c.evidence_count > 0)
  const assumed = all.filter(([, c]) => c.evidence_count === 0)
  const gaps = (list) => list.filter(([, c]) => c.status === 'gap').length
  const kept = (list) => list.filter(([id]) => inSlice.has(id))
  return {
    id: s.id, name: s.name, grade: s.grade, goals: s.target_concepts.map(short),
    statuses: Object.fromEntries(kept(confirmed).map(([id, c]) => [short(id), c.status])),
    assumed: kept(assumed).filter(([, c]) => c.status !== 'mastered').map(([id]) => short(id)),
    confirmedGaps: gaps(confirmed), assumedGaps: gaps(assumed),
  }
})
writeFileSync(new URL('../src/data/wonk.json', import.meta.url), JSON.stringify({ skills, edges, students }, null, 1) + '\n')
console.log(`${skills.length} skills, ${edges.length} links, ${students.length} students`)

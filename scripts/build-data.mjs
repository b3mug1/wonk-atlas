// Cuts the part of the WONK graph the app needs, and packs the whole graph for the domino screen.
// Usage: node scripts/build-data.mjs <folder with concepts.json and students.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
const read = (name) => JSON.parse(readFileSync(join(dir, name), 'utf8'))
const { nodes, links } = read('concepts.json')
const slice = readFileSync(new URL('./slice.txt', import.meta.url), 'utf8').split(/\s+/).filter(Boolean)
/** Topics of other subjects a check can start from. */
const goals = ['chemistry/g8-mole-and-molar-mass', 'physics/g8-lenses-images', 'physics/g10-projectile-motion'].map((id) => `concept:${id}`)
const full = (id) => `concept:math/${id}`
const short = (id) => id.replace(/^concept:[^/]+\//, '')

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

/** What a topic relies on: its own subject first, and there what carries more of the graph, so a foundation never comes after what stands on it. */
const under = (id) => links.filter((l) => l.source === id)
  .sort((a, b) => (byId.get(b.target).domain === byId.get(id).domain) - (byId.get(a.target).domain === byId.get(id).domain) || countDependents(b.target) - countDependents(a.target))
/** The check of chemistry and physics goes one step down in the subject itself. The maths below is in the slice. */
const outside = [...new Set([...goals, ...goals.flatMap((id) => under(id).map((l) => l.target))])].filter((id) => byId.get(id).domain !== 'math')
const kept = [...slice.map(full), ...outside]
const inSlice = new Set(kept)
const skills = kept.map((id) => {
  const n = byId.get(id)
  if (!n) throw new Error(`No concept ${id}`)
  /** What else a topic of another subject relies on: nobody asks about it here, and the app says so. */
  const also = under(id).filter((l) => !inSlice.has(l.target)).map((l) => byId.get(l.target))
  return {
    id: short(id), ...(n.domain !== 'math' && { subject: n.domain, also: also.map((o) => ({ grade: o.grade, title: { ru: o.title_ru, kk: o.title_kk } })) }), grade: n.grade, title: { ru: n.title_ru, kk: n.title_kk }, about_ru: n.about_ru,
    dependents: countDependents(n.id), video: { ru: video(n, 'ru'), kk: video(n, 'kk') },
  }
})
const edges = [...links.filter((l) => !outside.includes(l.source)), ...outside.flatMap(under)].filter((l) => inSlice.has(l.source) && inSlice.has(l.target))
  .map((l) => ({ from: short(l.target), to: short(l.source), why_ru: l.why_ru || null, approved: l.status === 'approved' }))

// Goals added for the prototype. None of Aidana's own goals leads to her confirmed gap in the grade 8 identities.
const extraGoals = { 'aidana-10a': ['g10-trig-equations-basic'] }

const students = read('students.json').map((s) => {
  const all = Object.entries(s.concepts)
  const confirmed = all.filter(([, c]) => c.evidence_count > 0)
  const assumed = all.filter(([, c]) => c.evidence_count === 0)
  const gaps = (list) => list.filter(([, c]) => c.status === 'gap').length
  const own = (list) => list.filter(([id]) => inSlice.has(id))
  return {
    id: s.id, name: s.name, grade: s.grade, goals: [...s.target_concepts.map(short), ...(extraGoals[s.id] ?? [])],
    statuses: Object.fromEntries(own(confirmed).map(([id, c]) => [short(id), c.status])),
    assumed: own(assumed).filter(([, c]) => c.status !== 'mastered').map(([id]) => short(id)),
    confirmedGaps: gaps(confirmed), assumedGaps: gaps(assumed),
  }
})
writeFileSync(new URL('../src/data/wonk.json', import.meta.url), JSON.stringify({ skills, edges, students }, null, 1) + '\n')
// The whole graph: titles and links only. Topics that stand side by side on the screen go one after another.
const ordered = [...nodes].sort((a, b) => a.grade - b.grade || a.domain.localeCompare(b.domain) || a.strand.localeCompare(b.strand) || a.order - b.order)
const at = new Map(ordered.map((n, i) => [n.id, i]))
const rows = (list) => list.map((x) => JSON.stringify(x)).join(',\n')
const topics = ordered.map((n) => [n.id.replace('concept:', ''), n.grade, n.domain, n.title_ru, n.title_kk])
const pairs = links.map((l) => [at.get(l.target), at.get(l.source), l.status === 'approved' ? 1 : 0])
writeFileSync(new URL('../src/data/whole.json', import.meta.url), `{"topics":[\n${rows(topics)}\n],"links":[\n${rows(pairs)}\n]}\n`)
console.log(`whole graph: ${topics.length} topics, ${pairs.length} links`)
console.log(`${skills.length} skills, ${edges.length} links, ${students.length} students`)

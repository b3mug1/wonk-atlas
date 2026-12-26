import type { Topic } from './domino'

/** Everything here is measured in tile widths: a tile is 1 wide and 2 high. */
export const REACH = 2
/** How far a lit tile rises above the others. */
export const LIT = 0.7
const SPACE = 1.24, ROW = 1.5, BREAK = 0.4
/** Without a first tile the rows start this far from the tip, like the seats of a theatre. */
const STAGE = 9

/** Where a tile stands. It looks away from the tip of the fan and falls that way. */
export interface Spot { x: number; z: number; turn: number; row: number }
/** The rows of one grade: from the nearest to the farthest. */
export interface Band { grade: number; from: number; to: number }
export interface Fan { spots: Map<number, Spot>; bands: Band[]; rows: number }

/** From left to right. Maths stands in the middle, the subjects that rely on it are at its sides. */
export const SIDES = ['cs', 'physics', 'math', 'natural_science', 'chemistry', 'biology']

/** Grades go one after another away from the tip. With a first tile, every row knocks over the next one. */
export function fanOut(topics: Topic[], ids: number[], angle: number, wave?: { root: number; step: Map<number, number> }): Fan {
  const spots = new Map<number, Spot>()
  const bands: Band[] = []
  let radius = wave ? 0 : STAGE, row = 0
  if (wave) spots.set(wave.root, { x: 0, z: 0, turn: 0, row })
  const rest = ids.filter((i) => i !== wave?.root)
  for (const grade of [...new Set(rest.map((i) => topics[i].grade))].sort((a, b) => a - b)) {
    const here = rest.filter((i) => topics[i].grade === grade)
      .sort((a, b) => SIDES.indexOf(topics[a].subject) - SIDES.indexOf(topics[b].subject))
    const rows: { radius: number; room: number }[] = []
    let room = 0
    for (let r = radius + ROW + (bands.length ? BREAK : 0); room < here.length; r += ROW) {
      const fit = Math.max(1, Math.floor(angle * r / SPACE))
      rows.push({ radius: r, room: fit })
      room += fit
    }
    const free: Spot[] = []
    let before = 0
    for (const { radius: r, room: fit } of rows) {
      row++
      // The rows of a grade are filled evenly, so its edge has no holes.
      const n = Math.round((before + fit) / room * here.length) - Math.round(before / room * here.length)
      before += fit
      const apart = Math.min(angle / n, SPACE * 1.4 / r)
      for (let i = 0; i < n; i++) {
        const turn = (i - (n - 1) / 2) * apart
        free.push({ x: r * Math.sin(turn), z: -r * Math.cos(turn), turn, row })
      }
    }
    free.sort((a, b) => a.turn - b.turn)
    let taken = 0
    for (const subject of SIDES) {
      const same = here.filter((i) => topics[i].subject === subject)
      const places = free.slice(taken, taken += same.length)
      if (wave) {
        // Inside a subject, topics that are closer to the first one fall earlier.
        same.sort((a, b) => wave.step.get(a)! - wave.step.get(b)!)
        places.sort((a, b) => a.row - b.row)
      }
      same.forEach((id, i) => spots.set(id, places[i]))
    }
    radius = rows.at(-1)!.radius
    bands.push({ grade, from: rows[0].radius, to: radius })
  }
  return { spots, bands, rows: row }
}

export interface Camera {
  /** The point on the floor the camera looks at, and how far from it the camera is. */
  x: number; z: number; far: number
  /** 0 looks along the floor, π/2 looks straight down. */
  pitch: number
  /** Pixels in one tile width at that point, and where on the screen the point is. */
  scale: number; left: number; top: number
}

export function project(c: Camera, x: number, y: number, z: number): { x: number; y: number; scale: number } {
  const sin = Math.sin(c.pitch), cos = Math.cos(c.pitch), dz = z - c.z
  const scale = c.scale * c.far / Math.max(0.1, c.far - y * sin - dz * cos)
  return { x: c.left + scale * (x - c.x), y: c.top - scale * (y * cos - dz * sin), scale }
}

export const between = (a: Camera, b: Camera, p: number): Camera => {
  const mix = (from: number, to: number) => from + (to - from) * p
  const grow = (from: number, to: number) => from * (to / from) ** p
  return {
    x: mix(a.x, b.x), z: mix(a.z, b.z), far: grow(a.far, b.far), pitch: mix(a.pitch, b.pitch),
    scale: grow(a.scale, b.scale), left: mix(a.left, b.left), top: mix(a.top, b.top),
  }
}

/** A point of a tile that has fallen: `along` from its foot to its far end, `side` from its middle to its edge. */
export const fallen = ({ x, z, turn }: Spot, along: number, side: number) => ({
  x: x + Math.sin(turn) * along + Math.cos(turn) * side,
  z: z - Math.cos(turn) * along + Math.sin(turn) * side,
})

/** The line over the far end of the last row, lit or not: the names of the subjects float above it. */
export function rimOf({ spots, bands }: Fan) {
  const edge = Math.max(...[...spots.values()].map((s) => Math.abs(s.turn))) + 0.04, radius = (bands.at(-1)?.to ?? 0) + REACH + 0.1
  return Array.from({ length: 41 }, (_, i) => (i / 20 - 1) * edge).map((turn) => ({ x: radius * Math.sin(turn), z: -radius * Math.cos(turn), up: LIT + 0.45 }))
}

/** The camera for a wave: the tiles fit in both before and after they fall, and so does the robot behind the first one. */
export function frameWave(fan: Fan, box: Box): Camera {
  const spots = [...fan.spots.values()]
  const lying = spots.flatMap((s) => [-0.5, 0.5].map((side) => ({ ...fallen(s, REACH, side), up: 0 })))
  return frameAll([...spots, ...lying, ...rimOf(fan), { x: -1.4, z: 1.3 }], box)
}

export interface Box { left: number; top: number; right: number; bottom: number }

/** The camera that shows all the tiles as large as the box allows. `up` is the height that has to fit in, a standing tile if not given. */
export function frameAll(spots: { x: number; z: number; up?: number }[], box: Box): Camera {
  const xs = spots.map((s) => s.x), zs = spots.map((s) => s.z)
  const x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2
  const far = 6 + 1.7 * Math.max(...xs.map((v) => Math.abs(v - x)), ...zs.map((v) => Math.abs(v - z)))
  // A box can shrink to nothing while a phone turns or a window is resized.
  const wide = Math.max(1, box.right - box.left), tall = Math.max(1, box.bottom - box.top)
  const views: Camera[] = []
  for (let pitch = 0.55; pitch <= 1.06; pitch += 0.05) {
    const flat = { x, z, far, pitch, scale: 1, left: 0, top: 0 }
    const points = spots.flatMap((s) => [project(flat, s.x, 0, s.z), project(flat, s.x, s.up ?? REACH, s.z)])
    const side = [Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x))]
    const rise = [Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))]
    // A few tiles alone must not grow over the whole screen.
    const scale = Math.min(wide / Math.max(1, side[1] - side[0]), tall / (rise[1] - rise[0]), 42)
    views.push({ ...flat, scale, left: (box.left + box.right) / 2 - scale * (side[0] + side[1]) / 2, top: (box.top + box.bottom) / 2 - scale * (rise[0] + rise[1]) / 2 })
  }
  // The higher the camera, the better the rows are seen: it goes up while the tiles stay almost as large.
  const largest = Math.max(...views.map((v) => v.scale))
  return views.findLast((v) => v.scale >= largest * 0.94)!
}

/** Moves names apart so that they do not touch: they keep their order and stay between the edges. `gap` is what is left between them. */
export function moveApart(at: number[], wide: number[], from: number, to: number): { at: number[]; gap: number } {
  const gap = Math.min(12, (to - from - wide.reduce((a, b) => a + b, 0)) / Math.max(1, wide.length - 1))
  const moved = [...at]
  for (let i = 0; i < at.length; i++) moved[i] = Math.max(moved[i], i ? moved[i - 1] + (wide[i - 1] + wide[i]) / 2 + gap : from + wide[0] / 2)
  for (let i = at.length - 1; i >= 0; i--) moved[i] = Math.min(moved[i], i < at.length - 1 ? moved[i + 1] - (wide[i + 1] + wide[i]) / 2 - gap : to - wide[i] / 2)
  return { at: moved, gap }
}

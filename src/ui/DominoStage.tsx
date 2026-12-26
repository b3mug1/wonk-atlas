import { useEffect, useMemo, useRef, useState } from 'react'
import { chainTo, waveFrom, type Whole } from '../core/domino'
import { between, fallen, fanOut, frameAll, frameWave, LIT, moveApart, project, REACH, rimOf, SIDES, type Camera } from '../core/fan'
import { subjects, topicsCount, tr, ui } from '../i18n'
import { useApp } from '../store'
import { createScene, STRIDE, type Scene } from './dominoScene'
import { useIsPhone, useSize, useT } from './hooks'
import { Robot } from './Logo'

/** Milliseconds: the tiles line up, the robot takes a run, one tile falls. */
const GATHER = 1300, RUN = 700, FALL = 460
const PUSH = GATHER + RUN
/** A row waits this long after the one before it: slow at first, then faster and faster. */
const wait = (row: number) => 105 + 330 * 0.78 ** row
/** How far a tile leans when the next one holds it, and when nothing does. */
const LEAN = 1.24, FLAT = Math.PI / 2 - 0.02

type Color = [number, number, number]
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Color
const DIM = rgb('#5b52cf'), WHITE: Color = [1.2, 1.2, 1.2], RIGHT = rgb('#4ade80'), PRACTICE = rgb('#ff9a4d')
const COLORS = Object.fromEntries(Object.entries(subjects).map(([id, s]) => [id, rgb(s.color)]))

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (p: number) => p * p * (3 - 2 * p)
const settle = (p: number) => 1 - (1 - p) ** 3
const drop = (p: number) => {
  if (p < 0.7) return (p / 0.7) ** 2.2
  const q = (p - 0.85) / 0.15
  return 1 - 0.07 * (1 - q * q)
}
/** The same small number for the same tile. */
const spread = (i: number) => (i * 7919 % 97) / 97

/** The width of the name of a subject with its dot and number, as styles.css draws it. */
function widthOf(name: string, n: number, phone: boolean) {
  const size = phone ? 11 : 14
  const pen = document.createElement('canvas').getContext('2d')
  if (!pen) return size * 8
  const long = (text: string, weight: number) => {
    pen.font = `${weight} ${size}px "Onest Variable", "Segoe UI", sans-serif`
    return pen.measureText(text).width
  }
  return (phone ? 16 : 22) + long(name, 600) + long(String(n), 900)
}

/** Where the middle of a tile is on the screen. */
function pointOf(tiles: Float32Array, camera: Camera, i: number) {
  const [x, z, turn, fall] = tiles.subarray(i * STRIDE, i * STRIDE + 4)
  const lies = Math.sin(fall)
  return project(camera, x + Math.sin(turn) * lies, Math.cos(fall) + 0.2, z - Math.cos(turn) * lies)
}

/** The same tiles with one way lit and the rest of the wave dimmed. */
function litWay(tiles: Float32Array, tilesOfWave: Iterable<number>, way: number[]) {
  const shown = tiles.slice()
  for (const i of tilesOfWave) {
    const at = i * STRIDE
    if (way.includes(i)) { shown.set([1, 1, 1, 1.6], at + 5); shown[at + 10] = LIT } else {
      for (let k = 5; k < 8; k++) shown[at + k] *= 0.5
      shown[at + 8] = 0.3
    }
  }
  return shown
}

interface Props {
  whole: Whole
  /** The topic being asked about. */
  asking: number | null
  answered: { topic: number; right: boolean }[]
  /** The first tile: once it is known, the wave starts. */
  root: number | null
  /** The topic the person started from: when the wave is over, the way to it lights up. */
  target: number | null
  /** Changes when the wave has to run again. */
  run: number
  onUnavailable(): void
}

/** The whole WONK graph as domino tiles. The topics that rely on the first one line up as a fan and fall. */
export function DominoStage({ whole, asking, answered, root, target, run, onUnavailable }: Props) {
  const t = useT()
  const lang = useApp((s) => s.lang)
  const phone = useIsPhone()
  const [box, { width, height }] = useSize<HTMLDivElement>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const count = useRef<HTMLElement>(null)
  const robot = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  /** What is on the screen right now: the next change starts from here. */
  const now = useRef<{ tiles: Float32Array; camera: Camera; robot: [number, number, number] } | null>(null)
  const played = useRef('')
  const words = useRef(lang)
  useEffect(() => { words.current = lang }, [lang])
  const [pointed, setPointed] = useState<{ topic: number; x: number; y: number } | null>(null)
  const { topics } = whole
  // On a phone the panel lies over the last pixels of the stage.
  const floor = height - (phone ? 18 : 0)
  const angle = Math.min(1.6, Math.max(1.15, width / Math.max(1, floor) * 0.98))

  const theatre = useMemo(() => fanOut(topics, topics.map((_, i) => i), 1.9), [topics])
  const show = useMemo(() => {
    if (root === null || !width) return null
    const wave = waveFrom(whole, root)
    const fan = fanOut(topics, wave.order, angle, { root, step: wave.step })
    // At the left there is room for the grades, at the top for the names of the subjects: on a narrow stage they take two lines.
    const top = phone ? (width < 380 ? 98 : 84) : width < 760 ? 58 : 36
    const camera = frameWave(fan, { left: phone ? 28 : 80, top, right: width - (phone ? 8 : 20), bottom: floor - (phone ? 12 : 28) })
    let at = PUSH
    const rows = Array.from({ length: fan.rows + 1 }, (_, row) => (row ? at += wait(row) : at))
    return { wave, fan, camera, rows, end: at + FALL + 200 }
  }, [whole, topics, root, angle, width, floor, phone])

  useEffect(() => {
    if (!width || !canvas.current) return
    try {
      scene.current ??= createScene(canvas.current)
    } catch {
      onUnavailable()
      return
    }
    if (!scene.current) {
      onUnavailable()
      return
    }
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const key = `${root} ${run}`
    const again = show !== null && played.current === key
    const total = show ? show.end : 1
    const close = (spot: { x: number; z: number }, scale: number, pitch: number, top: number): Camera =>
      ({ x: spot.x, z: spot.z, far: 24, pitch, scale, left: width / 2, top: height * top })
    setPointed(null)

    const goal = new Float32Array(topics.length * STRIDE)
    const marks = new Map(answered.map((a) => [a.topic, a.right ? RIGHT : PRACTICE]))
    topics.forEach((topic, i) => {
      const inWave = show?.fan.spots.get(i)
      const spot = inWave ?? theatre.spots.get(i)!
      const color = show ? (i === root ? WHITE : COLORS[topic.subject]) : i === asking ? WHITE : marks.get(i) ?? DIM
      const marked = !show && (i === asking || marks.has(i))
      // The topic of the question is pulled out of its row, the robot sits on top of it.
      const lift = show ? 0 : i === asking ? 1.5 : marked ? 0.7 : 0
      const size = show ? (i === root ? 1.18 : inWave ? 1 : 0) : i === asking ? 1.3 : marked ? 1.15 : 1
      goal.set([spot.x, spot.z, spot.turn, 0, size, ...(inWave && i !== root ? DIM : color), marked ? 1 : 0, (1 + i % 6) * 10 + 1 + i * 5 % 6, lift], i * STRIDE)
    })
    const here = asking === null ? null : theatre.spots.get(asking)!
    const everything = frameAll([...theatre.spots.values()], { left: 10, top: 10, right: width - 10, bottom: floor - 10 })
    // Before a topic is picked the robot waits in front of the first row.
    const front = Math.max(...[...theatre.spots.values()].filter((s) => Math.abs(s.x) < 1).map((s) => s.z))
    const start = show ? close({ x: 0, z: -3.4 }, phone ? 38 : 62, 0.42, 0.56) : here ? close(here, phone ? 21 : 32, 0.6, phone ? 0.52 : 0.55) : close({ x: 0, z: front - 3 }, phone ? 19 : 30, 0.5, 0.6)
    const guide: [number, number, number] = show ? [-1.2, 0, 0.8] : here ? [here.x, 1.5 + REACH * 1.3, here.z] : [0, 0, front + 2.2]

    const first = now.current === null
    const from = now.current ?? { tiles: goal.map((v, k) => (k % STRIDE === 4 ? 0 : v)), camera: everything, robot: guide }
    const old = { tiles: from.tiles.slice(), camera: from.camera, robot: from.robot }
    const tiles = new Float32Array(goal.length)

    const frame = (ms: number) => {
      const gather = show ? GATHER : first ? 1500 : 900
      const p = smooth(clamp(ms / gather))
      topics.forEach((topic, i) => {
        const at = i * STRIDE
        const late = first ? theatre.spots.get(i)!.row / 60 : spread(i) * 0.35
        const q = smooth(clamp((ms / gather - late) / (first ? 0.4 : 0.65)))
        for (let k = 0; k < STRIDE; k++) tiles[at + k] = old.tiles[at + k] + (goal[at + k] - old.tiles[at + k]) * q
        const spot = show?.fan.spots.get(i)
        if (!show || !spot) return
        const since = ms - show.rows[spot.row] - (spot.row ? Math.abs(spot.turn) * 90 + spread(i) * 45 : 0)
        if (since <= 0) return
        const fell = clamp(since / FALL)
        tiles[at + 3] = (spot.row === show.fan.rows ? FLAT : LEAN) * drop(fell)
        // A tile flashes white when it is hit and then keeps the colour of its subject.
        const color = i === root ? WHITE : COLORS[topic.subject]
        const flash = i === root ? 0 : 0.75 * (1 - clamp(since / 620))
        for (let k = 0; k < 3; k++) tiles[at + 5 + k] = color[k] + (1 - color[k]) * flash
        tiles[at + 8] = clamp(since / 160) * (1 + flash * 1.6)
      })
      let camera = between(old.camera, start, p)
      if (show && ms > PUSH) camera = between(start, show.camera, smooth(clamp((ms - PUSH - 150) / (show.end - PUSH - 350))))
      const go = settle(clamp(ms / (gather * 0.8)))
      const nudge = show ? smooth(clamp((ms - PUSH + 240) / 240)) - 0.55 * smooth(clamp((ms - PUSH - 80) / 500)) : 0
      const at: [number, number, number] = [old.robot[0] + (guide[0] - old.robot[0]) * go + nudge * 0.55, old.robot[1] + (guide[1] - old.robot[1]) * go, old.robot[2] + (guide[2] - old.robot[2]) * go - nudge * 0.5]
      now.current = { tiles, camera, robot: at }
      scene.current?.draw(tiles, camera, width, height)
      if (robot.current) {
        const hop = go < 1 && !first ? Math.abs(Math.sin(go * Math.PI * 3)) * 0.8 : 0
        const spot = project(camera, at[0], at[1] + hop, at[2])
        robot.current.style.transform = `translate(${spot.x}px, ${spot.y}px) scale(${Math.max(phone ? 0.5 : 0.62, spot.scale * 1.5 / 58)})`
      }
      if (show && count.current) {
        let down = 0
        for (const [i, spot] of show.fan.spots) if (i !== root && ms >= show.rows[spot.row]) down++
        count.current.textContent = topicsCount(down, words.current)
      }
    }

    const arrive = () => {
      played.current = key
      if (!show || target === null || !show.fan.spots.has(target) || !now.current) return
      const { tiles, camera } = now.current
      const { x, y } = pointOf(tiles, camera, target)
      scene.current?.draw(litWay(tiles, show.fan.spots.keys(), chainTo(show.wave, target)), camera, width, height)
      setPointed({ topic: target, x, y })
    }
    if (calm || again) { frame(1e9); arrive(); return }
    let next = 0
    const began = performance.now()
    const tick = () => {
      const ms = performance.now() - began
      frame(ms)
      if (ms < Math.max(total, first ? 1500 : 900)) next = requestAnimationFrame(tick)
      else if (show) arrive()
    }
    tick()
    return () => cancelAnimationFrame(next)
  }, [topics, theatre, show, root, target, run, asking, answered, width, height, floor, phone, onUnavailable])
  useEffect(() => {
    const drawn = canvas.current!
    const lose = () => { scene.current = null; onUnavailable() }
    drawn.addEventListener('webglcontextlost', lose)
    return () => {
      drawn.removeEventListener('webglcontextlost', lose)
      scene.current?.free()
      scene.current = null
      now.current = null
    }
  }, [onUnavailable])

  /** Pointing at a topic lights the way the wave took to it. */
  const light = (topic: number | null) => {
    if (!now.current || !scene.current || !show || played.current !== `${root} ${run}`) return
    const { tiles, camera } = now.current
    scene.current.draw(topic === null ? tiles : litWay(tiles, show.fan.spots.keys(), chainTo(show.wave, topic)), camera, width, height)
  }
  const choose = (next: { topic: number; x: number; y: number } | null) => {
    if (next?.topic === pointed?.topic) return
    setPointed(next)
    light(next && next.topic)
  }
  const point = (e: React.PointerEvent) => {
    if (!now.current || (show && played.current !== `${root} ${run}`)) return
    const { left, top } = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - left, y = e.clientY - top
    const { tiles, camera } = now.current
    let best: typeof pointed = null, near = phone ? 20 : 26
    topics.forEach((_, i) => {
      if (tiles[i * STRIDE + 4] < 0.5) return
      const p = pointOf(tiles, camera, i)
      const d = Math.hypot(p.x - x, p.y - y)
      if (d < near) { near = d; best = { topic: i, x: p.x, y: p.y } }
    })
    choose(best)
  }

  const labels = show && (() => {
    const { fan, camera, wave } = show
    const corners = [...fan.spots].flatMap(([i, s]) => [0, 1, REACH].map((along) => {
      const { x, z } = fallen(s, along, -0.5)
      return { grade: i === root ? 0 : topics[i].grade, ...project(camera, x, 0, z) }
    }))
    const [tall, long] = phone ? [14, 22] : [19, 80]
    const grades: { grade: number; x: number; y: number }[] = []
    for (const { grade } of fan.bands) {
      const own = corners.filter((c) => c.grade === grade).reduce((a, b) => (b.x < a.x ? b : a))
      let { x, y } = own
      // The name stands clear of every tile at its height, not only of its own grade.
      const clear = () => { x = Math.min(own.x, ...corners.filter((c) => Math.abs(c.y - y) < (phone ? 9 : 20)).map((c) => c.x)) - (phone ? 5 : 10) }
      clear()
      // Where the names of two grades would touch, the farther one goes up.
      while (grades.some((g) => Math.abs(g.y - y) < tall && Math.abs(g.x - x) < long)) { y--; clear() }
      grades.push({ grade, x, y })
    }
    const last = fan.bands.at(-1)?.to ?? 0
    const names = SIDES.flatMap((subject) => {
      const own = wave.order.filter((i) => i !== root && topics[i].subject === subject)
      if (!own.length) return []
      const back = own.filter((i) => topics[i].grade === topics[own.at(-1)!].grade)
      const turn = back.reduce((sum, i) => sum + fan.spots.get(i)!.turn, 0) / back.length
      const name = phone ? subjects[subject].short : subjects[subject].name
      return [{ subject, name: t(name), n: own.length, x: project(camera, (last + 2) * Math.sin(turn), 0, -(last + 2) * Math.cos(turn)).x, y: 0 }]
    })
    const wide = names.map((n) => widthOf(n.name, n.n, phone))
    const { at } = moveApart(names.map((n) => n.x), wide, phone ? 4 : 10, width - (phone ? 4 : 10))
    names.forEach((n, i) => { n.x = at[i] })
    // Every name floats just above the tiles under it, the lit ones too.
    const rim = rimOf(fan).map(({ x, up, z }) => project(camera, x, up, z))
    names.forEach((n, i) => {
      const under = rim.filter((p) => Math.abs(p.x - n.x) < wide[i] / 2 + 12)
      n.y = Math.min(...(under.length ? under : rim).map((p) => p.y)) - 8
    })
    // Where they do not fit in one line, every second name goes up until it is clear of its neighbours.
    names.forEach((n, i) => {
      if (i % 2) while ([i - 1, i + 1].some((k) => names[k] && Math.abs(names[k].x - n.x) < (wide[k] + wide[i]) / 2 + 6 && Math.abs(names[k].y - n.y) < (phone ? 15 : 20))) n.y--
    })
    return { grades, names }
  })()

  /** Near the first tile the tip stands beside the topic, so that it covers neither that tile nor the robot. */
  const tip = pointed && (() => {
    const { x, y, topic } = pointed, left = Math.min(Math.max(x, 112), width - 112)
    if (!show || topic === root || y + 96 < project(show.camera, 0, 0.5, -REACH).y) return { side: y > height - 110 ? 'above' : '', left, top: y }
    const first = project(show.camera, 0, 0, 0), robot = project(show.camera, -1.2, 0, 0.8), away = first.scale * 0.55 + 8
    const sides = [{ side: 'right', left: x + away, room: width - x - away - 8 }, { side: 'left', left: x - away, room: x - away - 8 }]
    // The side away from the first tile comes first. At the left the tip must not reach down to the robot.
    if (x < first.x - 4) sides.reverse()
    const beside = sides.find(({ side, room }) => room >= 144 && (side === 'right' ? x > first.x - 4 : y + 52 < robot.y - robot.scale * 1.5))
    if (beside) return { side: beside.side, left: beside.left, top: y, maxWidth: Math.min(220, beside.room) }
    // Above the topic if there is room under the count, else below it.
    const above = y - first.scale * 0.9
    return above > 150 ? { side: 'above', left, top: above } : { side: '', left, top: y }
  })()

  // A name that the tip or the count would cover in part is not shown.
  useEffect(() => {
    const over = [...box.current!.querySelectorAll('.night-tip, .night-count')].map((e) => e.getBoundingClientRect())
    for (const name of box.current!.querySelectorAll<HTMLElement>('.night-labels p')) {
      const { left, right, top, bottom } = name.getBoundingClientRect()
      name.style.visibility = over.some((o) => left < o.right && o.left < right && top < o.bottom && o.top < bottom) ? 'hidden' : ''
    }
  })

  return (
    <div className="night" ref={box} onPointerMove={point} onPointerDown={point} onPointerLeave={(e) => { if (e.pointerType === 'mouse') choose(null) }}>
      <canvas ref={canvas} role="img" aria-label={`${t(ui.wholeGraph)}: ${topicsCount(topics.length, lang)}`} />
      {width > 0 && <>
        <div className="pusher" ref={robot} aria-hidden="true"><Robot /></div>
        {labels && show && (
          <div className="night-labels" key={run} style={{ animationDelay: `${show.end - 500}ms` }} aria-hidden="true">
            {labels.grades.map((g) => <p key={g.grade} className="night-grade" style={{ left: g.x, top: g.y }}><b>{g.grade}</b>{!phone && t(ui.grade)}</p>)}
            {labels.names.map((n) => <p key={n.subject} className="night-subject" style={{ left: n.x, top: n.y }}><i style={{ background: subjects[n.subject].color }} />{n.name} <b>{n.n}</b></p>)}
          </div>
        )}
        {show
          ? <p className="night-count" aria-hidden="true"><b ref={count}>{topicsCount(show.wave.order.length - 1, lang)}</b> {t(ui.inWave)}</p>
          : <p className="night-count idle">{t(ui.inGraph).replace('{n}', topicsCount(topics.length, lang))} {t(ui.eachTile)}</p>}
        {pointed && tip && (
          <p className={`night-tip ${tip.side}`} style={{ left: tip.left, top: tip.top, maxWidth: tip.maxWidth }}>
            {tr(topics[pointed.topic].title, lang)}<small>{topics[pointed.topic].grade}{t(ui.grade)}</small>
          </p>
        )}
      </>}
    </div>
  )
}

import {
  BaseEdge, ControlButton, Controls, getBezierPath, Position, ReactFlow, ReactFlowProvider, useReactFlow, useViewport, ViewportPortal,
  type Edge, type EdgeProps,
} from '@xyflow/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '../core/diagnosis'
import type { Floor } from '../core/layout'
import { closerTopics, mapOf, wayOnMap } from '../core/map'
import { displayStatus, hiddenCount, lookAt, NODE } from '../core/view'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, useApp, type Shift } from '../store'
import { useIsPhone, useSize, useT } from './hooks'
import { Robot } from './Logo'
import { SkillNode, type SkillNodeType } from './SkillNode'
import { TopicCard } from './TopicCard'

type PathEdgeType = Edge<{ look: string; lane: Shift[]; onRoute?: { order: number; total: number } }, 'path'>

/** From the top of one topic to the bottom of another; `lane` holds the gaps between cards on the way. */
function roadBetween(from: Shift, lane: Shift[], to: Shift): string {
  const stops = [...lane.map((p) => ({ in: { x: p.x, y: p.y + NODE.height }, out: p })), { in: to, out: to }]
  return stops.map((stop, i) => {
    const start = i ? stops[i - 1].out : from
    const [path] = getBezierPath({
      sourceX: start.x, sourceY: start.y, sourcePosition: Position.Top,
      targetX: stop.in.x, targetY: stop.in.y, targetPosition: Position.Bottom,
    })
    return i ? path.replace('M', 'L') : path
  }).join(' ')
}

function PathEdge(p: EdgeProps<PathEdgeType>) {
  const { look, lane, onRoute } = p.data!
  const path = roadBetween({ x: p.sourceX, y: p.sourceY }, lane, { x: p.targetX, y: p.targetY })
  if (!onRoute) return <BaseEdge path={path} className={`edge ${look}`} />
  const part = 600 / onRoute.total
  return (
    <>
      <BaseEdge path={path} className={`edge on-route ${look}`} pathLength={look.includes('proposed') ? undefined : 1}
        style={{ animationDuration: `${part}ms`, animationDelay: `${onRoute.order * part}ms` }} />
      {!look.includes('proposed') && <path d={path} className={`lights ${look}`} />}
    </>
  )
}

const nodeTypes = { skill: SkillNode }
const edgeTypes = { path: PathEdge }
const FIT = { padding: { top: '24px', right: '64px', bottom: '52px', left: '72px' }, maxZoom: 1 } as const
/** A narrow screen cannot show the whole way in readable letters, so the map comes closer to one topic. */
const CLOSE = 0.8
const PHONE_FIT = { padding: { top: '64px', right: '16px', bottom: '52px', left: '56px' }, maxZoom: CLOSE } as const

/** One stripe per grade. They follow the map up and down, and the grade always stays at the left edge. */
function Floors({ floors, height }: { floors: Floor[]; height: number }) {
  const t = useT()
  const { y, zoom } = useViewport()
  const word = t(ui.grade) // The word stands under the number, and the Kazakh hyphen stays above, with the number.
  return (
    <div className="floors" aria-hidden="true">
      {floors.map((f, i) => {
        const top = i ? f.top * zoom + y : 0
        const last = i === floors.length - 1
        const style = {
          top, height: last ? undefined : Math.max(0, f.bottom * zoom + y - top), bottom: last ? 0 : undefined, '--depth': 1 - i / floors.length,
        } as React.CSSProperties
        // The grade stands in the middle of the part of the floor that is on the screen, if it fits there.
        const from = Math.max(0, f.top * zoom + y), to = Math.min(height, f.bottom * zoom + y)
        return (
          <div key={f.grade} style={style}>
            <p style={{ top: (from + to) / 2 - top, visibility: to - from < 36 ? 'hidden' : undefined }}><b>{`${f.grade}${word[0]}`.trim()}</b>{word.slice(1)}</p>
          </div>
        )
      })}
    </div>
  )
}

/** The whole way as one line. Between two links it runs up behind the card. */
function roadOf(way: string[], at: (id: string) => Shift, laneOf: (from: string, to: string) => Shift[]): string {
  return way.slice(1).map((id, i) => {
    const from = at(way[i]), to = at(id)
    const path = roadBetween({ x: from.x + NODE.width / 2, y: from.y }, laneOf(way[i], id), { x: to.x + NODE.width / 2, y: to.y + NODE.height })
    return i ? path.replace('M', 'L') : path
  }).join(' ')
}

interface MapProps { session: Session; /** Phones: the map covers the whole screen. */ full: boolean; setFull(full: boolean): void }

function Flow({ session, full, setFull, width, height }: MapProps & { width: number; height: number }) {
  const t = useT()
  const { expanded, selected, outcome, explaining, moved, move, putBack } = useApp()
  const [pointed, setPointed] = useState<string | null>(null)
  // While a card is being dragged only the map knows; the store saves it on release.
  const [dragged, setDragged] = useState<{ id: string; by: Shift } | null>(null)
  const phone = useIsPhone()
  const [still, setStill] = useState(false)
  /** On a phone a finger moves the map; cards move only in this mode. */
  const [moving, setMoving] = useState(false)
  const movable = !phone || (full && moving)
  /** The route the robot has already ridden, so that it does not start again after every hover. */
  const [ridden, setRidden] = useState('')
  const { fitView, setCenter } = useReactFlow()
  const map = useMemo(() => mapOf(graph, dataset.edges, session, expanded), [session, expanded])
  /** A link of a card that was moved goes straight: its old gaps may be out of the way now. */
  const laneOf = useCallback((from: string, to: string) =>
    [from, to].some((id) => moved[id] || dragged?.id === id) ? [] : map.lanes[`${from}-${to}`] ?? [], [map, moved, dragged])

  const { nodes, edges, way } = useMemo(() => {
    const { ids, asking, steps, onWay, folded, links, place } = map
    const shown = [pointed, selected, explaining ? steps[0] : null].find((id) => id && ids.includes(id))
    const way = shown ? wayOnMap(map, shown, session.goalId) : []
    const closer = outcome?.passed ? closerTopics(graph, session, outcome.skillId) : []
    const levels = [...new Set(ids.map((id) => place[id].y))].sort((a, b) => a - b)
    const nodes: SkillNodeType[] = ids.map((id) => ({
      id, type: 'skill', zIndex: 2, position: place[id], ...NODE,
      // Without this the library measures the card again and drops its lines until that is done.
      measured: NODE,
      data: {
        status: displayStatus(graph, session, id),
        step: steps.includes(id) ? steps.indexOf(id) + 1 : null,
        level: levels.indexOf(place[id].y),
        asking: id === asking,
        dim: way.length > 1 && !way.includes(id),
        closer: closer.includes(id),
        folded: folded[id],
      },
    }))
    const edges: PathEdgeType[] = links.map((e) => {
      const onRoute = onWay.includes(e.from) && onWay.includes(e.to)
      const onChain = way.includes(e.from) && way[way.indexOf(e.from) + 1] === e.to
      const look = [e.proposed && 'proposed', way.length > 1 && (onChain ? 'on-chain' : 'dim')]
      return {
        id: `${e.from}-${e.to}`, source: e.from, target: e.to, type: 'path', zIndex: onRoute || onChain ? 1 : 0,
        data: {
          look: look.filter(Boolean).join(' '),
          lane: laneOf(e.from, e.to),
          onRoute: onRoute
            ? { order: levels.length - 1 - levels.indexOf(place[e.from].y), total: levels.length - 1 }
            : undefined,
        },
      }
    })
    return { nodes, edges, way }
  }, [map, laneOf, session, pointed, selected, outcome, explaining])

  const placed = useMemo(() => nodes.map((n) => {
    const by = dragged?.id === n.id ? dragged.by : moved[n.id]
    return by ? { ...n, zIndex: dragged?.id === n.id ? 4 : 3, position: { x: n.position.x + by.x, y: n.position.y + by.y } } : n
  }), [nodes, moved, dragged])

  const shiftOf = ({ id, position }: SkillNodeType): Shift =>
    ({ x: position.x - map.place[id].x, y: position.y - map.place[id].y })

  const at = (id: string) => placed.find((n) => n.id === id)!.position
  const home = map.asking ?? map.steps[0] ?? session.goalId
  const intro = map.steps.length ? wayOnMap(map, map.steps[0], session.goalId) : []
  const ride = way.length > 1 ? way : ridden === intro.join() ? [] : intro
  const rides = ride.length > 1 && !still && !dragged
  const rideTime = Math.min(3200, 500 + ride.length * 380)

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const fit = phone ? PHONE_FIT : FIT
  const shown = map.ids.join()
  useEffect(() => {
    if (phone || !width || !height) return
    const frame = requestAnimationFrame(() => void fitView({ ...FIT, duration: calm ? 0 : 400 }))
    return () => cancelAnimationFrame(frame)
  }, [phone, shown, width, height, fitView, calm])

  // Phones: the camera shows the whole way while the robot rides it, then comes back to the topic to start with.
  const opened = expanded.at(-1)
  const scene = way.length > 1 ? `way ${way} ${full} ${selected}` : rides && !calm ? 'whole' : `home ${home} ${shown} ${width} ${height}`
  const seen = useRef({ home: '', opened: expanded.length })
  const film = () => {
    if (!width) return
    const smooth = { duration: calm ? 0 : 600 }
    const unfolded = expanded.length > seen.current.opened && opened
    seen.current.opened = expanded.length
    if (scene === 'whole') return void fitView({ ...PHONE_FIT, ...smooth })
    if (way.length > 1) {
      // On the whole screen the topic card lies over the lower part of the map.
      const bottom = full && selected ? `${Math.round(height * 0.45) + 28}px` as const : PHONE_FIT.padding.bottom
      return void fitView({ ...PHONE_FIT, padding: { ...PHONE_FIT.padding, bottom }, ...smooth, nodes: way.map((id) => ({ id })) })
    }
    // A closed topic card leaves the map where it is.
    if (seen.current.home === scene) return
    seen.current.home = scene
    if (unfolded) return void fitView({ ...PHONE_FIT, ...smooth, nodes: [opened, ...graph.prereqs(opened)].map((id) => ({ id })) })
    // The way leads up, so the topic stands in the lower part of the screen.
    const xs = placed.map((n) => n.position.x), ys = placed.map((n) => n.position.y)
    const x = lookAt(at(home).x + NODE.width / 2, [Math.min(...xs), Math.max(...xs) + NODE.width], width, [56, 16], CLOSE)
    const y = lookAt(at(home).y - height * 0.12 / CLOSE, [Math.min(...ys), Math.max(...ys) + NODE.height], height, [64, 64], CLOSE)
    void setCenter(x, y, { zoom: CLOSE, ...smooth })
  }
  const latest = useRef(film)
  useEffect(() => { latest.current = film })
  useEffect(() => {
    if (!phone) return
    const frame = requestAnimationFrame(() => latest.current())
    return () => cancelAnimationFrame(frame)
  }, [phone, scene, width, height])

  useEffect(() => {
    if (!full) return
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false) }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [full, setFull])

  return (
    <ReactFlow className={still ? 'still' : undefined} nodes={placed} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
      aria-label={t(ui.map)} forceColorMode="light" fitView={!phone} fitViewOptions={fit} minZoom={phone ? 0.2 : 0.4} maxZoom={1.6}
      nodeDragThreshold={4} nodesConnectable={false} nodesFocusable={false} edgesFocusable={false}
      elementsSelectable={false} nodesDraggable={movable}
      onNodeDrag={(_, node) => setDragged({ id: node.id, by: shiftOf(node) })}
      onNodeDragStop={(_, node) => {
        move(node.id, shiftOf(node))
        setDragged(null)
      }}
      onNodeMouseEnter={(_, node) => { if (!phone) { setPointed(node.id); setRidden(intro.join()) } }} onNodeMouseLeave={() => setPointed(null)}
      ariaLabelConfig={{
        'controls.ariaLabel': t(ui.zoom),
        'controls.zoomIn.ariaLabel': t(ui.zoomIn),
        'controls.zoomOut.ariaLabel': t(ui.zoomOut),
        'controls.fitView.ariaLabel': t(ui.wholeWay),
      }}>
      <Floors floors={map.floors} height={phone ? height - 52 : height} />
      <ViewportPortal>
        <div className="guide" style={{ transform: `translate(${at(home).x + NODE.width / 2}px, ${at(home).y}px)` }}>
          <div key={rides ? ride.join() : 'home'} className={rides ? 'away' : undefined} style={{ animationDuration: `${rideTime}ms` }}><Robot /></div>
        </div>
        {rides && (
          <div key={ride.join()} className="ride" style={{ offsetPath: `path("${roadOf(ride, at, laneOf)}")`, animationDuration: `${rideTime}ms` }}
            onAnimationEnd={(e) => { if (e.target === e.currentTarget && way.length < 2) setRidden(ride.join()) }}><Robot /></div>
        )}
      </ViewportPortal>
      <Controls position="top-right" orientation={phone ? 'horizontal' : 'vertical'} showInteractive={false} showZoom={!phone || full} fitViewOptions={{ ...fit, duration: 300 }}>
        {phone && full && (
          <ControlButton onClick={() => setMoving(!moving)} aria-pressed={moving} aria-label={t(ui.moveCards)} title={t(ui.moveCards)}>
            <svg viewBox="0 0 24 24" className="put-back" aria-hidden="true"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" /></svg>
          </ControlButton>
        )}
        <ControlButton onClick={() => setStill(!still)} aria-label={t(still ? ui.startMotion : ui.stopMotion)} title={t(still ? ui.startMotion : ui.stopMotion)}>
          <svg viewBox="0 0 24 24" className="put-back" aria-hidden="true"><path d={still ? 'M8 5v14l11-7z' : 'M8 5v14M16 5v14'} /></svg>
        </ControlButton>
        {Object.keys(moved).length > 0 && (
          <ControlButton onClick={putBack} aria-label={t(ui.putBack)} title={t(ui.putBack)}>
            <svg viewBox="0 0 24 24" className="put-back" aria-hidden="true"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
          </ControlButton>
        )}
        {phone && (
          <ControlButton onClick={() => setFull(!full)} aria-label={t(full ? ui.closeMap : ui.openMap)} title={t(full ? ui.closeMap : ui.openMap)}>
            <svg viewBox="0 0 24 24" className="put-back" aria-hidden="true"><path d={full ? 'M6 6l12 12M18 6 6 18' : 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7'} /></svg>
          </ControlButton>
        )}
      </Controls>
    </ReactFlow>
  )
}

export function PathMap({ session, full, setFull }: MapProps) {
  const t = useT()
  const phone = useIsPhone()
  const selected = useApp((s) => s.selected)
  const [box, size] = useSize<HTMLDivElement>()
  const hidden = hiddenCount(graph, session, useApp((s) => s.expanded))
  return (
    <div ref={box} className={full ? 'map full' : 'map'}>
      <ReactFlowProvider><Flow session={session} full={full} setFull={setFull} {...size} /></ReactFlowProvider>
      <div className="map-notes">
        {hidden > 0 && <p role="status">{t(ui.mapFull)} {hidden}</p>}
        <p><svg width="32" height="4" aria-hidden="true"><path d="M2 2h28" /></svg>{t(ui.proposedLegend)}</p>
        {hidden === 0 && !phone && <p>{t(ui.canMove)}</p>}
      </div>
      {full && selected && <TopicCard session={session} id={selected} />}
    </div>
  )
}

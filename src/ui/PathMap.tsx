import {
  Background, BaseEdge, ControlButton, Controls, getBezierPath, ReactFlow, ReactFlowProvider, useReactFlow,
  type Edge, type EdgeProps,
} from '@xyflow/react'
import { useEffect, useMemo, useState } from 'react'
import type { Session } from '../core/diagnosis'
import { closerTopics, mapOf, wayOnMap } from '../core/map'
import { displayStatus, hiddenCount, NODE } from '../core/view'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, useApp, type Shift } from '../store'
import { useT } from './hooks'
import { SkillNode, type SkillNodeType } from './SkillNode'

type PathEdgeType = Edge<{ look: string; onRoute?: { order: number; total: number } }, 'path'>

function PathEdge(p: EdgeProps<PathEdgeType>) {
  const [path] = getBezierPath(p)
  const { look, onRoute } = p.data!
  if (!onRoute) return <BaseEdge path={path} className={`edge ${look}`} />
  const part = 600 / onRoute.total
  return (
    <>
      <BaseEdge path={path} className={`edge on-route ${look}`} pathLength={look.includes('proposed') ? undefined : 1}
        style={{ animationDuration: `${part}ms`, animationDelay: `${onRoute.order * part}ms` }} />
      {!look.includes('dim') && <path d={path} className="route-light" pathLength={1} style={{ animationDelay: `${700 + onRoute.order * 260}ms` }} />}
    </>
  )
}

const nodeTypes = { skill: SkillNode }
const edgeTypes = { path: PathEdge }
const FIT = { padding: { top: '24px', right: '64px', bottom: '52px', left: '24px' }, maxZoom: 1 } as const

function Flow({ session }: { session: Session }) {
  const t = useT()
  const { expanded, selected, outcome, explaining, moved, move, putBack } = useApp()
  const [pointed, setPointed] = useState<string | null>(null)
  // While a card is being dragged only the map knows; the store saves it on release.
  const [dragged, setDragged] = useState<{ id: string; by: Shift } | null>(null)
  const { fitView } = useReactFlow()
  const map = useMemo(() => mapOf(graph, dataset.edges, session, expanded), [session, expanded])

  const { nodes, edges } = useMemo(() => {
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
          onRoute: onRoute
            ? { order: levels.length - 1 - levels.indexOf(place[e.from].y), total: levels.length - 1 }
            : undefined,
        },
      }
    })
    return { nodes, edges }
  }, [map, session, pointed, selected, outcome, explaining])

  const placed = useMemo(() => nodes.map((n) => {
    const by = dragged?.id === n.id ? dragged.by : moved[n.id]
    return by ? { ...n, zIndex: dragged?.id === n.id ? 4 : 3, position: { x: n.position.x + by.x, y: n.position.y + by.y } } : n
  }), [nodes, moved, dragged])

  const shiftOf = ({ id, position }: SkillNodeType): Shift =>
    ({ x: position.x - map.place[id].x, y: position.y - map.place[id].y })

  const shown = map.ids.join()
  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const frame = requestAnimationFrame(() => void fitView({ ...FIT, duration: calm ? 0 : 400 }))
    return () => cancelAnimationFrame(frame)
  }, [shown, fitView])

  return (
    <ReactFlow nodes={placed} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
      aria-label={t(ui.map)} forceColorMode="light" fitView fitViewOptions={FIT} minZoom={0.4} maxZoom={1.6}
      nodeDragThreshold={4} nodesConnectable={false} nodesFocusable={false} edgesFocusable={false}
      elementsSelectable={false}
      onNodeDrag={(_, node) => setDragged({ id: node.id, by: shiftOf(node) })}
      onNodeDragStop={(_, node) => {
        move(node.id, shiftOf(node))
        setDragged(null)
      }}
      onNodeMouseEnter={(_, node) => setPointed(node.id)} onNodeMouseLeave={() => setPointed(null)}
      ariaLabelConfig={{
        'controls.ariaLabel': t(ui.zoom),
        'controls.zoomIn.ariaLabel': t(ui.zoomIn),
        'controls.zoomOut.ariaLabel': t(ui.zoomOut),
        'controls.fitView.ariaLabel': t(ui.wholeWay),
      }}>
      <Background gap={28} size={2} color="rgb(255 255 255 / 14%)" />
      <Controls position="top-right" showInteractive={false} fitViewOptions={{ ...FIT, duration: 300 }}>
        {Object.keys(moved).length > 0 && (
          <ControlButton onClick={putBack} aria-label={t(ui.putBack)} title={t(ui.putBack)}>
            <svg viewBox="0 0 24 24" className="put-back" aria-hidden="true"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
          </ControlButton>
        )}
      </Controls>
    </ReactFlow>
  )
}

export function PathMap({ session }: { session: Session }) {
  const t = useT()
  const hidden = hiddenCount(graph, session, useApp((s) => s.expanded))
  return (
    <div className="map">
      <ReactFlowProvider><Flow session={session} /></ReactFlowProvider>
      <div className="map-notes">
        {hidden > 0 && <p role="status">{t(ui.mapFull)} {hidden}</p>}
        <p><svg width="32" height="4" aria-hidden="true"><path d="M2 2h28" /></svg>{t(ui.proposedLegend)}</p>
        <p>{t(ui.canMove)}</p>
      </div>
    </div>
  )
}

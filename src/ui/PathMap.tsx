import {
  Background, BaseEdge, getBezierPath, ReactFlow, ReactFlowProvider, useReactFlow,
  type Edge, type EdgeProps,
} from '@xyflow/react'
import { useEffect, useMemo } from 'react'
import { currentSkill, route, type Session } from '../core/diagnosis'
import { layout, visibleEdges } from '../core/layout'
import { displayStatus, hiddenCount, NODE, visibleIds } from '../core/view'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, useApp } from '../store'
import { useT } from './hooks'
import { SkillNode, type SkillNodeType } from './SkillNode'

type PathEdgeType = Edge<{ proposed: boolean; onRoute?: { order: number; total: number } }, 'path'>

function PathEdge(p: EdgeProps<PathEdgeType>) {
  const [path] = getBezierPath(p)
  const { proposed, onRoute } = p.data!
  if (!onRoute) return <BaseEdge path={path} className={proposed ? 'edge proposed' : 'edge'} />
  const part = 600 / onRoute.total
  const delay = onRoute.order * part
  return (
    <>
      <BaseEdge path={path} className={proposed ? 'edge on-route proposed' : 'edge on-route'} pathLength={proposed ? undefined : 1}
        style={{ animationDuration: `${part}ms`, animationDelay: `${delay}ms` }} />
      <path d={path} className="route-light" pathLength={1} style={{ animationDelay: `${700 + onRoute.order * 260}ms` }} />
    </>
  )
}

const nodeTypes = { skill: SkillNode }
const edgeTypes = { path: PathEdge }
const FIT = { padding: 24, maxZoom: 1 }

function Flow({ session }: { session: Session }) {
  const t = useT()
  const expanded = useApp((s) => s.expanded)
  const { fitView } = useReactFlow()

  const { nodes, edges } = useMemo(() => {
    const ids = visibleIds(graph, session, expanded)
    const asking = currentSkill(session)
    const { steps, via } = route(graph, session)
    const onWay = asking ? [] : [...steps, ...via]
    const place = layout(ids, dataset.edges, onWay)
    const levels = [...new Set(ids.map((id) => place[id].y))].sort((a, b) => a - b)
    const nodes: SkillNodeType[] = ids.map((id) => ({
      id, type: 'skill', position: place[id], ...NODE,
      data: {
        status: displayStatus(graph, session, id),
        step: !asking && steps.includes(id) ? steps.indexOf(id) + 1 : null,
        level: levels.indexOf(place[id].y),
        asking: id === asking,
      },
    }))
    const edges: PathEdgeType[] = visibleEdges(ids, dataset.edges, onWay)
      .map((e) => {
        const onRoute = onWay.includes(e.from) && onWay.includes(e.to)
        return {
          id: `${e.from}-${e.to}`, source: e.from, target: e.to, type: 'path',
          zIndex: onRoute ? 1 : 0,
          data: { proposed: !!e.proposed, onRoute: onRoute ? { order: levels.length - 1 - levels.indexOf(place[e.from].y), total: levels.length - 1 } : undefined },
        }
      })
    return { nodes, edges }
  }, [session, expanded])

  const shown = nodes.map((n) => n.id).join()
  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const frame = requestAnimationFrame(() => void fitView({ ...FIT, duration: calm ? 0 : 300 }))
    return () => cancelAnimationFrame(frame)
  }, [shown, fitView])

  return (
    <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
      aria-label={t(ui.map)} forceColorMode="light" fitView fitViewOptions={FIT} minZoom={0.3}
      nodesDraggable={false} nodesConnectable={false} nodesFocusable={false} edgesFocusable={false}
      elementsSelectable={false}>
      <Background gap={28} size={2} color="#d9d8ff" />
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
      </div>
    </div>
  )
}

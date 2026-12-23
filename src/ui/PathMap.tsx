import {
  BaseEdge, getBezierPath, ReactFlow, ReactFlowProvider, useReactFlow,
  type Edge, type EdgeProps,
} from '@xyflow/react'
import { useEffect, useMemo } from 'react'
import { currentSkill, route, type Session } from '../core/diagnosis'
import { layout } from '../core/layout'
import { displayStatus, hiddenCount, NODE, visibleIds } from '../core/view'
import { dataset } from '../data/dataset'
import { ui } from '../i18n'
import { graph, useApp } from '../store'
import { useT } from './hooks'
import { SkillNode, type SkillNodeType } from './SkillNode'

type PathEdgeType = Edge<{ order: number; total: number }, 'path'>

function PathEdge(p: EdgeProps<PathEdgeType>) {
  const [path] = getBezierPath(p)
  if (!p.data) return <BaseEdge path={path} className="edge" />
  const part = 600 / p.data.total
  return (
    <BaseEdge path={path} className="edge on-route" pathLength={1}
      style={{ animationDuration: `${part}ms`, animationDelay: `${p.data.order * part}ms` }} />
  )
}

const nodeTypes = { skill: SkillNode }
const edgeTypes = { path: PathEdge }
const FIT = { padding: 48, maxZoom: 1 }

function Flow({ session }: { session: Session }) {
  const t = useT()
  const expanded = useApp((s) => s.expanded)
  const { fitView } = useReactFlow()

  const { nodes, edges } = useMemo(() => {
    const ids = visibleIds(graph, session, expanded)
    const place = layout(ids, dataset.edges)
    const asking = currentSkill(session)
    const steps = asking ? [] : route(graph, session).steps
    const levels = [...new Set(ids.map((id) => place[id].y))].sort((a, b) => a - b)
    const nodes: SkillNodeType[] = ids.map((id) => ({
      id, type: 'skill', position: place[id], ...NODE,
      data: {
        status: displayStatus(graph, session, id),
        step: steps.includes(id) ? steps.indexOf(id) + 1 : null,
        level: levels.indexOf(place[id].y),
        asking: id === asking,
      },
    }))
    const edges: PathEdgeType[] = dataset.edges
      .filter((e) => ids.includes(e.from) && ids.includes(e.to))
      .map((e) => {
        const onRoute = steps.includes(e.from) && steps.includes(e.to)
        return {
          id: `${e.from}-${e.to}`, source: e.from, target: e.to, type: 'path',
          zIndex: onRoute ? 1 : 0,
          data: onRoute ? { order: steps.indexOf(e.from), total: steps.length - 1 } : undefined,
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
      elementsSelectable={false} />
  )
}

export function PathMap({ session }: { session: Session }) {
  const t = useT()
  const hidden = hiddenCount(graph, session, useApp((s) => s.expanded))
  return (
    <div className="map">
      <ReactFlowProvider><Flow session={session} /></ReactFlowProvider>
      {hidden > 0 && <p className="map-full" role="status">{t(ui.mapFull)} {hidden}</p>}
    </div>
  )
}

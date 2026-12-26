import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import type { Display } from '../core/view'
import { subjects, ui } from '../i18n'
import { skillOf, useApp } from '../store'
import { useT } from './hooks'
import { StatusIcon } from './StatusIcon'

export type SkillNodeType = Node<{
  status: Display
  step: number | null
  level: number
  asking: boolean
  /** Not on the way that is highlighted now. */
  dim: boolean
  /** Relies on the step that was just passed. */
  closer: boolean
  folded: number
}, 'skill'>

export function SkillNode({ id, data }: NodeProps<SkillNodeType>) {
  const t = useT()
  const { select, unfold } = useApp()
  const isOpen = useApp((s) => s.expanded.includes(id))
  const isSelected = useApp((s) => s.selected === id)
  /** On a way through several subjects every card names its own. */
  const subject = useApp((s) => s.session && skillOf(s.session.goalId).subject ? skillOf(id).subject ?? 'math' : null)
  const { status, step, level, asking, dim, closer, folded } = data
  const title = t(skillOf(id).title)
  const classes = ['node', title.length > 36 && 'long', `is-${status}`, asking && 'asking', step && 'on-route', dim && 'dim', closer && 'closer']
  return (
    <>
      <Handle type="source" position={Position.Top} isConnectable={false} />
      <button className={classes.filter(Boolean).join(' ')} aria-pressed={isSelected}
        style={{ animationDelay: `${level * 50}ms` }} onClick={() => select(id)}>
        <span className="badge" key={status}><StatusIcon status={status} /></span>
        <span className="name">{title}<small><span className="sr-only">{skillOf(id).grade}{t(ui.grade)}. </span>{subject && `${t(subjects[subject].name)}. `}{t(ui[status])}</small></span>
        {step && <b className="num">{step}</b>}
      </button>
      {(folded > 0 || isOpen) && (
        <button className={dim ? 'more nopan nodrag dim' : 'more nopan nodrag'} aria-expanded={isOpen} onClick={() => unfold(id)}
          aria-label={`${t(ui.folded)}: ${folded}. ${title}`}>
          {isOpen ? '−' : `+${folded}`}
        </button>
      )}
      <Handle type="target" position={Position.Bottom} isConnectable={false} />
    </>
  )
}

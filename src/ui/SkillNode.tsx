import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import type { Display } from '../core/view'
import { ui } from '../i18n'
import { skillOf, useApp } from '../store'
import { useT } from './hooks'
import { StatusIcon } from './StatusIcon'

export type SkillNodeType = Node<{ status: Display; step: number | null; level: number; asking: boolean }, 'skill'>

export function SkillNode({ id, data }: NodeProps<SkillNodeType>) {
  const t = useT()
  const select = useApp((s) => s.select)
  const isSelected = useApp((s) => s.selected === id)
  const classes = ['node', 'nopan', `is-${data.status}`, data.asking && 'asking', data.step && 'on-route']
  return (
    <>
      <Handle type="source" position={Position.Top} isConnectable={false} />
      <button className={classes.filter(Boolean).join(' ')} aria-pressed={isSelected}
        style={{ animationDelay: `${data.level * 50}ms` }} onClick={() => select(id)}>
        <StatusIcon key={data.status} status={data.status} />
        <span>{t(skillOf(id).title)}<small>{t(ui[data.status])}</small></span>
        {data.step && <b className="num">{data.step}</b>}
      </button>
      <Handle type="target" position={Position.Bottom} isConnectable={false} />
    </>
  )
}

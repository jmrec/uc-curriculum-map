import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import type { EffectiveStatus } from '@/core/scenario';

export const NODE_WIDTH = 172;
export const NODE_HEIGHT = 54;

export type SubjectNodeData = {
  code: string;
  name: string;
  /** Null when progress isn't shown (not the student's program). */
  status: EffectiveStatus | null;
  /** Failing it delays graduation. */
  critical: boolean;
  onChain: boolean;
  changed: boolean;
  /** Short label of the term it's now planned in, if it moved. */
  movedTo: string | null;
  dim: boolean;
  highlight: boolean;
  selected: boolean;
  /** Edit mode: show handles for drawing a new prerequisite. */
  connectable: boolean;
};
export type SubjectNode = Node<SubjectNodeData, 'subject'>;

export const SubjectNodeView = memo(function SubjectNodeView({ data }: NodeProps<SubjectNode>) {
  const cls = [
    'gnode',
    data.status ? `st-${data.status}` : 'st-none',
    data.critical && 'critical',
    data.onChain && 'on-chain',
    data.changed && 'changed',
    data.dim && 'dim',
    data.highlight && 'highlight',
    data.selected && 'selected',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cls} style={{ width: NODE_WIDTH, height: NODE_HEIGHT }} title={data.name}>
      <Handle type="target" position={Position.Left} isConnectable={data.connectable} />
      <div className="gnode-top">
        <span className="gnode-code">{data.code}</span>
        {data.critical && (
          <span className="gnode-flag" title="Failing this delays graduation">
            !
          </span>
        )}
        {data.movedTo && <span className="gnode-moved">→ {data.movedTo}</span>}
      </div>
      <div className="gnode-name">{data.name.toLowerCase()}</div>
      <Handle type="source" position={Position.Right} isConnectable={data.connectable} />
    </div>
  );
});

export type TermNodeData = { label: string; now: boolean };
export type TermNode = Node<TermNodeData, 'term'>;

export const TermNodeView = memo(function TermNodeView({ data }: NodeProps<TermNode>) {
  return (
    <div className={`gterm${data.now ? ' now' : ''}`} style={{ width: NODE_WIDTH }}>
      {data.label}
      {data.now && <span className="gterm-now">now</span>}
    </div>
  );
});

export const nodeTypes = { subject: SubjectNodeView, term: TermNodeView };

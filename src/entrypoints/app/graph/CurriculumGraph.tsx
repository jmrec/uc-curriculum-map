import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  ReactFlow,
  type Connection,
  type Edge,
  type FinalConnectionState,
  type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ancestors, buildGraph, checkNewEdge, descendants, edgeId } from '@/core/graph';
import { DEFAULT_LAYOUT, layoutGraph } from '@/core/layout';
import { termLabel, termShort } from '@/core/terms';
import type { CodeKey } from '@/core/types';
import type { Analysis } from '../useAnalysis';
import { NODE_HEIGHT, NODE_WIDTH, nodeTypes, type SubjectNode, type TermNode } from './nodes';
import './graph.css';

const TERM_PREFIX = 'term:';

export function CurriculumGraph({
  a,
  selected,
  onSelect,
  editing,
  onAddEdge,
  onRemoveEdge,
}: {
  a: Analysis;
  selected: CodeKey | null;
  onSelect: (k: CodeKey | null) => void;
  editing: boolean;
  onAddEdge: (from: CodeKey, to: CodeKey) => void;
  onRemoveEdge: (from: CodeKey, to: CodeKey) => void;
}) {
  const { g, sc, chain, impact, plan: p, mine, now, userEdges, changes, order, blocked } = a;
  // Portal links only, so editing links never moves subjects (unless they change the blocking order).
  const layout = useMemo(
    () => layoutGraph(buildGraph(g.curriculum), DEFAULT_LAYOUT, order === 'blocking' ? blocked : undefined),
    [g.curriculum, order, blocked],
  );
  const [hovered, setHovered] = useState<CodeKey | null>(null);
  // Delayed so moving between subjects doesn't flash the whole graph.
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const enter = (k: CodeKey) => {
    clearTimeout(leaveTimer.current);
    setHovered(k);
  };
  const leave = () => {
    clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => setHovered(null), 120);
  };
  useEffect(() => () => clearTimeout(leaveTimer.current), []);

  const focus = hovered ?? selected;
  const related = useMemo(() => {
    if (!focus) return null;
    return { up: ancestors(g, focus), down: descendants(g, focus) };
  }, [g, focus]);
  const isRelated = (k: CodeKey) => !related || k === focus || related.up.has(k) || related.down.has(k);

  const lastTerm = layout.columns.length - 1;
  // Any single link is a 2-subject "chain".
  const showChain = chain.length >= 3;
  const nowColumn = now !== null && now <= lastTerm ? now : null;

  const nodes = useMemo(() => {
    const terms: TermNode[] = layout.columns.map((col) => ({
      id: `${TERM_PREFIX}${col.term}`,
      type: 'term',
      position: { x: col.x, y: 0 },
      data: { label: termLabel(g.curriculum, col.term), now: col.term === nowColumn },
      draggable: false,
      selectable: false,
      focusable: false,
    }));
    const subjects: SubjectNode[] = g.curriculum.subjects.map((s) => {
      const st = mine ? sc.status.get(s.key)! : null;
      const at = p.termOf.get(s.key);
      const delay = impact.get(s.key)?.delay ?? 0;
      return {
        id: s.key,
        type: 'subject',
        position: layout.positions.get(s.key)!,
        data: {
          code: s.code,
          name: s.name,
          status: st,
          critical: delay > 0 && st !== 'failed' && st !== 'deficient',
          onChain: showChain && chain.nodes.has(s.key),
          changed: sc.changed.has(s.key),
          movedTo: mine && at !== undefined && at !== s.term ? termShort(g.curriculum, at) : null,
          dim: !isRelated(s.key),
          highlight: !!focus && s.key !== focus && isRelated(s.key),
          selected: s.key === selected,
          connectable: editing,
        },
        draggable: false,
        connectable: false,
      };
    });
    return [...terms, ...subjects];
  }, [layout, g, sc, p, impact, chain, showChain, mine, nowColumn, focus, related, selected, editing]);

  const edges = useMemo(() => {
    const out: Edge[] = [];
    const inPath = (from: CodeKey, to: CodeKey) => {
      if (!focus || !related) return false;
      const up = (k: CodeKey) => k === focus || related.up.has(k);
      const down = (k: CodeKey) => k === focus || related.down.has(k);
      return (up(from) && up(to)) || (down(from) && down(to));
    };
    for (const [to, froms] of g.prereqs) {
      for (const from of froms) {
        const id = edgeId(from, to);
        const onChain = showChain && chain.edges.has(id);
        const hot = inPath(from, to);
        const cls = [
          'gedge',
          userEdges.has(id) && 'user',
          onChain && 'on-chain',
          hot && 'highlight',
          focus && !hot && 'dim',
        ]
          .filter(Boolean)
          .join(' ');
        out.push({
          id,
          source: from,
          target: to,
          className: cls,
          markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14 },
          // No zIndex: edges above nodes steal the hover and flicker. Sort order stacks them.
          interactionWidth: editing ? 14 : 0,
          focusable: false,
          selectable: false,
          data: { rank: hot ? 2 : onChain ? 1 : 0, removed: false },
        });
      }
    }
    if (editing) {
      for (const e of changes.removed) {
        out.push({
          id: `removed:${edgeId(e.from, e.to)}`,
          source: e.from,
          target: e.to,
          className: 'gedge removed',
          interactionWidth: 14,
          focusable: false,
          selectable: false,
          data: { rank: -1, removed: true },
        });
      }
    }
    return out.sort((x, y) => (x.data!.rank as number) - (y.data!.rank as number));
  }, [g, chain, showChain, focus, related, userEdges, editing, changes]);

  const box = useRef<HTMLDivElement>(null);
  const onInit = useCallback(
    async (rf: ReactFlowInstance<SubjectNode | TermNode, Edge>) => {
      const el = box.current;
      if (!el) return;
      const M = 16;
      const width = layout.columns.at(-1)!.x + NODE_WIDTH;
      const height = Math.max(0, ...[...layout.positions.values()].map((p) => p.y)) + NODE_HEIGHT;
      const zoom = Math.min(1, (el.clientWidth - 2 * M) / width, (el.clientHeight - 2 * M) / height);
      await rf.setViewport({ x: M, y: M, zoom });
    },
    [layout],
  );

  const isValidConnection = useCallback(
    (c: Connection | Edge) =>
      !!c.source && !!c.target && checkNewEdge(g, c.source as CodeKey, c.target as CodeKey) === null,
    [g],
  );

  const [toast, setToast] = useState<{ text: string; at: number } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!editing) setToast(null);
  }, [editing]);

  const onConnectEnd = useCallback(
    (_event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      if (state.isValid === true || !state.fromNode || !state.fromHandle) return;
      // Dropped on a box rather than its dot: find it by position.
      const at = state.to;
      const other =
        state.toNode?.id ??
        (at
          ? [...layout.positions].find(
              ([, p]) => at.x >= p.x && at.x <= p.x + NODE_WIDTH && at.y >= p.y && at.y <= p.y + NODE_HEIGHT,
            )?.[0]
          : undefined);
      const start = state.fromNode.id;
      if (!other || other === start || !g.subjects.has(other as CodeKey) || !g.subjects.has(start as CodeKey)) return;
      const fromSource = state.fromHandle.type === 'source';
      const from = (fromSource ? start : other) as CodeKey;
      const to = (fromSource ? other : start) as CodeKey;
      const problem = checkNewEdge(g, from, to);
      if (problem) setToast({ text: problem, at: Date.now() });
      else onAddEdge(from, to);
    },
    [g, layout, onAddEdge],
  );

  return (
    <div ref={box} className={`graph${editing ? ' editing' : ''}`}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onInit={onInit}
        onNodeMouseEnter={(_, n) => !n.id.startsWith(TERM_PREFIX) && enter(n.id as CodeKey)}
        onNodeMouseLeave={leave}
        onNodeClick={(_, n) => !n.id.startsWith(TERM_PREFIX) && onSelect(n.id as CodeKey)}
        onPaneClick={() => onSelect(null)}
        nodesDraggable={false}
        nodesConnectable={editing}
        isValidConnection={isValidConnection}
        onConnect={(c) => c.source && c.target && onAddEdge(c.source as CodeKey, c.target as CodeKey)}
        onConnectEnd={onConnectEnd}
        onEdgeClick={(_, e) => {
          if (!editing) return;
          const from = e.source as CodeKey;
          const to = e.target as CodeKey;
          if (e.data?.removed) onAddEdge(from, to);
          else onRemoveEdge(from, to);
        }}
        elementsSelectable={false}
        panOnScroll
        zoomOnScroll={false}
        zoomOnPinch
        minZoom={0.2}
        maxZoom={1.5}
        translateExtent={[
          [-200, -100],
          [layout.columns.length * DEFAULT_LAYOUT.columnWidth + 200, 4000],
        ]}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
        <Controls showInteractive={false} position="bottom-right" />
      </ReactFlow>
      {toast && (
        <div key={toast.at} className="graph-toast" role="alert">
          <span>Can't add that link: {toast.text}</span>
          <button type="button" className="close" aria-label="Dismiss" onClick={() => setToast(null)}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}

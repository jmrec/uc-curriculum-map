import type { CodeKey, Curriculum, Subject } from './types';

/** A user-added prerequisite: `from` must be passed before `to`. */
export interface Edge {
  from: CodeKey;
  to: CodeKey;
}

export class CycleError extends Error {
  constructor(public readonly cycle: CodeKey[]) {
    super(`Prerequisites form a cycle: ${cycle.join(' → ')}`);
  }
}

export interface Graph {
  curriculum: Curriculum;
  subjects: Map<CodeKey, Subject>;
  /** Prerequisites of each subject: portal links plus the user's, minus removed ones. */
  prereqs: Map<CodeKey, CodeKey[]>;
  /** Subjects that require each subject. */
  dependents: Map<CodeKey, CodeKey[]>;
  /** Subjects ordered so every prerequisite comes before its dependents. */
  topo: CodeKey[];
}

/** Prerequisites of `k` (empty if `k` is not in the graph). */
export const prereqsOf = (g: Graph, k: CodeKey): CodeKey[] => g.prereqs.get(k) ?? [];

/** Subjects that require `k` (empty if `k` is not in the graph). */
export const dependentsOf = (g: Graph, k: CodeKey): CodeKey[] => g.dependents.get(k) ?? [];

/** True if the portal's curriculum lists `from` as a prerequisite of `to`. */
export function isPortalEdge(c: Curriculum, from: CodeKey, to: CodeKey): boolean {
  return c.subjects.some((s) => s.key === to && s.prereqs.includes(from));
}

/**
 * @param extraEdges prerequisites added by the user
 * @param removedEdges portal prerequisites the user switched off
 */
export function buildGraph(curriculum: Curriculum, extraEdges: Edge[] = [], removedEdges: Edge[] = []): Graph {
  const subjects = new Map(curriculum.subjects.map((s) => [s.key, s]));
  const prereqs = new Map<CodeKey, CodeKey[]>();
  const dependents = new Map<CodeKey, CodeKey[]>();
  for (const s of curriculum.subjects) {
    prereqs.set(s.key, []);
    dependents.set(s.key, []);
  }
  const add = (from: CodeKey, to: CodeKey) => {
    if (!subjects.has(from) || !subjects.has(to) || from === to) return;
    const list = prereqs.get(to)!;
    if (list.includes(from)) return;
    list.push(from);
    dependents.get(from)!.push(to);
  };
  const removed = new Set(removedEdges.map((e) => edgeId(e.from, e.to)));
  for (const s of curriculum.subjects) {
    for (const p of s.prereqs) if (!removed.has(edgeId(p, s.key))) add(p, s.key);
  }
  for (const e of extraEdges) add(e.from, e.to);

  return { curriculum, subjects, prereqs, dependents, topo: topoSort(curriculum.subjects, prereqs) };
}

function topoSort(subjects: Subject[], prereqs: Map<CodeKey, CodeKey[]>): CodeKey[] {
  const order: CodeKey[] = [];
  const state = new Map<CodeKey, 'visiting' | 'done'>();
  const stack: CodeKey[] = [];
  const visit = (k: CodeKey) => {
    const st = state.get(k);
    if (st === 'done') return;
    if (st === 'visiting') {
      throw new CycleError([...stack.slice(stack.indexOf(k)), k]);
    }
    state.set(k, 'visiting');
    stack.push(k);
    for (const p of prereqs.get(k) ?? []) visit(p);
    stack.pop();
    state.set(k, 'done');
    order.push(k);
  };
  for (const s of [...subjects].sort((a, b) => a.term - b.term)) visit(s.key);
  return order;
}

export function wouldCreateCycle(g: Graph, from: CodeKey, to: CodeKey): boolean {
  return from === to || ancestors(g, from).has(to);
}

/** Why `from → to` can't be added, or null. Term order isn't checked: the portal has same-term links too. */
export function checkNewEdge(g: Graph, from: CodeKey, to: CodeKey): string | null {
  const a = g.subjects.get(from);
  const b = g.subjects.get(to);
  if (!a || !b) return 'Unknown subject.';
  if (from === to) return 'A subject cannot require itself.';
  if (prereqsOf(g, to).includes(from)) return `${b.code} already requires ${a.code}.`;
  if (wouldCreateCycle(g, from, to)) return `${b.code} already leads to ${a.code}; this would make a loop.`;
  return null;
}

export function ancestors(g: Graph, key: CodeKey): Set<CodeKey> {
  return walk(key, g.prereqs);
}

export function descendants(g: Graph, key: CodeKey): Set<CodeKey> {
  return walk(key, g.dependents);
}

/** Subjects not yet passed that need each subject, directly or through a chain. Passed subjects block nothing. */
export function blockedCounts(g: Graph, passed: ReadonlySet<CodeKey> = new Set()): Map<CodeKey, number> {
  const counts = new Map<CodeKey, number>();
  for (const k of g.topo) {
    let n = 0;
    if (!passed.has(k)) for (const d of descendants(g, k)) if (!passed.has(d)) n++;
    counts.set(k, n);
  }
  return counts;
}

function walk(start: CodeKey, next: Map<CodeKey, CodeKey[]>): Set<CodeKey> {
  const seen = new Set<CodeKey>();
  const queue = [...(next.get(start) ?? [])];
  while (queue.length) {
    const k = queue.pop()!;
    if (seen.has(k)) continue;
    seen.add(k);
    queue.push(...(next.get(k) ?? []));
  }
  return seen;
}

export interface LongestChain {
  /** Number of subjects in the longest chain. */
  length: number;
  /** Subjects lying on at least one longest chain. */
  nodes: Set<CodeKey>;
  /** Edges ("from>to") lying on at least one longest chain. */
  edges: Set<string>;
  /** One representative chain, first to last. */
  example: CodeKey[];
}

export const edgeId = (from: CodeKey, to: CodeKey) => `${from}>${to}`;

export function longestChain(g: Graph): LongestChain {
  const endingAt = new Map<CodeKey, number>();
  for (const k of g.topo) {
    endingAt.set(k, 1 + Math.max(0, ...prereqsOf(g, k).map((p) => endingAt.get(p)!)));
  }
  const startingAt = new Map<CodeKey, number>();
  for (const k of [...g.topo].reverse()) {
    startingAt.set(k, 1 + Math.max(0, ...dependentsOf(g, k).map((d) => startingAt.get(d)!)));
  }
  const length = Math.max(0, ...endingAt.values());
  const nodes = new Set<CodeKey>();
  const edges = new Set<string>();
  if (length > 1) {
    for (const k of g.topo) {
      if (endingAt.get(k)! + startingAt.get(k)! - 1 === length) nodes.add(k);
      for (const d of dependentsOf(g, k)) {
        if (endingAt.get(k)! + startingAt.get(d)! === length) edges.add(edgeId(k, d));
      }
    }
  }
  const example: CodeKey[] = [];
  if (length > 1) {
    let cur = g.topo.find((k) => nodes.has(k) && endingAt.get(k) === 1);
    while (cur) {
      example.push(cur);
      cur = dependentsOf(g, cur).find((d) => edges.has(edgeId(cur!, d)));
    }
  }
  return { length, nodes, edges, example };
}

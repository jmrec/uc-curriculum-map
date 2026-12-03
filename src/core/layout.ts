import { dependentsOf, prereqsOf, type Graph } from './graph';
import type { CodeKey } from './types';

export interface LayoutOptions {
  columnWidth: number;
  rowHeight: number;
  /** Space above the first row for the term header. */
  top: number;
}

export interface Layout {
  /** Top-left position of each subject. */
  positions: Map<CodeKey, { x: number; y: number }>;
  /** One column per term index, 0..last. */
  columns: { term: number; x: number }[];
  /** Row index of each subject within its column. */
  rows: Map<CodeKey, number>;
}

export const DEFAULT_LAYOUT: LayoutOptions = { columnWidth: 214, rowHeight: 72, top: 48 };

/**
 * Term columns, rows ordered to reduce edge crossings (barycenter sweeps); unlinked subjects sink to the bottom.
 * With `rank`, each column is then sorted highest rank first, ties keeping that order.
 */
export function layoutGraph(
  g: Graph,
  opts: LayoutOptions = DEFAULT_LAYOUT,
  rank?: ReadonlyMap<CodeKey, number>,
): Layout {
  const lastTerm = Math.max(...g.curriculum.subjects.map((s) => s.term));
  const columns: CodeKey[][] = Array.from({ length: lastTerm + 1 }, () => []);
  for (const s of g.curriculum.subjects) columns[s.term]!.push(s.key);

  const linked = (k: CodeKey) => prereqsOf(g, k).length > 0 || dependentsOf(g, k).length > 0;
  const rowOf = new Map<CodeKey, number>();
  const index = () => columns.forEach((col) => col.forEach((k, i) => rowOf.set(k, i)));

  for (const col of columns) col.sort((a, b) => Number(linked(b)) - Number(linked(a)));
  index();

  const sortBy = (col: CodeKey[], neighbors: (k: CodeKey) => CodeKey[]) => {
    const score = new Map<CodeKey, number>();
    for (const k of col) {
      const ns = neighbors(k);
      score.set(k, ns.length ? ns.reduce((sum, n) => sum + rowOf.get(n)!, 0) / ns.length : Infinity);
    }
    col.sort((a, b) => {
      const la = linked(a);
      const lb = linked(b);
      if (la !== lb) return la ? -1 : 1;
      const sa = score.get(a)!;
      const sb = score.get(b)!;
      if (sa === sb) return rowOf.get(a)! - rowOf.get(b)!;
      return sa - sb;
    });
    col.forEach((k, i) => rowOf.set(k, i));
  };

  for (let pass = 0; pass < 4; pass++) {
    for (const col of columns) sortBy(col, (k) => prereqsOf(g, k));
    for (const col of [...columns].reverse()) sortBy(col, (k) => dependentsOf(g, k));
  }
  for (const col of columns) sortBy(col, (k) => prereqsOf(g, k));
  if (rank) {
    for (const col of columns) col.sort((a, b) => (rank.get(b) ?? 0) - (rank.get(a) ?? 0));
    index();
  }

  const positions = new Map<CodeKey, { x: number; y: number }>();
  columns.forEach((col, term) => {
    col.forEach((k, row) => positions.set(k, { x: term * opts.columnWidth, y: opts.top + row * opts.rowHeight }));
  });

  return {
    positions,
    columns: columns.map((_, term) => ({ term, x: term * opts.columnWidth })),
    rows: rowOf,
  };
}

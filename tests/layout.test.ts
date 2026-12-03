import { describe, expect, it } from 'vitest';
import { blockedCounts, buildGraph } from '../src/core/graph';
import { layoutGraph } from '../src/core/layout';
import { codeKey as k } from '../src/core/normalize';
import { parseCurriculum } from '../src/core/parseCurriculum';
import { loadFixture } from './helpers';

const graphOf = (f: string) => buildGraph(parseCurriculum(loadFixture(f)).value);

describe('layout', () => {
  it('puts each subject in its term column with no overlaps', () => {
    const g = graphOf('curriculum_bsit_netsec.html');
    const { positions, columns } = layoutGraph(g);
    expect(columns).toHaveLength(9);
    for (const s of g.curriculum.subjects) expect(positions.get(s.key)!.x).toBe(columns[s.term]!.x);
    const seen = new Set([...positions.values()].map((p) => `${p.x},${p.y}`));
    expect(seen.size).toBe(positions.size);
  });

  it('puts linked subjects above unlinked ones', () => {
    const g = graphOf('curriculum_bsit_netsec.html');
    const { rows } = layoutGraph(g);
    expect(rows.get(k('CC7'))).toBeGreaterThanOrEqual(6);
    expect(rows.get(k('HIST100'))).toBeGreaterThanOrEqual(6);
    expect(rows.get(k('CC2'))).toBeLessThan(6);
  });

  it('sorts each column by rank when given one', () => {
    const g = graphOf('curriculum_bsit_netsec.html');
    const rank = blockedCounts(g);
    const { rows } = layoutGraph(g, undefined, rank);
    for (const s of g.curriculum.subjects) {
      for (const t of g.curriculum.subjects) {
        if (s.term === t.term && rank.get(s.key)! > rank.get(t.key)!) {
          expect(rows.get(s.key)).toBeLessThan(rows.get(t.key)!);
        }
      }
    }
  });

  it('keeps chains roughly level', () => {
    const g = graphOf('curriculum_bsit_netsec.html');
    const { rows } = layoutGraph(g);
    expect(Math.abs(rows.get(k('CC3'))! - rows.get(k('CC4'))!)).toBe(1);
  });
});

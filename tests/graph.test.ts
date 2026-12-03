import { describe, expect, it } from 'vitest';
import {
  ancestors,
  blockedCounts,
  buildGraph,
  CycleError,
  descendants,
  longestChain,
  wouldCreateCycle,
} from '../src/core/graph';
import { failImpact } from '../src/core/plan';
import { codeKey as k } from '../src/core/normalize';
import { parseCurriculum } from '../src/core/parseCurriculum';
import { loadFixture } from './helpers';

const bsit = () => parseCurriculum(loadFixture('curriculum_bsit_netsec.html')).value;

describe('graph structure', () => {
  it('finds upstream and downstream subjects', () => {
    const g = buildGraph(bsit());
    expect(ancestors(g, k('CC14'))).toEqual(new Set([k('CC5'), k('CC13'), k('CC3'), k('CC2')]));
    expect(descendants(g, k('CC14'))).toEqual(new Set([k('CC16'), k('CIT4'), k('CC17'), k('CC6')]));
  });

  it('counts the subjects each subject blocks, ignoring passed ones', () => {
    const g = buildGraph(bsit());
    expect(blockedCounts(g).get(k('CC14'))).toBe(4);
    const passed = new Set([k('CC14'), k('CC16')]);
    const counts = blockedCounts(g, passed);
    expect(counts.get(k('CC14'))).toBe(0);
    expect(counts.get(k('CC5'))).toBe(blockedCounts(g).get(k('CC5'))! - 2);
  });

  it('finds the longest prerequisite chain', () => {
    const lc = longestChain(buildGraph(bsit()));
    expect(lc.length).toBe(7);
    expect(lc.example).toEqual(['CC2', 'CC3', 'CC13', 'CC5', 'CC14', 'CIT4', 'CC6'].map(k));
  });

  it('includes user-added edges and rejects cycles', () => {
    const g = buildGraph(bsit(), [{ from: k('CIT6'), to: k('CIT7') }]);
    expect(g.prereqs.get(k('CIT7'))).toEqual([k('CIT6')]);
    expect(wouldCreateCycle(g, k('CC6'), k('CC2'))).toBe(true);
    expect(wouldCreateCycle(g, k('CC2'), k('CC6'))).toBe(false);
    expect(() => buildGraph(bsit(), [{ from: k('CC6'), to: k('CC2') }])).toThrow(CycleError);
  });
});

describe('user prerequisites', () => {
  it('validates new links', async () => {
    const { checkNewEdge } = await import('../src/core/graph');
    const g = buildGraph(bsit());
    expect(checkNewEdge(g, k('CIT6'), k('CIT7'))).toBeNull();
    expect(checkNewEdge(g, k('CC2'), k('CC3'))).toMatch(/already requires/);
    expect(checkNewEdge(g, k('CC3'), k('CC4'))).toBeNull();
    expect(checkNewEdge(g, k('CIT7'), k('CIT6'))).toBeNull();
    expect(checkNewEdge(g, k('CC3'), k('CC2'))).toMatch(/loop/);
    expect(checkNewEdge(g, k('CC3'), k('CC3'))).toMatch(/itself/);
  });

  it('a user link changes the critical path', () => {
    expect(failImpact(buildGraph(bsit())).get(k('CIT6'))?.delay).toBe(1);
    const withLink = failImpact(buildGraph(bsit(), [{ from: k('CIT6'), to: k('CIT7') }]));
    expect(withLink.get(k('CIT6'))?.delay).toBe(2);
  });
});

describe('overriding portal prerequisites', () => {
  it('removed portal links stop counting', async () => {
    const { isPortalEdge } = await import('../src/core/graph');
    const c = bsit();
    expect(isPortalEdge(c, k('CC2'), k('CC3'))).toBe(true);
    expect(isPortalEdge(c, k('CIT6'), k('CIT7'))).toBe(false);
    const g = buildGraph(c, [], [{ from: k('CC13'), to: k('CC5') }]);
    expect(g.prereqs.get(k('CC5'))).toEqual([]);
    expect(longestChain(g).length).toBeLessThan(7);
  });
});

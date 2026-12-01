import { describe, expect, it } from 'vitest';
import { currentTermIndex, parseCurrentTerm } from '../src/core/currentTerm';
import { buildGraph } from '../src/core/graph';
import { plan } from '../src/core/plan';
import { codeKey as k } from '../src/core/normalize';
import { parseCurriculum } from '../src/core/parseCurriculum';
import { buildScenario } from '../src/core/scenario';
import { loadFixture } from './helpers';

const bsit = () => parseCurriculum(loadFixture('curriculum_bsit_netsec.html')).value;

describe('current term', () => {
  it('reads the enrollment term from the portal menu', () => {
    expect(parseCurrentTerm(loadFixture('side_bar.html'))).toMatchObject({
      schoolYearFrom: 2026,
      pos: 0,
      label: '26-27 - 1st Term',
    });
  });

  it('returns null on pages without it', () => {
    expect(parseCurrentTerm(loadFixture('curriculum_bpe.html'))).toBeNull();
  });

  it('maps to an absolute term in the curriculum', () => {
    const c = bsit();
    const now = { schoolYearFrom: 2026, pos: 0, label: '', seenAt: 0 };
    expect(currentTermIndex(c, now)).toBe(9);
    expect(currentTermIndex(c, { ...now, schoolYearFrom: 2024, pos: 2 })).toBe(5);
    expect(currentTermIndex(c, { ...now, schoolYearFrom: 2020 })).toBeNull();
  });

  it('nothing is planned before the current term', () => {
    const g = buildGraph(bsit());
    const sc = buildScenario(g, null, {}, 4);
    const p = plan(g, sc.planOptions);
    expect(p.termOf.get(k('CC1'))).toBe(6);
    expect(p.termOf.get(k('CC14'))).toBeGreaterThan(8);
  });
});

describe('term labels', () => {
  it('says Term, not Semester', async () => {
    const { termLabel } = await import('../src/core/terms');
    const c = bsit();
    expect(termLabel(c, 4)).toBe('Second Year · Second Term');
    expect(termLabel(c, 9)).toBe('Fourth Year · First Term');
  });
});

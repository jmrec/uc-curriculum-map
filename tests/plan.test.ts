import { describe, expect, it } from 'vitest';
import { buildGraph } from '../src/core/graph';
import { failImpact, inferStartTerm, passedSet, plan, recoveryPetitions, retakeOptions } from '../src/core/plan';
import { codeKey as k } from '../src/core/normalize';
import { parseCurriculum } from '../src/core/parseCurriculum';
import { parseEvaluation } from '../src/core/parseEvaluation';
import { loadFixture } from './helpers';

const bsit = () => parseCurriculum(loadFixture('curriculum_bsit_netsec.html')).value;

describe('planning', () => {
  it('a regular student finishes in the prescribed last term', () => {
    const g = buildGraph(bsit());
    const p = plan(g);
    expect(p.finishTerm).toBe(8);
    for (const s of g.curriculum.subjects) expect(p.termOf.get(s.key)).toBe(s.term);
  });

  it('failing a subject on the long chain delays graduation (prescribed offerings)', () => {
    const impact = failImpact(buildGraph(bsit()));
    expect(impact.get(k('CC2'))?.delay).toBe(1);
    expect(impact.get(k('CC14'))?.delay).toBe(1);
    expect(impact.get(k('CC7'))).toEqual({ delay: 0, delayWithPetitions: 0, petitions: [] });
    expect(impact.get(k('CIT8'))?.delay).toBe(3);
  });

  it('names the fewest petitions needed to recover', () => {
    const impact = failImpact(buildGraph(bsit()));
    expect(impact.get(k('CC14'))).toEqual({
      delay: 1,
      delayWithPetitions: 0,
      petitions: [k('CC14'), k('CIT4'), k('CC6')],
    });
    expect(impact.get(k('CIT8'))).toEqual({ delay: 3, delayWithPetitions: 1, petitions: [k('CIT8')] });
  });

  it('if offered every term, slack absorbs early failures', () => {
    const impact = failImpact(buildGraph(bsit()), { offering: 'any' });
    expect(impact.get(k('CC2'))?.delay).toBe(0);
    expect(impact.get(k('CIT8'))?.delay).toBe(1);
  });

  it('a petitioned offering can recover the lost year', () => {
    const g = buildGraph(bsit());
    const failedCC14 = plan(g, { failOnce: k('CC14') });
    expect(failedCC14.finishTerm).toBe(9);
    const one = plan(g, { failOnce: k('CC14'), extraOfferings: new Map([[k('CC14'), [5]]]) });
    expect(one.termOf.get(k('CC14'))).toBe(5);
    expect(one.finishTerm).toBe(9);
    const chain = plan(g, {
      failOnce: k('CC14'),
      extraOfferings: new Map([
        [k('CC14'), [5]],
        [k('CIT4'), [6]],
        [k('CC6'), [7]],
      ]),
    });
    expect(chain.finishTerm).toBe(8);
  });

  it('with petitions off, only regular offerings count', () => {
    const g = buildGraph(bsit());
    const impact = failImpact(g, {}, false);
    expect(impact.get(k('CC14'))).toEqual({ delay: 1, delayWithPetitions: 1, petitions: [] });
    expect(impact.get(k('CIT8'))).toEqual({ delay: 3, delayWithPetitions: 3, petitions: [] });

    const passed = new Set(g.curriculum.subjects.filter((s) => s.term < 4).map((s) => s.key));
    const failed = { passed, failed: new Set([k('CC14')]), startTerm: 5 };
    expect(recoveryPetitions(g, failed).petitions.length).toBeGreaterThan(0);
    const none = recoveryPetitions(g, failed, false);
    expect(none.petitions).toEqual([]);
    expect(none.finishTerm).toBe(plan(g, failed).finishTerm);

    expect(retakeOptions(g, failed, k('CC14')).length).toBeGreaterThan(1);
    expect(retakeOptions(g, failed, k('CC14'), false)).toEqual([
      { term: 7, petition: false, finishTerm: plan(g, failed).finishTerm, dependentPetitions: [] },
    ]);
  });

  it('a same-term prerequisite is taken in the same term, not a year later', () => {
    const g = buildGraph(bsit(), [{ from: k('CC3'), to: k('CC4') }]);
    expect(g.subjects.get(k('CC3'))!.term).toBe(g.subjects.get(k('CC4'))!.term);
    const p = plan(g);
    expect(p.termOf.get(k('CC4'))).toBe(p.termOf.get(k('CC3')));
    expect(p.finishTerm).toBe(8);
    const failed = plan(g, { failOnce: k('CC3') });
    expect(failed.termOf.get(k('CC4'))).toBe(failed.termOf.get(k('CC3')));
    expect(plan(g).termOf.get(k('CC3'))!).toBeGreaterThan(plan(g).termOf.get(k('CC2'))!);
  });

  it('uses evaluation progress: everything passed means nothing remains', () => {
    const g = buildGraph(bsit());
    const e = parseEvaluation(loadFixture('eval_anon.html')).value;
    const passed = passedSet(e);
    expect(passed.size).toBe(52);
    expect(inferStartTerm(g, e)).toBe(9);
    expect(plan(g, { passed, startTerm: 9 }).termOf.size).toBe(0);
  });
});

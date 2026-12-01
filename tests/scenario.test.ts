import { describe, expect, it } from 'vitest';
import { buildGraph } from '../src/core/graph';
import { failImpact, plan, recoveryPetitions, retakeOptions } from '../src/core/plan';
import { codeKey as k } from '../src/core/normalize';
import { parseCurriculum } from '../src/core/parseCurriculum';
import { parseEvaluation } from '../src/core/parseEvaluation';
import { buildScenario } from '../src/core/scenario';
import type { Evaluation } from '../src/core/types';
import { loadFixture } from './helpers';

const g = () => buildGraph(parseCurriculum(loadFixture('curriculum_bsit_netsec.html')).value);
const allPassed = () => parseEvaluation(loadFixture('eval_anon.html')).value;

describe('what-if scenarios', () => {
  it('without overrides it matches reality', () => {
    const sc = buildScenario(g(), allPassed());
    expect(sc.isWhatIf).toBe(false);
    expect(sc.planOptions.passed.size).toBe(52);
    expect(plan(g(), sc.planOptions).termOf.size).toBe(0);
  });

  it('failing CC14 blocks its dependents and replans them from now', () => {
    const graph = g();
    const sc = buildScenario(graph, allPassed(), { [k('CC14')]: 'failed' });
    expect(sc.changed).toEqual(new Set([k('CC14')]));
    expect(sc.status.get(k('CC14'))).toBe('failed');
    expect(new Set(sc.blockedBy.keys())).toEqual(new Set(['CC16', 'CIT4', 'CC17', 'CC6'].map(k)));
    expect(sc.blockedBy.get(k('CC6'))).toEqual([k('CC14')]);

    const p = plan(graph, sc.planOptions);
    expect(p.termOf.get(k('CC14'))).toBe(10);
    expect(p.termOf.get(k('CIT4'))).toBe(11);
    expect(p.termOf.get(k('CC6'))).toBe(12);
    expect(p.finishTerm).toBe(12);
  });

  it('failing a leaf subject only reschedules that subject', () => {
    const sc = buildScenario(g(), allPassed(), { [k('CC7')]: 'failed' });
    expect(sc.blockedBy.size).toBe(0);
    const p = plan(g(), sc.planOptions);
    expect(p.termOf.get(k('CC7'))).toBe(9);
    expect(p.finishTerm).toBe(9);
  });

  it('never finishes before the last passed subject', () => {
    const real = allPassed();
    const sc0 = buildScenario(g(), { ...real }, { [k('CC7')]: 'failed' });
    const p0 = plan(g(), { ...sc0.planOptions, startTerm: 0 });
    expect(p0.termOf.get(k('CC7'))).toBe(3);
    expect(p0.finishTerm).toBe(8);

    const sc = buildScenario(g(), allPassed(), {
      [k('CC1')]: 'failed',
      [k('CC8')]: 'failed',
      [k('ENGL100')]: 'failed',
    });
    expect(plan(g(), sc.planOptions).finishTerm).toBe(12);
  });

  it('works without an evaluation', () => {
    const sc = buildScenario(g(), null, { [k('CC2')]: 'failed' });
    const p = plan(g(), sc.planOptions);
    expect(p.termOf.get(k('CC2'))).toBe(3);
    expect(p.finishTerm).toBe(9);
  });

  it('real remaining subjects keep the real start term', () => {
    const real = allPassed();
    const progress: Evaluation['progress'] = {};
    for (const s of g().curriculum.subjects) {
      progress[s.key] = { status: s.term <= 3 ? 'passed' : 'not-taken', remark: '', creditEarned: null, color: null };
    }
    progress[k('CC1')] = { status: 'failed', remark: 'Failed', creditEarned: 0, color: null };
    const sc = buildScenario(g(), { ...real, progress }, { [k('CC5')]: 'failed' });
    const p = plan(g(), sc.planOptions);
    expect(sc.planOptions.startTerm).toBe(4);
    expect(p.termOf.get(k('CC1'))).toBe(6);
    expect(p.termOf.get(k('CC5'))).toBe(6);
  });

  it('failure impact accepts scenario options', () => {
    const sc = buildScenario(g(), null, {});
    expect(failImpact(g(), sc.planOptions).get(k('CC14'))?.delay).toBe(1);
  });

  it('suggests petitions to recover a what-if failure', () => {
    const graph = g();
    const sc = buildScenario(graph, allPassed(), { [k('CC14')]: 'failed' });
    const r = recoveryPetitions(graph, sc.planOptions);
    expect(r.finishTerm).toBe(11);
    expect(r.petitions).toEqual([k('CC14'), k('CIT4'), k('CC17'), k('CC6')]);
  });

  it('failure impact never reports negative delays in a what-if', () => {
    const graph = g();
    const sc = buildScenario(graph, allPassed(), { [k('CC14')]: 'failed' });
    for (const i of failImpact(graph, sc.planOptions).values()) {
      expect(i.delay).toBeGreaterThanOrEqual(0);
      expect(i.delayWithPetitions).toBeGreaterThanOrEqual(0);
    }
  });

  it('lists retake options for a failed last-term subject', () => {
    const graph = g();
    const sc = buildScenario(graph, allPassed(), { [k('CIT8')]: 'failed' });
    expect(retakeOptions(graph, sc.planOptions, k('CIT8'))).toEqual([
      { term: 9, petition: true, finishTerm: 9, dependentPetitions: [] },
      { term: 10, petition: true, finishTerm: 10, dependentPetitions: [] },
      { term: 11, petition: false, finishTerm: 11, dependentPetitions: [] },
    ]);
  });

  it('retake options include the petitions dependents need', () => {
    const graph = g();
    const sc = buildScenario(graph, allPassed(), { [k('CC14')]: 'failed' });
    const opts = retakeOptions(graph, sc.planOptions, k('CC14'));
    expect(opts[0]).toMatchObject({ term: 9, petition: true, finishTerm: 11 });
    expect(opts.at(-1)).toMatchObject({ term: 10, petition: false, finishTerm: 12 });
  });

  it('a subject marked not taken can only be taken from now on', () => {
    const graph = g();
    const sc = buildScenario(graph, allPassed(), { [k('CIT8')]: 'not-taken' }, 9);
    const p = plan(graph, sc.planOptions);
    expect(p.termOf.get(k('CIT8'))).toBe(11);
    expect(recoveryPetitions(graph, sc.planOptions)).toMatchObject({ finishTerm: 9, petitions: [k('CIT8')] });
    expect(retakeOptions(graph, sc.planOptions, k('CIT8')).map((o) => [o.term, o.petition])).toEqual([
      [9, true],
      [10, true],
      [11, false],
    ]);
  });

  it('failing a not-yet-taken subject: petitions only move the retake', () => {
    const graph = g();
    const sc = buildScenario(graph, allPassed(), { [k('CIT8')]: 'not-taken' }, 9);
    expect(failImpact(graph, sc.planOptions).get(k('CIT8'))).toEqual({
      delay: 3,
      delayWithPetitions: 1,
      petitions: [k('CIT8')],
    });
  });

  it('petitions are only suggested for terms that have not passed', () => {
    const graph = g();
    const sc = buildScenario(graph, allPassed(), { [k('HIST101')]: 'failed' }, 9);
    expect(plan(graph, sc.planOptions).finishTerm).toBe(10);
    expect(recoveryPetitions(graph, sc.planOptions)).toMatchObject({ finishTerm: 9, petitions: [k('HIST101')] });
  });
});

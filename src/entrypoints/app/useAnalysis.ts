import { useMemo } from 'react';
import { currentTermIndex } from '@/core/currentTerm';
import { blockedCounts, buildGraph, CycleError, longestChain, type Graph, type LongestChain } from '@/core/graph';
import {
  failImpact,
  plan,
  recoveryPetitions,
  type FailureImpact,
  type PetitionPlan,
  type Plan,
} from '@/core/plan';
import { buildScenario, type Scenario } from '@/core/scenario';
import { changeIds, type LinkChanges } from '@/core/linksFile';
import type { CodeKey, Curriculum, Evaluation, ProgramKey } from '@/core/types';
import type { Order, StoreShape } from '@/lib/storage';

export interface Analysis {
  ok: true;
  programKey: ProgramKey;
  curriculum: Curriculum;
  g: Graph;
  sc: Scenario;
  chain: LongestChain;
  plan: Plan;
  /** Plan without what-ifs, when what-ifs are active. */
  actual: Plan | null;
  impact: Map<CodeKey, FailureImpact>;
  recovery: PetitionPlan;
  /** The user's petitions setting. */
  petitions: boolean;
  /** How subjects are ordered within a term. */
  order: Order;
  /** Subjects each subject still blocks, from the actual record (what-ifs ignored so the order holds still). */
  blocked: Map<CodeKey, number>;
  /** True when the saved evaluation is for this curriculum. */
  mine: boolean;
  /** Current term as an index in this curriculum, if known and mine. */
  now: number | null;
  /** The student's own evaluation, whichever program it is for. */
  yours: Evaluation | undefined;
  /** The user's prerequisite changes for this program. */
  changes: LinkChanges;
  /** Prerequisites added by the user (ids as `edgeId`). */
  userEdges: Set<string>;
  /** Portal prerequisites the user switched off (ids as `edgeId`). */
  removedEdges: Set<string>;
  /** Display code for a subject key. */
  name: (k: string) => string;
}

export type AnalysisResult = Analysis | { ok: false; message: string };

export function useAnalysis(store: StoreShape, programKey: ProgramKey): AnalysisResult {
  const curriculum = store.curricula[programKey]!;
  const evaluation = store.evaluations[programKey];
  const added = store.edges[programKey];
  const removed = store.removedEdges[programKey];
  const mine = !!evaluation;
  const overrides = mine ? store.overrides[programKey] : undefined;
  const now = mine ? currentTermIndex(curriculum, store.currentTerm) : null;
  const yours = Object.values(store.evaluations)[0];
  const petitions = store.petitions;
  const order = store.order;

  return useMemo(() => {
    try {
      const changes: LinkChanges = { added: added ?? [], removed: removed ?? [] };
      const ids = changeIds(changes);
      const g = buildGraph(curriculum, changes.added, changes.removed);
      const sc = buildScenario(g, evaluation, overrides ?? {}, now);
      const record = sc.isWhatIf ? buildScenario(g, evaluation, {}, now) : sc;
      const actual = sc.isWhatIf ? plan(g, record.planOptions) : null;
      return {
        ok: true as const,
        programKey,
        curriculum,
        g,
        sc,
        chain: longestChain(g),
        plan: plan(g, sc.planOptions),
        actual,
        impact: failImpact(g, sc.planOptions, petitions),
        recovery: recoveryPetitions(g, sc.planOptions, petitions),
        petitions,
        order,
        blocked: blockedCounts(g, record.planOptions.passed),
        mine,
        now,
        yours,
        changes,
        userEdges: ids.added,
        removedEdges: ids.removed,
        name: (k: string) => g.subjects.get(k as CodeKey)?.code ?? k,
      };
    } catch (err) {
      if (err instanceof CycleError) return { ok: false as const, message: err.message };
      throw err;
    }
  }, [programKey, curriculum, evaluation, added, removed, overrides, now, mine, yours, petitions, order]);
}

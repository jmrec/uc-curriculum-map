import { ancestors, type Graph } from './graph';
import { inferStartTerm, type PlanOptions } from './plan';
import type { CodeKey, Evaluation, SubjectStatus } from './types';

/** Statuses a user can set by hand to ask "what if". */
export type Override = 'passed' | 'failed' | 'not-taken';
export type Overrides = Partial<Record<CodeKey, Override>>;

export type EffectiveStatus =
  | SubjectStatus
  /** Passed in reality, but a prerequisite is now hypothetically failed or not taken. */
  | 'blocked';

export interface Scenario {
  status: Map<CodeKey, EffectiveStatus>;
  /** Status from the real evaluation (or "not-taken" without one). */
  realStatus: Map<CodeKey, SubjectStatus>;
  /** Subjects whose status differs from the real evaluation because of an override. */
  changed: Set<CodeKey>;
  /** Blocked subject → the changed prerequisites (direct or indirect) blocking it. */
  blockedBy: Map<CodeKey, CodeKey[]>;
  /** Options to feed to `plan` / `failImpact`. */
  planOptions: Required<Pick<PlanOptions, 'passed' | 'failed' | 'startTerm'>>;
  /** True when any override is in effect. */
  isWhatIf: boolean;
}

const isDone = (s: EffectiveStatus) => s === 'passed';

/**
 * Combines real progress with what-if overrides. Changed subjects are (re)taken from
 * the current term on; real passes that depend on them become "blocked" and are retaken too.
 */
export function buildScenario(
  g: Graph,
  evaluation: Evaluation | null | undefined,
  overrides: Overrides = {},
  /** Current term index; nothing is planned before it. */
  now: number | null = null,
): Scenario {
  const real = new Map<CodeKey, SubjectStatus>();
  for (const s of g.curriculum.subjects) {
    real.set(s.key, evaluation?.progress[s.key]?.status ?? 'not-taken');
  }

  const status = new Map<CodeKey, EffectiveStatus>();
  const changed = new Set<CodeKey>();
  for (const [k, r] of real) {
    const o = overrides[k];
    status.set(k, o ?? r);
    if (o && o !== r) changed.add(k);
  }

  const blockedBy = new Map<CodeKey, CodeKey[]>();
  for (const k of g.topo) {
    if (status.get(k) !== 'passed' || changed.has(k)) continue;
    const blockers = [...ancestors(g, k)].filter((a) => changed.has(a) && !isDone(status.get(a)!));
    if (blockers.length) {
      status.set(k, 'blocked');
      blockedBy.set(k, blockers);
    }
  }

  const passed = new Set<CodeKey>();
  const failed = new Set<CodeKey>();
  for (const [k, s] of status) {
    if (s === 'passed') passed.add(k);
    else if (s === 'failed' || s === 'deficient') failed.add(k);
  }

  return {
    status,
    realStatus: real,
    changed,
    blockedBy,
    planOptions: { passed, failed, startTerm: Math.max(inferStartTerm(g, evaluation), now ?? 0) },
    isWhatIf: changed.size > 0,
  };
}

import { descendants, prereqsOf, type Graph } from './graph';
import type { CodeKey, Evaluation, Subject } from './types';

export type OfferingModel =
  /** Offered only in its prescribed term of the year. */
  | 'prescribed'
  
  /** Offered every term. */
  | 'any';

export interface PlanOptions {
  /** Subjects already completed. */
  passed?: ReadonlySet<CodeKey>;
  /** First absolute term that can still be scheduled into. */
  startTerm?: number;
  offering?: OfferingModel;
  /** Extra terms a subject is offered in, e.g. by petition. */
  extraOfferings?: ReadonlyMap<CodeKey, readonly number[]>;
  /** Simulate failing this subject once. */
  failOnce?: CodeKey;
  /** Term of the failed attempt; defaults to its first possible one. */
  failOnceAt?: number;
  /** Subjects assumed petitioned: offered every term. */
  flexible?: ReadonlySet<CodeKey>;
  /** Subjects failed in their prescribed term, so retaken later. */
  failed?: ReadonlySet<CodeKey>;
}

export interface Plan {
  /** Term each remaining subject is scheduled in; passed subjects are absent. */
  termOf: Map<CodeKey, number>;
  /** Last term with a subject in it, scheduled or passed. */
  finishTerm: number;
}

const MAX_TERMS_AHEAD = 60;

/**
 * Greedy schedule, ignoring unit loads: each remaining subject goes in the earliest
 * offered term no earlier than its prescribed term or `startTerm`, and after its
 * prerequisites (or alongside one prescribed for the same term).
 */
export function plan(g: Graph, opts: PlanOptions = {}): Plan {
  const {
    passed = new Set(),
    startTerm = 0,
    offering = 'prescribed',
    extraOfferings,
    failOnce,
    failOnceAt,
    flexible,
    failed,
  } = opts;
  const tpy = g.curriculum.termsPerYear;
  const termOf = new Map<CodeKey, number>();

  const offered = (s: Subject, t: number) =>
    offering === 'any' ||
    t % tpy === s.term % tpy ||
    (flexible?.has(s.key) ?? false) ||
    (extraOfferings?.get(s.key)?.includes(t) ?? false);

  const nextOffering = (s: Subject, from: number) => {
    for (let t = from; t < from + MAX_TERMS_AHEAD; t++) if (offered(s, t)) return t;
    return from;
  };

  for (const k of g.topo) {
    if (passed.has(k)) continue;
    const s = g.subjects.get(k)!;
    let earliest = Math.max(failed?.has(k) ? s.term + 1 : s.term, startTerm);
    for (const p of prereqsOf(g, k)) {
      const pt = termOf.get(p);
      if (pt === undefined) continue;
      const together = g.subjects.get(p)!.term === s.term;
      earliest = Math.max(earliest, together ? pt : pt + 1);
    }
    let t = nextOffering(s, earliest);
    if (k === failOnce) t = nextOffering(s, Math.max(earliest, (failOnceAt ?? t) + 1));
    termOf.set(k, t);
  }

  let finishTerm = -1;
  for (const s of g.curriculum.subjects) {
    finishTerm = Math.max(finishTerm, termOf.get(s.key) ?? (passed.has(s.key) ? s.term : -1));
  }
  return { termOf, finishTerm };
}

export interface FailureImpact {
  /** Terms graduation slips if you fail it once. */
  delay: number;
  /** Terms it slips if you also petition the subjects in `petitions`. */
  delayWithPetitions: number;
  /** Fewest petitions (greedy) for `delayWithPetitions`; empty if they don't help. */
  petitions: CodeKey[];
}

type ImpactOptions = Omit<PlanOptions, 'failOnce' | 'failOnceAt' | 'flexible'>;

/** What failing each remaining subject once does to the finish. `delay > 0` means critical. */
export function failImpact(g: Graph, opts: ImpactOptions = {}, allowPetitions = true): Map<CodeKey, FailureImpact> {
  const basePlan = plan(g, opts);
  const base = basePlan.finishTerm;
  const impact = new Map<CodeKey, FailureImpact>();
  for (const k of g.topo) {
    if (opts.passed?.has(k)) continue;
    const failOnceAt = basePlan.termOf.get(k);
    const delay = plan(g, { ...opts, failOnce: k, failOnceAt }).finishTerm - base;
    if (delay <= 0 || !allowPetitions) {
      impact.set(k, { delay: Math.max(0, delay), delayWithPetitions: Math.max(0, delay), petitions: [] });
      continue;
    }
    const recovery = minimalPetitions(g, { ...opts, failOnce: k, failOnceAt }, new Set([k, ...descendants(g, k)]));
    const delayWithPetitions = Math.max(0, recovery.finishTerm - base);
    impact.set(
      k,
      delayWithPetitions < delay
        ? { delay, delayWithPetitions, petitions: recovery.petitions }
        : { delay, delayWithPetitions: delay, petitions: [] },
    );
  }
  return impact;
}

export interface PetitionPlan {
  finishTerm: number;
  /** Subjects to petition, in prerequisite order. */
  petitions: CodeKey[];
  plan: Plan;
}

/** Earliest finish reachable by petitioning `candidates`, greedily pruned to the petitions needed. */
export function minimalPetitions(
  g: Graph,
  opts: Omit<PlanOptions, 'flexible'>,
  candidates: ReadonlySet<CodeKey>,
): PetitionPlan {
  const tpy = g.curriculum.termsPerYear;
  const run = (flexible: ReadonlySet<CodeKey>) => plan(g, { ...opts, flexible });

  let flexible = new Set(candidates);
  const best = run(flexible).finishTerm;
  for (const k of [...g.topo].reverse()) {
    if (!flexible.has(k)) continue;
    const trial = new Set(flexible);
    trial.delete(k);
    if (run(trial).finishTerm <= best) flexible = trial;
  }

  const p = run(flexible);
  const petitions = g.topo.filter((k) => {
    if (!flexible.has(k)) return false;
    const t = p.termOf.get(k);
    const s = g.subjects.get(k)!;
    return t !== undefined && t % tpy !== s.term % tpy && !(opts.extraOfferings?.get(k)?.includes(t) ?? false);
  });
  return { finishTerm: p.finishTerm, petitions, plan: p };
}

export interface RetakeOption {
  /** Term the subject is (re)taken in. */
  term: number;
  /** True if that term needs a petition. */
  petition: boolean;
  finishTerm: number;
  /** Subjects depending on it that also need a petition for this finish. */
  dependentPetitions: CodeKey[];
}

/**
 * Each term a remaining subject could be taken in, from the earliest (by petition) to
 * its next regular offering, with the resulting finish.
 */
export function retakeOptions(g: Graph, opts: ImpactOptions, k: CodeKey, allowPetitions = true): RetakeOption[] {
  const base = plan(g, opts);
  const regular = base.termOf.get(k);
  if (regular === undefined) return [];
  if (!allowPetitions) return [{ term: regular, petition: false, finishTerm: base.finishTerm, dependentPetitions: [] }];
  const earliest = plan(g, { ...opts, flexible: new Set([k]) }).termOf.get(k)!;
  const dependents = descendants(g, k);
  const options: RetakeOption[] = [];
  for (let term = earliest; term <= regular; term++) {
    const petition = term !== regular;
    const extraOfferings = new Map(opts.extraOfferings ?? []);
    if (petition) extraOfferings.set(k, [...(extraOfferings.get(k) ?? []), term]);
    const r = minimalPetitions(g, { ...opts, extraOfferings }, dependents);
    options.push({ term, petition, finishTerm: r.finishTerm, dependentPetitions: r.petitions });
  }
  return options;
}

/** Last term of the curriculum as prescribed: the on-time finish. */
export function onTimeFinish(g: Graph): number {
  return Math.max(...g.curriculum.subjects.map((s) => s.term));
}

/** Petitions that get the current situation back on track; the regular plan without petitions. */
export function recoveryPetitions(g: Graph, opts: ImpactOptions = {}, allowPetitions = true): PetitionPlan {
  if (!allowPetitions) {
    const p = plan(g, opts);
    return { finishTerm: p.finishTerm, petitions: [], plan: p };
  }
  const remaining = new Set(g.topo.filter((k) => !opts.passed?.has(k)));
  return minimalPetitions(g, opts, remaining);
}

export function passedSet(evaluation: Evaluation | null | undefined): Set<CodeKey> {
  const out = new Set<CodeKey>();
  if (!evaluation) return out;
  for (const [k, p] of Object.entries(evaluation.progress)) {
    if (p.status === 'passed') out.add(k as CodeKey);
  }
  return out;
}

/** Guess at the next term to schedule: the one after the latest graded subject. */
export function inferStartTerm(g: Graph, evaluation: Evaluation | null | undefined): number {
  if (!evaluation) return 0;
  let last = -1;
  for (const s of g.curriculum.subjects) {
    const st = evaluation.progress[s.key]?.status;
    if (st === 'passed' || st === 'failed' || st === 'deficient') last = Math.max(last, s.term);
  }
  return last + 1;
}

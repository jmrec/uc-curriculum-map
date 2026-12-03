import { useMemo } from 'react';
import type { Graph } from '@/core/graph';
import { onTimeFinish, retakeOptions } from '@/core/plan';
import { setOrder, setPetitions, type Order } from '@/lib/storage';
import type { EffectiveStatus, Override, Scenario } from '@/core/scenario';
import { termLabel } from '@/core/terms';
import type { CodeKey, Curriculum, Evaluation, ProgramKey } from '@/core/types';
import { setOverride } from '@/lib/storage';

export function delayText(terms: number) {
  if (terms <= 0) return 'no delay';
  return `+${terms} term${terms === 1 ? '' : 's'}`;
}

export function programName(course: string, major: string) {
  const short = course
    .replace(/^BACHELOR OF SCIENCE IN /i, 'BS ')
    .replace(/^BACHELOR OF ARTS IN /i, 'BA ')
    .replace(/^BACHELOR OF /i, 'B. ');
  return major ? `${short} – ${major}` : short;
}

export const STATUS_LABEL: Record<EffectiveStatus, string> = {
  passed: 'Passed',
  failed: 'Failed',
  'not-taken': 'Not taken',
  deficient: 'Credit short',
  unknown: 'Unknown',
  blocked: 'Blocked',
};
const SETTABLE: Override[] = ['passed', 'failed', 'not-taken'];

export function StatusSelect({
  sc,
  programKey,
  k,
  code,
}: {
  sc: Scenario;
  programKey: ProgramKey;
  k: CodeKey;
  code: string;
}) {
  const st = sc.status.get(k)!;
  return (
    <select
      aria-label={`Status of ${code}`}
      value={st}
      onChange={(e) => {
        const value = e.target.value as Override;
        // Picking the real status again removes the override.
        setOverride(programKey, k, value === sc.realStatus.get(k) ? null : value);
      }}
    >
      {!SETTABLE.includes(st as Override) && (
        <option value={st} disabled>
          {STATUS_LABEL[st]}
        </option>
      )}
      {SETTABLE.map((o) => (
        <option key={o} value={o}>
          {STATUS_LABEL[o]}
        </option>
      ))}
    </select>
  );
}

export function RetakeOptions({
  g,
  sc,
  k,
  name,
  petitions,
}: {
  g: Graph;
  sc: Scenario;
  k: CodeKey;
  name: (k: string) => string;
  petitions: boolean;
}) {
  const st = sc.status.get(k);
  const verb = st === 'not-taken' ? 'Take' : 'Retake';
  const applies = st === 'failed' || st === 'deficient' || st === 'not-taken';
  const options = useMemo(
    () => (applies ? retakeOptions(g, sc.planOptions, k, petitions) : []),
    [applies, g, sc, k, petitions],
  );
  const onTime = onTimeFinish(g);
  if (options.length === 0) return null;
  if (options.length === 1) {
    const only = options[0]!;
    if (only.term === g.subjects.get(k)!.term) return null;
    return <span className="note">→ {termLabel(g.curriculum, only.term)}</span>;
  }
  return (
    <ul className="retakes" aria-label={`${verb} options`}>
      {options.map((o) => (
        <li key={o.term}>
          {verb} {termLabel(g.curriculum, o.term)} {o.petition ? '(petition or cross-enroll)' : '(regular)'} →{' '}
          <strong>{o.finishTerm <= onTime ? 'on time' : delayText(o.finishTerm - onTime)}</strong>
          {o.dependentPetitions.length > 0 && (
            <> if you also petition or cross-enroll in {o.dependentPetitions.map(name).join(', ')}</>
          )}
        </li>
      ))}
    </ul>
  );
}

export function NotYours({ evaluation }: { evaluation: Evaluation | undefined }) {
  return (
    <p className="notice">
      {evaluation ? (
        <>
          Your saved evaluation is for{' '}
          <strong>
            {programName(evaluation.course, evaluation.major)} ({evaluation.yearFrom}–{evaluation.yearTo})
          </strong>
          , not this curriculum, so progress isn't shown. You can still explore its prerequisites.
        </>
      ) : (
        <>Open your residency evaluation on the portal to see your progress on your own curriculum.</>
      )}
    </p>
  );
}

export function Comparison({ curriculum, whatIf, actual }: { curriculum: Curriculum; whatIf: number; actual: number }) {
  const diff = whatIf - actual;
  if (diff === 0) return <p className="muted">Same finish as your actual record.</p>;
  return (
    <p className={diff > 0 ? 'error' : 'good'}>
      {diff > 0 ? `${delayText(diff)} later` : `${-diff} term${diff === -1 ? '' : 's'} earlier`} than your actual record
      ({termLabel(curriculum, actual)}).
    </p>
  );
}

export function PetitionToggle({ on }: { on: boolean }) {
  return (
    <button
      type="button"
      className="setting-toggle"
      aria-pressed={on}
      title={
        on
          ? 'Plans assume you can take a subject outside its usual term by petitioning for it to be opened or cross-enrolling where another college runs it. Click to plan without either.'
          : 'Plans assume every subject is taken in its usual term. Click to allow petitions and cross-enrolling.'
      }
      onClick={() => setPetitions(!on)}
    >
      Petition / cross-enroll: {on ? 'on' : 'off'}
    </button>
  );
}

export function OrderToggle({ order }: { order: Order }) {
  const on = order === 'blocking';
  return (
    <button
      type="button"
      className="setting-toggle"
      aria-pressed={on}
      title="Within each term, put the subjects that block the most later subjects at the top."
      onClick={() => setOrder(on ? 'term' : 'blocking')}
    >
      Most blocking first
    </button>
  );
}

export function blocksText(n: number) {
  return `blocks ${n} subject${n === 1 ? '' : 's'}`;
}

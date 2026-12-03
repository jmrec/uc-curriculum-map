import { termLabel } from '@/core/terms';
import type { StoreShape } from '@/lib/storage';
import { LinksSection } from './LinksSection';
import type { Analysis } from './useAnalysis';
import { blocksText, Comparison, delayText, OrderToggle, PetitionToggle, RetakeOptions, StatusSelect } from './ui';

export function Overview({ a, store }: { a: Analysis; store: StoreShape }) {
  const { g, sc, chain, plan: p, actual, impact, recovery, mine, now, curriculum, name, petitions, order, blocked } = a;
  const byBlocking = order === 'blocking';

  const critical = [...impact.entries()]
    // Failed subjects get retake options instead.
    .filter(([k, i]) => i.delay > 0 && sc.status.get(k) !== 'failed' && sc.status.get(k) !== 'deficient')
    .sort((x, y) => g.subjects.get(x[0])!.term - g.subjects.get(y[0])!.term);
  if (byBlocking) critical.sort((x, y) => blocked.get(y[0])! - blocked.get(x[0])!);
  const passedCount = sc.planOptions.passed.size;
  const remaining = curriculum.subjects.length - passedCount;

  return (
    <div className="overview">
      <div className="overview-tools">
        <PetitionToggle on={petitions} />
        <OrderToggle order={order} />
        <span className="muted">
          {petitions
            ? 'Plans may take a subject outside its usual term: petition for it to be opened, or cross-enroll where another college runs it.'
            : 'Plans take every subject in its usual term.'}
        </span>
      </div>
      {mine && (
        <section>
          <h2>Progress</h2>
          {store.currentTerm && (
            <p className="muted">
              Now: {store.currentTerm.label}
              {now !== null && <> (your {termLabel(curriculum, now)})</>}
            </p>
          )}
          <p>
            {passedCount} of {curriculum.subjects.length} subjects passed.{' '}
            {remaining > 0 ? (
              <>
                Projected to finish in <strong>{termLabel(curriculum, p.finishTerm)}</strong>.
              </>
            ) : (
              <strong>All subjects passed.</strong>
            )}
          </p>
          {actual && <Comparison curriculum={curriculum} whatIf={p.finishTerm} actual={actual.finishTerm} />}
          {recovery.finishTerm < p.finishTerm && (
            <p>
              Petition or cross-enroll in <strong>{recovery.petitions.map(name).join(', ')}</strong> to finish in{' '}
              {termLabel(curriculum, recovery.finishTerm)} instead.
            </p>
          )}
        </section>
      )}

      <section>
        <h2>Longest prerequisite chain ({chain.length} subjects)</h2>
        {chain.length > 1 ? (
          <ol className="chain">
            {chain.example.map((k) => (
              <li key={k}>
                <strong>{name(k)}</strong> {g.subjects.get(k)!.name.toLowerCase()}
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">No prerequisite chains in this curriculum.</p>
        )}
      </section>

      {remaining > 0 && critical.length > 0 && (
        <section>
          <h2>Failing these delays graduation</h2>
          <p className="muted">
            Assumes each subject is only offered in its usual term of the year.
            {petitions &&
              ' To take it in another term, petition for it to be opened (if enough students sign up) or cross-enroll where another college runs it.'}
          </p>
          <table>
            <thead>
              <tr>
                <th>Subject</th>
                <th>If failed</th>
                {petitions && <th>Petition or cross-enroll</th>}
              </tr>
            </thead>
            <tbody>
              {critical.map(([k, i]) => (
                <tr key={k} className={chain.nodes.has(k) ? 'on-chain' : undefined}>
                  <td title={`${g.subjects.get(k)!.name} · ${termLabel(curriculum, p.termOf.get(k)!)}`}>
                    {name(k)}
                    {byBlocking && blocked.get(k)! > 0 && <div className="muted">{blocksText(blocked.get(k)!)}</div>}
                  </td>
                  <td>{delayText(i.delay)}</td>
                  {petitions && (
                    <td>
                      {i.petitions.length === 0 ? (
                        <span className="muted">no help</span>
                      ) : (
                        <>
                          {delayText(i.delayWithPetitions)}
                          <div className="muted">{i.petitions.map(name).join(', ')}</div>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <LinksSection a={a} />

      <SubjectList a={a} />
    </div>
  );
}

function SubjectList({ a }: { a: Analysis }) {
  const { g, sc, plan: p, mine, programKey, name, order, blocked } = a;
  const c = g.curriculum;
  const byBlocking = order === 'blocking';
  const byTerm = new Map<number, typeof c.subjects>();
  for (const s of c.subjects) byTerm.set(s.term, [...(byTerm.get(s.term) ?? []), s]);
  if (byBlocking) for (const list of byTerm.values()) list.sort((x, y) => blocked.get(y.key)! - blocked.get(x.key)!);

  return (
    <section>
      <h2>Subjects</h2>
      {mine && <p className="muted">Change a status to see what happens, e.g. mark a passed subject as failed.</p>}
      {[...byTerm.entries()].map(([term, subjects]) => (
        <details key={term} open>
          <summary>{termLabel(c, term)}</summary>
          <ul className="subjects">
            {subjects.map((s) => {
              const st = sc.status.get(s.key)!;
              const blockers = sc.blockedBy.get(s.key);
              const at = p.termOf.get(s.key);
              return (
                <li key={s.key} className={`st-${st}${sc.changed.has(s.key) ? ' changed' : ''}`}>
                  <div className="subj">
                    <strong>{s.code}</strong>
                    <span className="muted">{s.name.toLowerCase()}</span>
                    {byBlocking && blocked.get(s.key)! > 0 && <span className="note">{blocksText(blocked.get(s.key)!)}</span>}
                    {blockers && <span className="note">needs {blockers.map(name).join(', ')}</span>}
                    {at !== undefined && at !== s.term && st === 'blocked' && (
                      <span className="note">→ {termLabel(c, at)}</span>
                    )}
                    {mine && <RetakeOptions g={g} sc={sc} k={s.key} name={name} petitions={a.petitions} />}
                  </div>
                  {mine && <StatusSelect sc={sc} programKey={programKey} k={s.key} code={s.code} />}
                </li>
              );
            })}
          </ul>
        </details>
      ))}
    </section>
  );
}

export function ProgressBrief({ a }: { a: Analysis }) {
  const { sc, plan: p, actual, recovery, curriculum, name, g } = a;
  const remaining = curriculum.subjects.length - sc.planOptions.passed.size;
  if (remaining === 0) return <p className="brief">All subjects passed.</p>;
  const late = actual ? p.finishTerm - actual.finishTerm : 0;
  return (
    <p className="brief">
      Finish: <strong>{termLabel(curriculum, p.finishTerm)}</strong>
      {late > 0 && <span className="error"> ({delayText(late)})</span>}
      {recovery.finishTerm < p.finishTerm && (
        <>
          {' '}
          · petition or cross-enroll {recovery.petitions.map(name).join(', ')} →{' '}
          {termLabel(g.curriculum, recovery.finishTerm)}
        </>
      )}
    </p>
  );
}

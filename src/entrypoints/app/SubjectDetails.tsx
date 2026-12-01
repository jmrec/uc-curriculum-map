import { checkNewEdge, dependentsOf, edgeId, prereqsOf } from '@/core/graph';
import { termLabel } from '@/core/terms';
import type { CodeKey } from '@/core/types';
import type { Analysis } from './useAnalysis';
import { delayText, RetakeOptions, STATUS_LABEL, StatusSelect } from './ui';

/** Bottom sheet for the subject selected in the graph. */
export function SubjectDetails({
  a,
  k,
  onSelect,
  onAddEdge,
  onRemoveEdge,
}: {
  a: Analysis;
  k: CodeKey;
  onSelect: (k: CodeKey | null) => void;
  onAddEdge: (from: CodeKey, to: CodeKey) => void;
  onRemoveEdge: (from: CodeKey, to: CodeKey) => void;
}) {
  const { g, sc, impact, plan: p, mine, programKey, name, chain, userEdges, changes } = a;
  const s = g.subjects.get(k);
  if (!s) return null;
  const st = sc.status.get(k)!;
  const needs = prereqsOf(g, k);
  const unlocks = dependentsOf(g, k);
  const i = impact.get(k);
  const at = p.termOf.get(k);
  const units = s.lecUnits + s.labUnits;

  const removedNeeds = changes.removed.filter((e) => e.to === k);
  const removedUnlocks = changes.removed.filter((e) => e.from === k);

  const candidates = g.curriculum.subjects
    .filter((x) => checkNewEdge(g, x.key, k) === null && !removedNeeds.some((e) => e.from === x.key))
    .sort((x, y) => x.term - y.term || x.code.localeCompare(y.code));

  /** `id(x)` is the edge between this subject and x. Any link can be removed. */
  const chips = (keys: CodeKey[], id: (x: CodeKey) => { from: CodeKey; to: CodeKey }) =>
    keys.length ? (
      <span className="chips">
        {keys.map((x) => {
          const edge = id(x);
          const user = userEdges.has(edgeId(edge.from, edge.to));
          return (
            <span key={x} className={`chip-wrap removable${user ? ' user' : ''}`}>
              <button
                type="button"
                className="chip"
                onClick={() => onSelect(x)}
                title={user ? 'Added by you' : 'From the curriculum'}
              >
                {name(x)}
              </button>
              <button
                type="button"
                className="chip-x"
                aria-label={`Remove ${name(edge.from)} as a prerequisite of ${name(edge.to)}`}
                title={user ? 'Remove your link' : 'Remove (override the curriculum)'}
                onClick={() => onRemoveEdge(edge.from, edge.to)}
              >
                ×
              </button>
            </span>
          );
        })}
      </span>
    ) : (
      <span className="muted">none</span>
    );

  /** Removed portal links, each with a restore button. */
  const removedChips = (
    list: { from: CodeKey; to: CodeKey }[],
    other: (e: { from: CodeKey; to: CodeKey }) => CodeKey,
  ) =>
    list.length > 0 && (
      <span className="chips removed-chips">
        <span className="muted small">removed:</span>
        {list.map((e) => (
          <button
            key={`${e.from}>${e.to}`}
            type="button"
            className="chip removed"
            title="Removed by you. Click to restore the curriculum's link."
            aria-label={`Restore ${name(e.from)} as a prerequisite of ${name(e.to)}`}
            onClick={() => onAddEdge(e.from, e.to)}
          >
            {name(other(e))} ↺
          </button>
        ))}
      </span>
    );

  return (
    <aside className="sheet" aria-label={`${s.code} details`}>
      <div className="sheet-head">
        <div>
          <strong>{s.code}</strong> <span className="muted">· {units} units</span>
          <div className="sheet-name">{s.name.toLowerCase()}</div>
        </div>
        <button type="button" className="close" aria-label="Close" onClick={() => onSelect(null)}>
          ×
        </button>
      </div>

      <dl className="facts">
        <dt>Term</dt>
        <dd>
          {termLabel(g.curriculum, s.term)}
          {at !== undefined && at !== s.term && <span className="note"> → now {termLabel(g.curriculum, at)}</span>}
        </dd>
        {mine && (
          <>
            <dt>Status</dt>
            <dd>
              <StatusSelect sc={sc} programKey={programKey} k={k} code={s.code} />
              {sc.realStatus.get(k) !== st && st !== 'blocked' && (
                <span className="muted"> (really {STATUS_LABEL[sc.realStatus.get(k)!].toLowerCase()})</span>
              )}
              {sc.blockedBy.get(k) && (
                <div className="note">blocked: needs {sc.blockedBy.get(k)!.map(name).join(', ')}</div>
              )}
            </dd>
          </>
        )}
        <dt>Needs</dt>
        <dd>
          {chips(needs, (x) => ({ from: x, to: k }))}
          {removedChips(removedNeeds, (e) => e.from)}
          {candidates.length > 0 && (
            <select
              className="add-prereq"
              aria-label={`Add a prerequisite to ${s.code}`}
              value=""
              onChange={(e) => e.target.value && onAddEdge(e.target.value as CodeKey, k)}
            >
              <option value="">+ Add prerequisite…</option>
              {candidates.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.code} — {x.name.toLowerCase()}
                </option>
              ))}
            </select>
          )}
        </dd>
        <dt>Unlocks</dt>
        <dd>
          {chips(unlocks, (x) => ({ from: k, to: x }))}
          {removedChips(removedUnlocks, (e) => e.to)}
        </dd>
        {i && i.delay > 0 && st !== 'failed' && st !== 'deficient' && (
          <>
            <dt>If failed</dt>
            <dd>
              <span className="error">{delayText(i.delay)}</span>
              {i.petitions.length > 0 && (
                <span className="muted">
                  {' '}
                  · {delayText(i.delayWithPetitions)} if you petition or cross-enroll in{' '}
                  {i.petitions.map(name).join(', ')}
                </span>
              )}
            </dd>
          </>
        )}
      </dl>

      {chain.nodes.has(k) && <p className="muted small">On the longest prerequisite chain.</p>}
      {mine && <RetakeOptions g={g} sc={sc} k={k} name={name} petitions={a.petitions} />}
    </aside>
  );
}

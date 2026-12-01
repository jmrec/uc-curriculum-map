import { useRef, useState } from 'react';
import { exportLinks, LinksFileError, parseLinksFile, planImport, type ParsedLinks } from '@/core/linksFile';
import { addLink, removeLink, setLinkChanges } from '@/lib/storage';
import type { Analysis } from './useAnalysis';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "Your prerequisite changes": list, undo, export and import. */
export function LinksSection({ a }: { a: Analysis }) {
  const { curriculum, programKey, name, changes } = a;
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<ParsedLinks | null>(null);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const total = changes.added.length + changes.removed.length;

  const say = (msg: string) => {
    setError(null);
    setStatus(msg);
  };
  const fail = (msg: string) => {
    setStatus(null);
    setError(msg);
  };

  const fileName = () => {
    const slug = `${curriculum.course} ${curriculum.major}`
      .toLowerCase()
      .replace(/bachelor of science in /g, 'bs ')
      .replace(/bachelor of /g, 'b ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `curriculum-map-links-${slug}-${curriculum.yearFrom}.json`;
  };

  const download = () => {
    const blob = new Blob([exportLinks(curriculum, changes)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName();
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(`Exported ${plural(total, 'change')}.`);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exportLinks(curriculum, changes));
      say('Copied. Paste it to share; others can import it with “Paste”.');
    } catch {
      fail("Couldn't copy to the clipboard. Use Export instead.");
    }
  };

  const read = (text: string) => {
    try {
      setPending(parseLinksFile(text));
      setPasting(false);
      setPasted('');
      setStatus(null);
      setError(null);
    } catch (err) {
      fail(err instanceof LinksFileError ? err.message : "Couldn't read that file.");
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (fileInput.current) fileInput.current.value = '';
    if (file.size > 1_000_000) return fail('That file is too big to be a links file.');
    read(await file.text());
  };

  const apply = async (mode: 'merge' | 'replace') => {
    if (!pending) return;
    const plan = planImport(curriculum, changes, pending, mode);
    await setLinkChanges(programKey, plan.result);
    setPending(null);
    const parts = [
      plan.added.length > 0 && `${plural(plan.added.length, 'link')} added`,
      plan.removed.length > 0 && `${plural(plan.removed.length, 'curriculum link')} removed`,
      plan.dropped > 0 && `${plan.dropped} of your changes dropped`,
      plan.skipped.length > 0 && `${plan.skipped.length} skipped`,
    ].filter(Boolean);
    say(`Imported: ${parts.join(', ') || 'nothing changed'}.`);
  };

  return (
    <section>
      <h2>Your prerequisite changes ({total})</h2>
      <p className="muted">
        Links you added because the portal leaves them out, and curriculum links you removed. Share them with classmates
        on the same curriculum.
      </p>

      {total === 0 && (
        <p className="muted">
          None yet. Add or remove links from a subject's details, or with “Edit links” in the graph, or import a file.
        </p>
      )}

      {changes.added.length > 0 && (
        <>
          <h3>Added</h3>
          <ul className="links">
            {changes.added.map((e) => (
              <li key={`${e.from}>${e.to}`}>
                <span>
                  <strong>{name(e.to)}</strong> needs <strong>{name(e.from)}</strong>
                </span>
                <button
                  type="button"
                  className="chip-x"
                  aria-label={`Remove ${name(e.from)} as a prerequisite of ${name(e.to)}`}
                  onClick={() => removeLink(programKey, e, false)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {changes.removed.length > 0 && (
        <>
          <h3>Removed from the curriculum</h3>
          <ul className="links">
            {changes.removed.map((e) => (
              <li key={`${e.from}>${e.to}`} className="removed">
                <span>
                  <strong>{name(e.to)}</strong> needs <strong>{name(e.from)}</strong>
                </span>
                <button
                  type="button"
                  aria-label={`Restore ${name(e.from)} as a prerequisite of ${name(e.to)}`}
                  onClick={() => addLink(programKey, e, true)}
                >
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="link-actions">
        <button type="button" onClick={download} disabled={total === 0}>
          Export file
        </button>
        <button type="button" onClick={copy} disabled={total === 0}>
          Copy
        </button>
        <button type="button" onClick={() => fileInput.current?.click()}>
          Import file…
        </button>
        <button type="button" aria-pressed={pasting} onClick={() => setPasting(!pasting)}>
          Paste…
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </div>

      {pasting && (
        <div className="paste">
          <textarea
            aria-label="Paste shared links"
            rows={5}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder="Paste the text someone shared with you"
          />
          <button type="button" disabled={!pasted.trim()} onClick={() => read(pasted)}>
            Read
          </button>
        </div>
      )}

      {pending && <ImportPreview a={a} file={pending} onApply={apply} onCancel={() => setPending(null)} />}

      {status && (
        <p className="good" role="status">
          {status}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function ImportPreview({
  a,
  file,
  onApply,
  onCancel,
}: {
  a: Analysis;
  file: ParsedLinks;
  onApply: (mode: 'merge' | 'replace') => void;
  onCancel: () => void;
}) {
  const merge = planImport(a.curriculum, a.changes, file, 'merge');
  const replace = planImport(a.curriculum, a.changes, file, 'replace');
  const describe = (e: { from: string; to: string }) => `${a.name(e.to)} needs ${a.name(e.from)}`;
  const newCount = merge.added.length + merge.removed.length;

  return (
    <div className="import-preview" role="dialog" aria-label="Import links">
      <p>
        The file has {plural(file.links.length, 'added link')}
        {file.removed.length > 0 && <> and {plural(file.removed.length, 'removed curriculum link')}</>}.{' '}
        {newCount === 0 ? 'Nothing new for you.' : <strong>{newCount} new for you:</strong>}
      </p>
      {newCount > 0 && (
        <ul className="small">
          {merge.added.map((e) => (
            <li key={`a${e.from}>${e.to}`}>add: {describe(e)}</li>
          ))}
          {merge.removed.map((e) => (
            <li key={`r${e.from}>${e.to}`}>remove: {describe(e)}</li>
          ))}
        </ul>
      )}
      {merge.otherProgram && (
        <p className="error">
          This file is for {file.programLabel}, not this curriculum. Only links between subjects that exist here will be
          used.
        </p>
      )}
      {merge.skipped.length > 0 && (
        <details>
          <summary>{merge.skipped.length} can't be used</summary>
          <ul className="small">
            {merge.skipped.map((s, i) => (
              <li key={i}>
                {s.kind} {s.to} needs {s.from}: {s.reason}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="link-actions">
        <button type="button" onClick={() => onApply('merge')} disabled={newCount === 0}>
          Merge (add {newCount})
        </button>
        <button type="button" onClick={() => onApply('replace')} title="Your changes become exactly the file's">
          Replace{replace.dropped > 0 ? ` (drops ${replace.dropped} of yours)` : ''}
        </button>
        <button type="button" className="link" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

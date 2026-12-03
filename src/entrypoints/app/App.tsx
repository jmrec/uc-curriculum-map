import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import type { CodeKey, ProgramKey } from '@/core/types';
import { checkNewEdge, isPortalEdge } from '@/core/graph';
import {
  addLink,
  clearOverrides,
  onStoreChanged,
  readStore,
  removeLink,
  setActiveProgram,
  setTheme,
  type StoreShape,
  type Theme,
} from '@/lib/storage';
import { CurriculumGraph } from './graph/CurriculumGraph';
import { Overview, ProgressBrief } from './Overview';
import { SubjectDetails } from './SubjectDetails';
import { NotYours, OrderToggle, PetitionToggle, programName } from './ui';
import { useAnalysis, type Analysis } from './useAnalysis';
import { applyTheme } from './theme';
import { CURRICULUM_SELECTION, PORTAL_HOME } from '@/lib/portal';
import { openCurriculumSelection } from '@/lib/openCurriculumSelection';

function onOpenCurriculumSelection(e: React.MouseEvent) {
  if (!('tabs' in browser) || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  void openCurriculumSelection();
}

export type View = 'graph' | 'overview';

export function App({ initialView = 'graph' }: { initialView?: View }) {
  const [store, setStore] = useState<StoreShape | null>(null);
  const [view, setView] = useState<View>(initialView);

  useEffect(() => {
    const load = () => readStore().then(setStore);
    load();
    return onStoreChanged(load);
  }, []);

  useEffect(() => {
    if (store) applyTheme(store.theme);
  }, [store?.theme]);

  if (!store) return null;

  const programs = Object.values(store.curricula);
  const active = store.activeProgram;
  const curriculum = active ? store.curricula[active] : undefined;

  return (
    <main>
      <header>
        <div className="titlebar">
          <h1>Curriculum Map</h1>
          {curriculum && (
            <nav className="tabs" aria-label="View">
              <button type="button" aria-pressed={view === 'graph'} onClick={() => setView('graph')}>
                Graph
              </button>
              <button type="button" aria-pressed={view === 'overview'} onClick={() => setView('overview')}>
                Overview
              </button>
            </nav>
          )}
          <ThemeSwitch theme={store.theme} />
        </div>
        <div className="program-bar">
          {programs.length > 0 && (
            <select
              aria-label="Program"
              value={active ?? ''}
              onChange={(e) => setActiveProgram(e.target.value as ProgramKey)}
            >
              {!curriculum && <option value={active ?? ''}>Choose a program…</option>}
              {programs.map((c) => (
                <option key={c.programKey} value={c.programKey}>
                  {programName(c.course, c.major)} ({c.yearFrom}–{c.yearTo})
                </option>
              ))}
            </select>
          )}
          {curriculum && (
            <a className="button-link secondary" href={CURRICULUM_SELECTION} target="_blank" rel="noreferrer" onClick={onOpenCurriculumSelection}>
              Open curriculum selection
            </a>
          )}
        </div>
      </header>

      {!curriculum ? (
        <Empty hasEvaluation={!!(active && store.evaluations[active])} />
      ) : (
        <Program key={curriculum.programKey} store={store} programKey={curriculum.programKey} view={view} />
      )}
    </main>
  );
}

function Program({ store, programKey, view }: { store: StoreShape; programKey: ProgramKey; view: View }) {
  const a = useAnalysis(store, programKey);
  const [selected, setSelected] = useState<CodeKey | null>(null);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<{ text: string; undo?: () => void } | null>(null);
  if (!a.ok) return <p className="error pad">{a.message}</p>;

  const onAddEdge = (from: CodeKey, to: CodeKey) => {
    const edge = { from, to };
    const portal = isPortalEdge(a.curriculum, from, to);
    const problem = portal ? null : checkNewEdge(a.g, from, to);
    if (problem) {
      setMessage({ text: problem });
      return;
    }
    addLink(a.programKey, edge, portal);
    setMessage({
      text: `${portal ? 'Restored' : 'Added'}: ${a.name(to)} requires ${a.name(from)}.`,
      undo: () => {
        removeLink(a.programKey, edge, portal);
        setMessage(null);
      },
    });
  };

  const onRemoveEdge = (from: CodeKey, to: CodeKey) => {
    const edge = { from, to };
    const portal = isPortalEdge(a.curriculum, from, to);
    removeLink(a.programKey, edge, portal);
    setMessage({
      text: `Removed: ${a.name(to)} no longer requires ${a.name(from)}${portal ? ' (overriding the curriculum)' : ''}.`,
      undo: () => {
        addLink(a.programKey, edge, portal);
        setMessage(null);
      },
    });
  };

  return (
    <>
      <div className="banners">
        {!a.mine && <NotYours evaluation={a.yours} />}
        {a.sc.isWhatIf && <WhatIfBanner a={a} />}
      </div>
      {view === 'graph' ? (
        <div className="graph-view">
          {a.mine && <ProgressBrief a={a} />}
          <div className="graph-tools">
            <button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)}>
              {editing ? 'Done' : 'Edit links'}
            </button>
            <PetitionToggle on={a.petitions} />
            <OrderToggle order={a.order} />
            {editing && !message && (
              <span className="muted">
                Drag from a prerequisite's right dot to the subject that needs it. Click a line to remove it.
              </span>
            )}
            {message && (
              <span className="tool-msg" role="status">
                {message.text}
                {message.undo && (
                  <button type="button" className="link" onClick={message.undo}>
                    Undo
                  </button>
                )}
                <button type="button" className="close" aria-label="Dismiss" onClick={() => setMessage(null)}>
                  ×
                </button>
              </span>
            )}
          </div>
          <CurriculumGraph
            a={a}
            selected={selected}
            onSelect={setSelected}
            editing={editing}
            onAddEdge={onAddEdge}
            onRemoveEdge={onRemoveEdge}
          />
          {selected && (
            <SubjectDetails
              a={a}
              k={selected}
              onSelect={setSelected}
              onAddEdge={onAddEdge}
              onRemoveEdge={onRemoveEdge}
            />
          )}
        </div>
      ) : (
        <div className="scroll">
          <Overview a={a} store={store} />
        </div>
      )}
    </>
  );
}

function WhatIfBanner({ a }: { a: Analysis }) {
  const { sc, programKey } = a;
  return (
    <div className="whatif" role="status">
      <span>
        <strong>What-if:</strong> {sc.changed.size} subject{sc.changed.size === 1 ? '' : 's'} changed
        {sc.blockedBy.size > 0 && <>, {sc.blockedBy.size} blocked</>}.
      </span>
      <button type="button" onClick={() => clearOverrides(programKey)}>
        Reset
      </button>
    </div>
  );
}

function Empty({ hasEvaluation }: { hasEvaluation: boolean }) {
  return (
    <section className="empty pad">
      {hasEvaluation ? (
        <p>Your progress is saved, but this program's curriculum isn't. Open your curriculum once and it will appear here.</p>
      ) : (
        <p>
          Open your curriculum on the student portal. It's saved automatically. Your progress is picked up when you
          log in to the{' '}
          <a href={PORTAL_HOME} target="_blank" rel="noreferrer">
            student portal
          </a>
          .
        </p>
      )}
      <a className="button-link" href={CURRICULUM_SELECTION} target="_blank" rel="noreferrer" onClick={onOpenCurriculumSelection}>
        Open curriculum selection
      </a>
    </section>
  );
}

const THEME_NAME: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' };
const NEXT_THEME: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };

const ICON_PROPS = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

const THEME_ICON: Record<Theme, React.ReactNode> = {
  system: (
    <svg {...ICON_PROPS}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  ),
  light: (
    <svg {...ICON_PROPS}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  ),
  dark: (
    <svg {...ICON_PROPS}>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  ),
};

function ThemeSwitch({ theme }: { theme: Theme }) {
  const next = NEXT_THEME[theme];
  const label = `Color scheme: ${THEME_NAME[theme]}. Switch to ${THEME_NAME[next]}.`;
  return (
    <button type="button" className="theme-switch" aria-label={label} title={label} onClick={() => setTheme(next)}>
      {THEME_ICON[theme]}
    </button>
  );
}

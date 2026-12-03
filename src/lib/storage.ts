import { browser } from 'wxt/browser';
import type { CurrentTerm } from '@/core/currentTerm';
import type { Edge } from '@/core/graph';
import type { LinkChanges } from '@/core/linksFile';
import type { Override, Overrides } from '@/core/scenario';
import type { CodeKey, Curriculum, Evaluation, ProgramKey } from '@/core/types';

/** Everything lives in chrome.storage.local and never leaves the browser. */
export interface StoreShape {
  curricula: Record<ProgramKey, Curriculum>;
  evaluations: Record<ProgramKey, Evaluation>;
  /** User-added prerequisites per program. */
  edges: Record<ProgramKey, Edge[]>;
  /** Portal prerequisites the user switched off, per program. */
  removedEdges: Record<ProgramKey, Edge[]>;
  /** What-if statuses set by the user, per program. */
  overrides: Record<ProgramKey, Overrides>;
  /** School's current term, from the portal menu. Not tied to a program. */
  currentTerm: CurrentTerm | null;
  activeProgram: ProgramKey | null;
  /** Whether plans may use petitions and cross-enrolling. */
  petitions: boolean;
  /** How subjects are ordered within a term: as the portal lists them, or most blocking first. */
  order: Order;
  theme: Theme;
}

export type Theme = 'system' | 'light' | 'dark';
export type Order = 'term' | 'blocking';

const DEFAULTS: StoreShape = {
  curricula: {},
  evaluations: {},
  edges: {},
  removedEdges: {},
  overrides: {},
  currentTerm: null,
  activeProgram: null,
  petitions: true,
  order: 'term',
  theme: 'system',
};

export async function readStore(): Promise<StoreShape> {
  const raw = (await browser.storage.local.get(null)) as Partial<StoreShape>;
  return { ...DEFAULTS, ...raw };
}

export async function saveCurriculum(c: Curriculum): Promise<void> {
  const { curricula, activeProgram } = await readStore();
  await browser.storage.local.set({
    curricula: { ...curricula, [c.programKey]: c },
    activeProgram: activeProgram ?? c.programKey,
  });
}

/** Evaluations can be saved without the student asking, so they never take over the program being viewed. */
export async function saveEvaluation(e: Evaluation): Promise<void> {
  const { evaluations, activeProgram } = await readStore();
  await browser.storage.local.set({
    evaluations: { ...evaluations, [e.programKey]: e },
    activeProgram: activeProgram ?? e.programKey,
  });
}

export async function saveCurrentTerm(term: CurrentTerm): Promise<void> {
  await browser.storage.local.set({ currentTerm: term });
}

export async function setActiveProgram(key: ProgramKey): Promise<void> {
  await browser.storage.local.set({ activeProgram: key });
}

export async function setPetitions(on: boolean): Promise<void> {
  await browser.storage.local.set({ petitions: on });
}

export async function setOrder(order: Order): Promise<void> {
  await browser.storage.local.set({ order });
}

export async function setTheme(theme: Theme): Promise<void> {
  await browser.storage.local.set({ theme });
}

const same = (a: Edge, b: Edge) => a.from === b.from && a.to === b.to;

/** Replace a program's prerequisite changes (used by import). */
export async function setLinkChanges(key: ProgramKey, changes: LinkChanges): Promise<void> {
  const { edges, removedEdges } = await readStore();
  await browser.storage.local.set({
    edges: { ...edges, [key]: changes.added },
    removedEdges: { ...removedEdges, [key]: changes.removed },
  });
}

export async function addLink(key: ProgramKey, edge: Edge, portal: boolean): Promise<void> {
  const { edges, removedEdges } = await readStore();
  if (portal) {
    const list = (removedEdges[key] ?? []).filter((e) => !same(e, edge));
    await browser.storage.local.set({ removedEdges: { ...removedEdges, [key]: list } });
    return;
  }
  const list = (edges[key] ?? []).filter((e) => !same(e, edge));
  await browser.storage.local.set({ edges: { ...edges, [key]: [...list, edge] } });
}

export async function removeLink(key: ProgramKey, edge: Edge, portal: boolean): Promise<void> {
  const { edges, removedEdges } = await readStore();
  if (portal) {
    const list = (removedEdges[key] ?? []).filter((e) => !same(e, edge));
    await browser.storage.local.set({ removedEdges: { ...removedEdges, [key]: [...list, edge] } });
    return;
  }
  const list = (edges[key] ?? []).filter((e) => !same(e, edge));
  await browser.storage.local.set({ edges: { ...edges, [key]: list } });
}

export async function setOverride(key: ProgramKey, code: CodeKey, value: Override | null): Promise<void> {
  const { overrides } = await readStore();
  const next: Overrides = { ...overrides[key] };
  if (value === null) delete next[code];
  else next[code] = value;
  await browser.storage.local.set({ overrides: { ...overrides, [key]: next } });
}

export async function clearOverrides(key: ProgramKey): Promise<void> {
  const { overrides } = await readStore();
  await browser.storage.local.set({ overrides: { ...overrides, [key]: {} } });
}

export async function forgetProgram(key: ProgramKey): Promise<void> {
  const { curricula, evaluations, edges, removedEdges, overrides, activeProgram } = await readStore();
  const drop = <T>(r: Record<ProgramKey, T>) => {
    const { [key]: _gone, ...rest } = r;
    return rest as Record<ProgramKey, T>;
  };
  await browser.storage.local.set({
    curricula: drop(curricula),
    evaluations: drop(evaluations),
    edges: drop(edges),
    removedEdges: drop(removedEdges),
    overrides: drop(overrides),
    activeProgram: activeProgram === key ? null : activeProgram,
  });
}

export function onStoreChanged(cb: () => void): () => void {
  const listener = (_changes: unknown, area: string) => {
    if (area === 'local') cb();
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}

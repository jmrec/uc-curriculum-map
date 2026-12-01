import { buildGraph, checkNewEdge, edgeId, isPortalEdge, type Edge } from './graph';
import { cleanText, codeKey, programKey } from './normalize';
import type { Curriculum, ProgramKey } from './types';

/** The user's changes to a curriculum's prerequisites. */
export interface LinkChanges {
  /** Prerequisites the portal leaves out. */
  added: Edge[];
  /** Portal prerequisites switched off. */
  removed: Edge[];
}

/**
 * Shareable file of prerequisite changes. Codes are written as printed ("CIT6") so it
 * stays readable and matches across spacing differences. v2 added `removed`.
 */
export const LINKS_FORMAT = 'uc-critical-path/links';
export const LINKS_VERSION = 2;

type Link = { from: string; to: string };

export interface LinksFile {
  format: typeof LINKS_FORMAT;
  version: number;
  program: { course: string; major: string; yearFrom: number; yearTo: number };
  links: Link[];
  removed: Link[];
  exportedAt: string;
}

export function exportLinks(c: Curriculum, changes: LinkChanges): string {
  const code = new Map(c.subjects.map((s) => [s.key, s.code]));
  const print = (e: Edge): Link => ({ from: code.get(e.from) ?? e.from, to: code.get(e.to) ?? e.to });
  const file: LinksFile = {
    format: LINKS_FORMAT,
    version: LINKS_VERSION,
    program: { course: c.course, major: c.major, yearFrom: c.yearFrom, yearTo: c.yearTo },
    links: changes.added.map(print),
    removed: changes.removed.map(print),
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(file, null, 2);
}

export class LinksFileError extends Error {}

export interface ParsedLinks {
  programKey: ProgramKey;
  programLabel: string;
  links: Link[];
  removed: Link[];
}

const asLinks = (v: unknown): Link[] =>
  Array.isArray(v)
    ? v
        .filter((l): l is Link => !!l && typeof l.from === 'string' && typeof l.to === 'string')
        .map((l) => ({ from: cleanText(l.from), to: cleanText(l.to) }))
    : [];

/** Parses and checks a links file; throws LinksFileError with a readable reason. */
export function parseLinksFile(text: string): ParsedLinks {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new LinksFileError("This isn't a links file (it isn't valid JSON).");
  }
  const f = data as Partial<LinksFile>;
  if (!f || typeof f !== 'object' || f.format !== LINKS_FORMAT) {
    throw new LinksFileError("This isn't a Curriculum Map links file.");
  }
  if (typeof f.version !== 'number' || f.version > LINKS_VERSION) {
    throw new LinksFileError('This file was made by a newer version of the extension. Update it and try again.');
  }
  const p = f.program;
  if (!p || typeof p.course !== 'string' || typeof p.yearFrom !== 'number') {
    throw new LinksFileError('The file is missing which curriculum it is for.');
  }
  if (!Array.isArray(f.links)) throw new LinksFileError('The file has no links.');
  const major = typeof p.major === 'string' ? p.major : '';
  return {
    programKey: programKey(p.course, major, p.yearFrom),
    programLabel: `${p.course}${major ? ` – ${major}` : ''} (${p.yearFrom}–${p.yearTo ?? p.yearFrom + 1})`,
    links: asLinks(f.links),
    removed: asLinks(f.removed),
  };
}

export interface ImportPlan {
  /** Resulting changes for the program. */
  result: LinkChanges;
  /** Links from the file newly added. */
  added: Edge[];
  /** Portal links from the file newly removed. */
  removed: Edge[];
  /** Your changes that a replace drops. */
  dropped: number;
  /** Entries from the file that can't be used, with the reason. */
  skipped: { from: string; to: string; kind: 'add' | 'remove'; reason: string }[];
  /** True when the file was made for a different curriculum. */
  otherProgram: boolean;
}

const same = (a: Edge, b: Edge) => a.from === b.from && a.to === b.to;

/** What importing does, without saving: `merge` adds the file's changes to yours, `replace` swaps yours for them. */
export function planImport(c: Curriculum, mine: LinkChanges, file: ParsedLinks, mode: 'merge' | 'replace'): ImportPlan {
  const subjects = new Set(c.subjects.map((s) => s.key));
  const result: LinkChanges =
    mode === 'merge' ? { added: [...mine.added], removed: [...mine.removed] } : { added: [], removed: [] };
  const added: Edge[] = [];
  const removed: Edge[] = [];
  const skipped: ImportPlan['skipped'] = [];
  const toEdge = (l: Link): Edge => ({ from: codeKey(l.from), to: codeKey(l.to) });
  const missing = (l: Link, e: Edge) => (!subjects.has(e.from) ? l.from : !subjects.has(e.to) ? l.to : null);

  for (const link of file.removed) {
    const e = toEdge(link);
    const gone = missing(link, e);
    if (gone) {
      skipped.push({ ...link, kind: 'remove', reason: `${gone} isn't in this curriculum` });
      continue;
    }
    if (!isPortalEdge(c, e.from, e.to)) {
      skipped.push({ ...link, kind: 'remove', reason: "the curriculum doesn't list it" });
      continue;
    }
    if (result.removed.some((x) => same(x, e))) continue;
    result.removed.push(e);
    if (!mine.removed.some((x) => same(x, e))) removed.push(e);
  }

  for (const link of file.links) {
    const e = toEdge(link);
    const gone = missing(link, e);
    if (gone) {
      skipped.push({ ...link, kind: 'add', reason: `${gone} isn't in this curriculum` });
      continue;
    }
    if (result.added.some((x) => same(x, e))) continue;
    if (isPortalEdge(c, e.from, e.to)) {
      result.removed = result.removed.filter((x) => !same(x, e));
      continue;
    }
    const problem = checkNewEdge(buildGraph(c, result.added, result.removed), e.from, e.to);
    if (problem) {
      skipped.push({ ...link, kind: 'add', reason: problem });
      continue;
    }
    result.added.push(e);
    if (!mine.added.some((x) => same(x, e))) added.push(e);
  }

  const kept = (list: Edge[], from: Edge[]) => list.filter((e) => from.some((x) => same(x, e))).length;
  const dropped =
    mode === 'replace'
      ? mine.added.length - kept(mine.added, result.added) + mine.removed.length - kept(mine.removed, result.removed)
      : 0;

  return { result, added, removed, dropped, skipped, otherProgram: file.programKey !== c.programKey };
}

/** Distinct ids of all changes, for quick lookups in the UI. */
export function changeIds(changes: LinkChanges) {
  return {
    added: new Set(changes.added.map((e) => edgeId(e.from, e.to))),
    removed: new Set(changes.removed.map((e) => edgeId(e.from, e.to))),
  };
}

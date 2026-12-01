import type { CodeKey, ProgramKey } from './types';

export function cleanText(s: string | null | undefined): string {
  return (s ?? '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
}

export function codeKey(code: string): CodeKey {
  return cleanText(code).replace(/\s+/g, '').toUpperCase() as CodeKey;
}

export function programKey(course: string, major: string, yearFrom: number): ProgramKey {
  const norm = (s: string) => cleanText(s).toUpperCase();
  return `${norm(course)}|${norm(major)}|${yearFrom}` as ProgramKey;
}

/** Splits a prerequisite cell into codes. Sampled curricula list one, but others may use separators. */
export function splitPrereqs(text: string): CodeKey[] {
  const t = cleanText(text);
  if (!t) return [];
  return t
    .split(/\s*(?:,|;|\/|&|\bAND\b|\bOR\b)\s*/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .map(codeKey);
}

export function toNumber(s: string): number {
  const n = parseFloat(cleanText(s));
  return Number.isFinite(n) ? n : 0;
}

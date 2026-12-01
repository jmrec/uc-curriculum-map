import type { Curriculum } from './types';

const ORDINAL = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];

/** Label for a term index, even past the curriculum's end. Says "Term" where the page says "Semester". */
export function termLabel(c: Curriculum, term: number): string {
  return rawTermLabel(c, term).replace(/\bSemester\b/gi, 'Term');
}

function rawTermLabel(c: Curriculum, term: number): string {
  const known = c.terms[term];
  if (known) return known.label;
  const year = Math.floor(term / c.termsPerYear);
  const pos = term % c.termsPerYear;
  const sameSlot = c.terms.find((t) => t && t.pos === pos);
  const termName = sameSlot ? sameSlot.label.split(' · ')[1] : `Term ${pos + 1}`;
  return `${ORDINAL[year] ?? `Year ${year + 1}`} Year · ${termName}`;
}

/** Compact label for tight spaces, e.g. "Y4 T2". */
export function termShort(c: Curriculum, term: number): string {
  return `Y${Math.floor(term / c.termsPerYear) + 1} T${(term % c.termsPerYear) + 1}`;
}

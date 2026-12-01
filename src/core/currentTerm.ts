import { cleanText } from './normalize';
import type { Curriculum } from './types';

/** The school's current term, read from the portal menu. */
export interface CurrentTerm {
  /** e.g. 2026 for "26-27". */
  schoolYearFrom: number;
  /** 0-based term within the school year ("1st Term" = 0). */
  pos: number;
  /** As printed, e.g. "26-27 - 1st Term". */
  label: string;
  seenAt: number;
}

const ORDINALS: Record<string, number> = { '1st': 0, '2nd': 1, '3rd': 2, '4th': 3 };

/** Finds "(26-27 - 1st Term)" in the portal menu. Summer terms aren't mapped yet. */
export function parseCurrentTerm(doc: Document): CurrentTerm | null {
  const text = cleanText(doc.body?.textContent);
  const m = text.match(/\(\s*(\d{2})\s*-\s*(\d{2})\s*-\s*(1st|2nd|3rd|4th)\s+(?:term|sem(?:ester)?|trimester)\s*\)/i);
  if (!m) return null;
  return {
    schoolYearFrom: 2000 + Number(m[1]),
    pos: ORDINALS[m[3]!.toLowerCase()]!,
    label: `${m[1]}-${m[2]} - ${m[3]} Term`,
    seenAt: Date.now(),
  };
}

/** The current term as a term index in this curriculum. */
export function currentTermIndex(c: Curriculum, now: CurrentTerm | null | undefined): number | null {
  if (!now || now.pos >= c.termsPerYear) return null;
  const index = (now.schoolYearFrom - c.yearFrom) * c.termsPerYear + now.pos;
  return index >= 0 ? index : null;
}

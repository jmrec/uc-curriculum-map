import { cleanText, codeKey, programKey } from './normalize';
import { ParseError, rowCells, type ParseResult } from './parseCurriculum';
import type { CodeKey, Evaluation, SubjectProgress, SubjectStatus } from './types';

const UNIT_RE = /^\d+(?:\.\d+)?\s*\(\s*units?\s*\)$/i;

/**
 * Status from the remark and row color. Legend: blue = passed, gray = fewer units
 * credited than required; red = failed (per students). Only "Passed" + blue is confirmed.
 */
export function classify(remark: string, color: string | null): SubjectStatus {
  const r = remark.toLowerCase();
  const hue = colorFamily(color);
  if (hue === 'gray') return 'deficient';
  if (/\bfail(ed)?\b|\binc\b|incomplete|\bdrop(ped)?\b|\bdrp\b|withdr/.test(r) || hue === 'red') return 'failed';
  if (/\bpass(ed)?\b|\bcredited\b/.test(r) || hue === 'blue') return 'passed';
  if (!r && hue === 'none') return 'not-taken';
  return 'unknown';
}

type ColorFamily = 'none' | 'blue' | 'gray' | 'red' | 'other';

export function colorFamily(color: string | null): ColorFamily {
  const m = color?.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/);
  if (!m) return 'none';
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => parseInt(h!, 16)) as [number, number, number];
  if (r > 245 && g > 245 && b > 245) return 'none';
  const spread = Math.max(r, g, b) - Math.min(r, g, b);
  if (spread < 24) return 'gray';
  if (b > r + 20 && b >= g) return 'blue';
  if (r > g + 40 && r > b + 40) return 'red';
  return 'other';
}

function rowColor(tr: Element): string | null {
  const attr = tr.getAttribute('bgcolor') ?? (tr as HTMLElement).style?.backgroundColor ?? '';
  const c = attr.trim().toLowerCase();
  return c.startsWith('#') ? c : null;
}

/** "COURSE/MAJOR (2023-2024)" or "COURSE (2025-2026)". */
export function parseCourseMajor(text: string) {
  const m = cleanText(text).match(/^(.*?)(?:\/(.*?))?\s*\(\s*(\d{4})\s*-\s*(\d{4})\s*\)\s*$/);
  if (!m) return null;
  return {
    course: cleanText(m[1]),
    major: cleanText(m[2]),
    yearFrom: Number(m[3]),
    yearTo: Number(m[4]),
  };
}

export function parseEvaluation(doc: Document): ParseResult<Evaluation> {
  const warnings: string[] = [];
  let header: ReturnType<typeof parseCourseMajor> = null;

  const progress: Record<CodeKey, SubjectProgress> = {};
  for (const tr of Array.from(doc.querySelectorAll('tr'))) {
    const cells = rowCells(tr);

    const cmIdx = cells.findIndex((c) => /^course\s*\/\s*major$/i.test(c));
    if (cmIdx >= 0 && cells[cmIdx + 1]) {
      header = parseCourseMajor(cells[cmIdx + 1]!);
      continue;
    }

    // Subject rows: code, description, "3.0(Unit)", credit earned, remark.
    const unitIdx = cells.findIndex((c) => UNIT_RE.test(c));
    if (unitIdx < 2) continue;
    const code = cells[unitIdx - 2]!;
    if (!code) continue;
    const creditText = cells[unitIdx + 1] ?? '';
    const credit = parseFloat(creditText);
    const remark = cells[unitIdx + 2] ?? '';
    const color = rowColor(tr);
    const required = parseFloat(cells[unitIdx]!);
    let status = classify(remark, color);
    if (status === 'passed' && Number.isFinite(credit) && Number.isFinite(required) && credit < required) {
      status = 'deficient';
    }
    if (status === 'unknown') {
      warnings.push(`Unrecognized status for ${code}: remark "${remark}", color ${color ?? 'none'}.`);
    }
    progress[codeKey(code)] = {
      status,
      remark,
      creditEarned: Number.isFinite(credit) ? credit : null,
      color,
    };
  }

  if (!header) throw new ParseError('Not an evaluation page: no "Course/Major" row found.');
  if (Object.keys(progress).length === 0) throw new ParseError('No subjects found on the evaluation page.');

  return {
    value: {
      programKey: programKey(header.course, header.major, header.yearFrom),
      ...header,
      progress,
      parsedAt: Date.now(),
    },
    warnings,
  };
}

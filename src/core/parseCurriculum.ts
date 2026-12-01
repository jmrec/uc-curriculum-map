import { cleanText, codeKey, programKey, splitPrereqs, toNumber } from './normalize';
import type { CodeKey, Curriculum, Subject, TermSlot } from './types';

const YEAR_RE = /^(first|second|third|fourth|fifth|sixth|\d+(?:st|nd|rd|th))\s+year$/i;
const TERM_RE = /\b(semester|sem|summer|trimester|term|mid-?year)\b/i;
const NUMERIC_RE = /^-?\d+(?:\.\d+)?$/;

export class ParseError extends Error {}

export interface ParseResult<T> {
  value: T;
  warnings: string[];
}

/** Text of a row's direct cells (ignores nested tables). */
export function rowCells(tr: Element): string[] {
  return Array.from(tr.children)
    .filter((c) => c.tagName === 'TD' || c.tagName === 'TH')
    .map((c) => cleanText(c.textContent));
}

function findLabelledStrong(doc: Document, label: RegExp): string | null {
  for (const td of Array.from(doc.querySelectorAll('td'))) {
    const text = cleanText(td.textContent);
    if (label.test(text)) {
      const strong = td.querySelector('strong, b');
      return strong ? cleanText(strong.textContent) : text.replace(label, '').trim();
    }
  }
  return null;
}

interface RawSubject {
  code: string;
  name: string;
  lecUnits: number;
  labUnits: number;
  year: number;
  pos: number;
  prereqText: string;
}

export function parseCurriculum(doc: Document, sourceUrl?: string): ParseResult<Curriculum> {
  const warnings: string[] = [];

  const course = findLabelledStrong(doc, /^Course\s*:/i);
  if (!course) throw new ParseError('Not a curriculum page: no "Course:" header found.');
  const major = findLabelledStrong(doc, /^Major\s*:/i) ?? '';
  const yearText = findLabelledStrong(doc, /^Curriculum Year\s*:/i) ?? '';
  const ym = yearText.match(/(\d{4})\s*-\s*(\d{4})/);
  if (!ym) throw new ParseError(`Could not read the curriculum year from "${yearText}".`);
  const yearFrom = Number(ym[1]);
  const yearTo = Number(ym[2]);

  const raws: RawSubject[] = [];
  const termLabels = new Map<string, string>(); // "year:pos" -> label
  const yearLabels: string[] = [];
  let year = -1;
  let pos = -1;

  for (const tr of Array.from(doc.querySelectorAll('tr'))) {
    const cells = rowCells(tr);
    const nonEmpty = cells.filter((c) => c.length > 0);
    if (nonEmpty.length === 0) continue;

    if (nonEmpty.length === 1) {
      const only = nonEmpty[0]!;
      if (YEAR_RE.test(only)) {
        year += 1;
        pos = -1;
        yearLabels[year] = only;
        continue;
      }
      if (TERM_RE.test(only) && year >= 0 && only.length < 40) {
        pos += 1;
        termLabels.set(`${year}:${pos}`, `${yearLabels[year]} · ${only}`);
        continue;
      }
    }

    // Subject rows: code, name, then 4 numeric cells (lec hrs, lab hrs, lec units, lab units), then prereq.
    const firstNum = cells.findIndex((c) => NUMERIC_RE.test(c));
    if (firstNum < 2 || firstNum + 3 >= cells.length) continue;
    const nums = cells.slice(firstNum, firstNum + 4);
    if (!nums.every((c) => NUMERIC_RE.test(c))) continue;
    const code = cells[firstNum - 2]!;
    const name = cells[firstNum - 1]!;
    if (!code || /^total$/i.test(name)) continue;
    if (year < 0 || pos < 0) {
      warnings.push(`Subject ${code} appears before any year/term header; skipped.`);
      continue;
    }
    raws.push({
      code,
      name,
      lecUnits: toNumber(nums[2]!),
      labUnits: toNumber(nums[3]!),
      year,
      pos,
      prereqText: cells[firstNum + 4] ?? '',
    });
  }

  if (raws.length === 0) throw new ParseError('No subjects found on the curriculum page.');

  const termsPerYear = Math.max(...raws.map((r) => r.pos)) + 1;
  const yearCount = year + 1;
  const terms: (TermSlot | null)[] = [];
  for (let y = 0; y < yearCount; y++) {
    for (let p = 0; p < termsPerYear; p++) {
      const label = termLabels.get(`${y}:${p}`);
      terms.push(label ? { year: y, pos: p, label } : null);
    }
  }

  const subjects: Subject[] = [];
  const seen = new Set<CodeKey>();
  for (const r of raws) {
    const key = codeKey(r.code);
    if (seen.has(key)) {
      warnings.push(`Subject ${r.code} is listed more than once; keeping the first.`);
      continue;
    }
    seen.add(key);
    subjects.push({
      key,
      code: r.code,
      name: r.name,
      lecUnits: r.lecUnits,
      labUnits: r.labUnits,
      term: r.year * termsPerYear + r.pos,
      prereqs: splitPrereqs(r.prereqText),
      prereqText: r.prereqText,
    });
  }

  for (const s of subjects) {
    for (const p of s.prereqs) {
      if (!seen.has(p)) warnings.push(`${s.code} requires ${p}, which is not in this curriculum.`);
    }
  }

  return {
    value: {
      programKey: programKey(course, major, yearFrom),
      course,
      major,
      yearFrom,
      yearTo,
      termsPerYear,
      terms,
      subjects,
      sourceUrl,
      parsedAt: Date.now(),
    },
    warnings,
  };
}

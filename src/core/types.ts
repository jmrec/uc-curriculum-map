/** Uppercased code without spaces ("SOC SCI 100" → "SOCSCI100"). */
export type CodeKey = string & { readonly __brand: 'CodeKey' };

/** Identifies a curriculum: course + major + first curriculum year. */
export type ProgramKey = string & { readonly __brand: 'ProgramKey' };

export interface TermSlot {
  /** 0-based year of study ("First Year" = 0). */
  year: number;
  /** 0-based position within the year ("First Semester" = 0). */
  pos: number;
  /** Original label, e.g. "Second Year · Third Semester". */
  label: string;
}

export interface Subject {
  key: CodeKey;
  /** Code as printed on the curriculum page. */
  code: string;
  name: string;
  lecUnits: number;
  labUnits: number;
  /** Absolute term index: year * termsPerYear + pos. */
  term: number;
  /** Prerequisites as listed by the portal. */
  prereqs: CodeKey[];
  /** Prerequisite text as printed. */
  prereqText: string;
}

export interface Curriculum {
  programKey: ProgramKey;
  course: string;
  major: string;
  /** e.g. 2023 for "2023 - 2024". */
  yearFrom: number;
  yearTo: number;
  termsPerYear: number;
  /** Indexed by absolute term number; empty slots are possible. */
  terms: (TermSlot | null)[];
  subjects: Subject[];
  /** URL the curriculum was read from. */
  sourceUrl?: string;
  parsedAt: number;
}

export type SubjectStatus = 'passed' | 'failed' | 'deficient' | 'not-taken' | 'unknown';

export interface SubjectProgress {
  status: SubjectStatus;
  /** Remark text as printed, e.g. "Passed". */
  remark: string;
  creditEarned: number | null;
  /** Row background color, lowercase hex, if any. */
  color: string | null;
}

export interface Evaluation {
  programKey: ProgramKey;
  course: string;
  major: string;
  yearFrom: number;
  yearTo: number;
  progress: Record<CodeKey, SubjectProgress>;
  parsedAt: number;
}

import { describe, expect, it } from 'vitest';
import { codeKey, splitPrereqs } from '../src/core/normalize';
import { ParseError, parseCurriculum } from '../src/core/parseCurriculum';
import { classify, parseCourseMajor, parseEvaluation } from '../src/core/parseEvaluation';
import { loadFixture } from './helpers';

describe('normalize', () => {
  it('treats spacing variants of a code as the same subject', () => {
    expect(codeKey('SOC SCI 100')).toBe(codeKey('SOCSCI 100'));
    expect(codeKey(' PATHFit 1 ')).toBe('PATHFIT1');
  });

  it('splits multi-code prerequisite cells', () => {
    expect(splitPrereqs('CC1, CC2')).toEqual(['CC1', 'CC2']);
    expect(splitPrereqs('PROF ED 101 / PROF ED 102')).toEqual(['PROFED101', 'PROFED102']);
    expect(splitPrereqs('')).toEqual([]);
  });
});

describe('parseCurriculum', () => {
  it('parses BPE: header, terms and subjects', () => {
    const { value: c, warnings } = parseCurriculum(loadFixture('curriculum_bpe.html'));
    expect(c.course).toBe('BACHELOR OF PHYSICAL EDUCATION');
    expect(c.major).toBe('');
    expect([c.yearFrom, c.yearTo]).toEqual([2025, 2026]);
    expect(c.termsPerYear).toBe(3);
    expect(c.terms).toHaveLength(9);
    expect(c.terms[4]?.label).toBe('Second Year · Second Semester');
    expect(c.subjects).toHaveLength(59);
    expect(warnings).toEqual([]);

    const pf2 = c.subjects.find((s) => s.code === 'PATHFit 2')!;
    expect(pf2.term).toBe(1);
    expect(pf2.prereqs).toEqual(['PATHFIT1']);

    const fs101 = c.subjects.find((s) => s.code === 'FS 101')!;
    expect(fs101).toMatchObject({ term: 7, lecUnits: 0, labUnits: 6 });
  });

  it('total units match the page footer for every sample', () => {
    const expected: Record<string, number> = {
      'curriculum_bpe.html': 179,
      'curriculum_bscs.html': 160,
      'curriculum_bsbio.html': 174,
      'curriculum_bshm_culinary.html': 185,
      'curriculum_ba_behavioral.html': 149,
    };
    for (const [file, units] of Object.entries(expected)) {
      const { value: c } = parseCurriculum(loadFixture(file));
      const total = c.subjects.reduce((n, s) => n + s.lecUnits + s.labUnits, 0);
      expect(total, file).toBe(units);
    }
  });

  it('parses the BSIT major', () => {
    const { value: c } = parseCurriculum(loadFixture('curriculum_bsit_netsec.html'));
    expect(c.major).toBe('Network and Security Track');
    expect(c.programKey).toBe(
      'BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY|NETWORK AND SECURITY TRACK|2023',
    );
  });

  it('parses every sample without throwing', () => {
    for (const f of [
      'curriculum_bscs.html',
      'curriculum_bsda.html',
      'curriculum_bsbio.html',
      'curriculum_bshm_culinary.html',
      'curriculum_ba_behavioral.html',
    ]) {
      expect(parseCurriculum(loadFixture(f)).value.subjects.length).toBeGreaterThan(30);
    }
  });

  it('rejects non-curriculum pages', () => {
    expect(() => parseCurriculum(loadFixture('eval_anon.html'))).toThrow(ParseError);
    expect(() => parseCurriculum(loadFixture('curriculum_menu.html'))).toThrow(ParseError);
  });
});

describe('parseEvaluation', () => {
  it('parses program and statuses, without personal data', () => {
    const { value: e, warnings } = parseEvaluation(loadFixture('eval_anon.html'));
    expect(e.programKey).toBe(
      'BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY|NETWORK AND SECURITY TRACK|2023',
    );
    expect(Object.keys(e.progress)).toHaveLength(52);
    expect(e.progress[codeKey('CC1')]).toMatchObject({ status: 'passed', remark: 'Passed', creditEarned: 3 });
    expect(warnings).toEqual([]);
    const json = JSON.stringify(e);
    expect(json).not.toContain('JUAN');
    expect(json).not.toContain('00-0000-000');
  });

  it('matches its curriculum subject for subject', () => {
    const { value: c } = parseCurriculum(loadFixture('curriculum_bsit_netsec.html'));
    const { value: e } = parseEvaluation(loadFixture('eval_anon.html'));
    expect(e.programKey).toBe(c.programKey);
    expect(new Set(Object.keys(e.progress))).toEqual(new Set(c.subjects.map((s) => s.key)));
  });

  it('parses course/major headers with and without a major', () => {
    expect(parseCourseMajor('BACHELOR OF PHYSICAL EDUCATION (2025-2026)')).toEqual({
      course: 'BACHELOR OF PHYSICAL EDUCATION',
      major: '',
      yearFrom: 2025,
      yearTo: 2026,
    });
  });

  it('classifies statuses by remark and color', () => {
    expect(classify('Passed', '#ccecff')).toBe('passed');
    expect(classify('Passed', '#cccccc')).toBe('deficient');
    expect(classify('Failed', '#ff9999')).toBe('failed');
    expect(classify('', '#ff6666')).toBe('failed');
    expect(classify('INC', null)).toBe('failed');
    expect(classify('', null)).toBe('not-taken');
    expect(classify('', '#ffffff')).toBe('not-taken');
    expect(classify('Something new', null)).toBe('unknown');
  });
});

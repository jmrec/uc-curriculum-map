import { describe, expect, it } from 'vitest';
import { exportLinks, LinksFileError, parseLinksFile, planImport } from '../src/core/linksFile';
import { codeKey as k } from '../src/core/normalize';
import { parseCurriculum } from '../src/core/parseCurriculum';
import { loadFixture } from './helpers';

const bsit = () => parseCurriculum(loadFixture('curriculum_bsit_netsec.html')).value;
const bscs = () => parseCurriculum(loadFixture('curriculum_bscs.html')).value;
const capstone = { from: k('CIT6'), to: k('CIT7') };
const portal = { from: k('CC13'), to: k('CC5') };
const none = { added: [], removed: [] };

const fileWith = (links: object[], removed: object[] = [], version = 2) => {
  const c = bsit();
  return JSON.stringify({
    format: 'uc-critical-path/links',
    version,
    program: { course: c.course, major: c.major, yearFrom: c.yearFrom, yearTo: c.yearTo },
    links,
    removed,
    exportedAt: '',
  });
};

describe('links file', () => {
  it('round-trips additions and removals with printed subject codes', () => {
    const c = bsit();
    const text = exportLinks(c, { added: [capstone, { from: k('SOCSCI100'), to: k('CIT8') }], removed: [portal] });
    expect(text).toContain('"from": "CIT6"');
    expect(text).toContain('"from": "SOCSCI 100"');
    const parsed = parseLinksFile(text);
    expect(parsed.programKey).toBe(c.programKey);
    expect(parsed.links).toEqual([
      { from: 'CIT6', to: 'CIT7' },
      { from: 'SOCSCI 100', to: 'CIT8' },
    ]);
    expect(parsed.removed).toEqual([{ from: 'CC13', to: 'CC5' }]);
  });

  it('still reads version 1 files (additions only)', () => {
    const parsed = parseLinksFile(fileWith([{ from: 'CIT6', to: 'CIT7' }], undefined, 1));
    expect(parsed.removed).toEqual([]);
  });

  it('rejects files that are not links files', () => {
    expect(() => parseLinksFile('not json')).toThrow(LinksFileError);
    expect(() => parseLinksFile('{"hello": 1}')).toThrow(/isn't a Curriculum Map/);
    expect(() =>
      parseLinksFile(JSON.stringify({ format: 'uc-critical-path/links', version: 99, program: {}, links: [] })),
    ).toThrow(/newer version/);
  });

  it('merge adds new changes and keeps yours', () => {
    const c = bsit();
    const mine = { added: [{ from: k('CC7'), to: k('CIT8') }], removed: [] };
    const plan = planImport(c, mine, parseLinksFile(exportLinks(c, { added: [capstone], removed: [portal] })), 'merge');
    expect(plan.result).toEqual({ added: [...mine.added, capstone], removed: [portal] });
    expect(plan.added).toEqual([capstone]);
    expect(plan.removed).toEqual([portal]);
    expect(plan.skipped).toEqual([]);
    expect(plan.otherProgram).toBe(false);
  });

  it('replace makes your changes match the file', () => {
    const c = bsit();
    const mine = { added: [{ from: k('CC7'), to: k('CIT8') }, capstone], removed: [portal] };
    const plan = planImport(c, mine, parseLinksFile(exportLinks(c, { added: [capstone], removed: [] })), 'replace');
    expect(plan.result).toEqual({ added: [capstone], removed: [] });
    expect(plan.added).toEqual([]);
    expect(plan.dropped).toBe(2);
  });

  it('skips entries that cannot apply, with reasons', () => {
    const c = bsit();
    const text = fileWith(
      [
        { from: 'CIT6', to: 'CIT7' },
        { from: 'CCS9', to: 'CCS10' },
        { from: 'CIT7', to: 'CIT6' },
      ],
      [
        { from: 'CIT6', to: 'CIT7' },
      ],
    );
    const plan = planImport(c, none, parseLinksFile(text), 'merge');
    expect(plan.result.added).toEqual([capstone]);
    expect(plan.skipped.map((s) => `${s.kind}: ${s.reason}`)).toEqual([
      "remove: the curriculum doesn't list it",
      "add: CCS9 isn't in this curriculum",
      'add: CIT6 already leads to CIT7; this would make a loop.',
    ]);
  });

  it('adding a portal link in a file restores it if you removed it', () => {
    const c = bsit();
    const plan = planImport(
      c,
      { added: [], removed: [portal] },
      parseLinksFile(fileWith([{ from: 'CC13', to: 'CC5' }])),
      'merge',
    );
    expect(plan.result).toEqual({ added: [], removed: [] });
  });

  it('flags files from another program but still applies matching subjects', () => {
    const file = parseLinksFile(exportLinks(bsit(), { added: [{ from: k('CC1'), to: k('CC17') }], removed: [] }));
    const plan = planImport(bscs(), none, file, 'merge');
    expect(plan.otherProgram).toBe(true);
    expect(plan.added).toEqual([{ from: k('CC1'), to: k('CC17') }]);
  });
});

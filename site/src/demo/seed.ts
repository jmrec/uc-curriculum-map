import { currentTermIndex, parseCurrentTerm } from '@/core/currentTerm';
import { parseCurriculum } from '@/core/parseCurriculum';
import { parseEvaluation } from '@/core/parseEvaluation';
import type { CodeKey, Curriculum, Evaluation } from '@/core/types';
import type { StoreShape } from '@/lib/storage';
import ba from '../../../tests/fixtures/curriculum_ba_behavioral.html?raw';
import bpe from '../../../tests/fixtures/curriculum_bpe.html?raw';
import bsbio from '../../../tests/fixtures/curriculum_bsbio.html?raw';
import bscs from '../../../tests/fixtures/curriculum_bscs.html?raw';
import bshm from '../../../tests/fixtures/curriculum_bshm_culinary.html?raw';
import bsit from '../../../tests/fixtures/curriculum_bsit_netsec.html?raw';
import evaluation from '../../../tests/fixtures/eval_anon.html?raw';
import sideBar from '../../../tests/fixtures/side_bar.html?raw';

const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');

const DEMO_TERM = '(24-25 - 3rd Term)';
const DEMO_FAILED = ['CC14'];

function midProgram(c: Curriculum, ev: Evaluation, nowIndex: number): Evaluation {
  const termOf = new Map(c.subjects.map((s) => [s.key, s.term]));
  const progress = { ...ev.progress };
  for (const key of Object.keys(progress) as CodeKey[]) {
    const term = termOf.get(key);
    if (term === undefined) continue;
    if (DEMO_FAILED.includes(key)) {
      progress[key] = { ...progress[key]!, status: 'failed', remark: 'Failed', creditEarned: 0, color: null };
    } else if (term >= nowIndex) {
      progress[key] = { ...progress[key]!, status: 'not-taken', remark: '', creditEarned: null, color: null };
    }
  }
  return { ...ev, progress };
}

export function buildSeed(): StoreShape {
  const curricula = [bsit, bscs, bsbio, bshm, ba, bpe].map((html) => parseCurriculum(doc(html)).value);
  const parsed = parseEvaluation(doc(evaluation)).value;
  const currentTerm = parseCurrentTerm(doc(sideBar.replace(/\(\s*\d{2}-\d{2} - \w+ Term\s*\)/, DEMO_TERM)));
  const own = curricula.find((c) => c.programKey === parsed.programKey)!;
  const nowIndex = currentTermIndex(own, currentTerm) ?? 0;
  const ev = midProgram(own, parsed, nowIndex);

  return {
    curricula: Object.fromEntries(curricula.map((c) => [c.programKey, c])),
    evaluations: { [ev.programKey]: ev },
    edges: {},
    removedEdges: {},
    overrides: {},
    currentTerm,
    activeProgram: ev.programKey,
    petitions: true,
    order: 'term',
    theme: 'system',
  };
}

import { parseCurrentTerm } from '@/core/currentTerm';
import { ParseError } from '@/core/parseCurriculum';
import { fetchEvaluation } from '@/lib/fetchEvaluation';
import { openMap } from '@/lib/messages';
import { MATCHES } from '@/lib/portal';
import { readStore, saveCurrentTerm, saveEvaluation } from '@/lib/storage';
import { showToast } from '@/lib/toast';

export default defineContentScript({
  matches: MATCHES.menu,
  allFrames: true,
  runAt: 'document_idle',
  async main() {
    await Promise.all([saveTerm(), refreshEvaluation()]);
  },
});

async function saveTerm(): Promise<void> {
  const term = parseCurrentTerm(document);
  if (!term) return;
  const { currentTerm } = await readStore();
  if (currentTerm?.label === term.label) return;
  await saveCurrentTerm(term);
}

async function refreshEvaluation(): Promise<void> {
  try {
    const evaluation = await fetchEvaluation(document);
    if (!evaluation) return console.info('[Curriculum Map] No evaluation link on this page.');
    const saved = (await readStore()).evaluations[evaluation.programKey];
    if (saved && JSON.stringify(saved.progress) === JSON.stringify(evaluation.progress)) return;
    await saveEvaluation(evaluation);
    showToast(`Curriculum Map: ${saved ? 'updated' : 'saved'} your progress.`, 'ok', {
      label: 'View map',
      onClick: () => void openMap(evaluation.programKey),
    });
  } catch (err) {
    if (err instanceof ParseError) console.info('[Curriculum Map]', err.message);
    else console.error('[Curriculum Map]', err);
  }
}

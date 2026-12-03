import { parseCurrentTerm } from '@/core/currentTerm';
import { MATCHES } from '@/lib/portal';
import { readStore, saveCurrentTerm } from '@/lib/storage';

export default defineContentScript({
  matches: MATCHES.menu,
  allFrames: true,
  runAt: 'document_idle',
  async main() {
    const term = parseCurrentTerm(document);
    if (!term) return;
    const { currentTerm } = await readStore();
    if (currentTerm?.label === term.label) return;
    await saveCurrentTerm(term);
  },
});

import { parseCurrentTerm } from '@/core/currentTerm';
import { readStore, saveCurrentTerm } from '@/lib/storage';

export default defineContentScript({
  matches: ['https://mystudentportal.uc-bcf.edu.ph/*parents_students_main_links.jsp*'],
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

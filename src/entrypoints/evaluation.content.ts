import { ParseError } from '@/core/parseCurriculum';
import { parseEvaluation } from '@/core/parseEvaluation';
import { saveEvaluation } from '@/lib/storage';
import { showToast } from '@/lib/toast';

export default defineContentScript({
  matches: ['https://mystudentportal.uc-bcf.edu.ph/*stud_cur_residency_eval.jsp*'],
  allFrames: true,
  runAt: 'document_idle',
  async main() {
    try {
      const { value, warnings } = parseEvaluation(document);
      if (warnings.length) console.warn('[Curriculum Map]', warnings);
      await saveEvaluation(value);
      showToast('Curriculum Map: saved your progress. Click the extension icon to view.');
    } catch (err) {
      if (err instanceof ParseError) console.info('[Curriculum Map]', err.message);
      else {
        console.error('[Curriculum Map]', err);
        showToast('Curriculum Map could not read this evaluation page.', 'error');
      }
    }
  },
});

import { ParseError, parseCurriculum } from '@/core/parseCurriculum';
import { answerWhichProgram, openMap } from '@/lib/messages';
import { MATCHES } from '@/lib/portal';
import { saveCurriculum } from '@/lib/storage';
import { showToast } from '@/lib/toast';

export default defineContentScript({
  matches: MATCHES.curriculum,
  allFrames: true,
  runAt: 'document_idle',
  async main() {
    try {
      const { value, warnings } = parseCurriculum(document, location.pathname);
      if (warnings.length) console.warn('[Curriculum Map]', warnings);
      await saveCurriculum(value);
      answerWhichProgram(value.programKey);
      const name = value.major ? `${value.course} – ${value.major}` : value.course;
      showToast(`Curriculum Map: saved ${name} (${value.yearFrom}–${value.yearTo}).`, 'ok', {
        label: 'View map',
        onClick: () => void openMap(value.programKey),
      });
    } catch (err) {
      if (err instanceof ParseError) console.info('[Curriculum Map]', err.message);
      else {
        console.error('[Curriculum Map]', err);
        showToast('Curriculum Map could not read this curriculum page.', 'error');
      }
    }
  },
});

import { browser } from 'wxt/browser';
import { CURRICULUM_SELECTION } from './portal';

export async function openCurriculumSelection(): Promise<void> {
  const [tab] = await browser.tabs.query({ url: `${CURRICULUM_SELECTION}*` });
  if (tab?.id === undefined) {
    await browser.tabs.create({ url: CURRICULUM_SELECTION });
    return;
  }
  await browser.tabs.update(tab.id, { active: true });
  await browser.windows.update(tab.windowId, { focused: true });
}

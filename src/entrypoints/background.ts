import type { ProgramKey } from '@/core/types';
import { askWhichProgram, type Message } from '@/lib/messages';
import { setActiveProgram } from '@/lib/storage';

const APP = '/app.html';

async function showMap(programKey?: ProgramKey): Promise<void> {
  if (programKey) await setActiveProgram(programKey);
  const url = browser.runtime.getURL(APP);
  const [open] = await browser.runtime.getContexts({
    contextTypes: ['TAB'],
    documentUrls: [url],
  });
  if (open && open.tabId >= 0) {
    await browser.tabs.update(open.tabId, { active: true });
    await browser.windows.update(open.windowId, { focused: true });
  } else {
    await browser.tabs.create({ url });
  }
}

export default defineBackground(() => {
  browser.action.onClicked.addListener(async (tab) => {
    await showMap(tab.id === undefined ? undefined : await askWhichProgram(tab.id));
  });

  browser.runtime.onMessage.addListener((message: Message) => {
    if (message?.type === 'open-map') void showMap(message.programKey);
  });
});

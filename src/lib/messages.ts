import { browser } from 'wxt/browser';
import type { ProgramKey } from '@/core/types';

export type Message = { type: 'open-map'; programKey: ProgramKey } | { type: 'which-program' };

export function openMap(programKey: ProgramKey): Promise<void> {
  return browser.runtime.sendMessage({ type: 'open-map', programKey } satisfies Message);
}

export function answerWhichProgram(programKey: ProgramKey): void {
  browser.runtime.onMessage.addListener((message: Message, _sender, sendResponse) => {
    if (message?.type !== 'which-program') return;
    sendResponse(programKey);
  });
}

export async function askWhichProgram(tabId: number): Promise<ProgramKey | undefined> {
  try {
    return await browser.tabs.sendMessage(tabId, { type: 'which-program' } satisfies Message);
  } catch {
    return undefined;
  }
}

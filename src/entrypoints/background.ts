const APP = '/app.html';

export default defineBackground(() => {
  browser.action.onClicked.addListener(async () => {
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
  });
});

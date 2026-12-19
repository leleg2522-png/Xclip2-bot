// Passively capture webid and X-LVT-FP-REQUEST-ID headers sent to api2.newtake.tv
chrome.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    if (details.tabId < 0 || !details.requestHeaders) return;
    let webid = '';
    let fpRequestId = '';
    for (const h of details.requestHeaders) {
      const name = String(h.name || '').toLowerCase();
      if (name === 'webid' && h.value) webid = String(h.value).trim();
      if (name === 'x-lvt-fp-request-id' && h.value) fpRequestId = String(h.value).trim();
    }
    if (!webid && !fpRequestId) return;
    const key = `tab_${details.tabId}`;
    chrome.storage.session.get([key], (prev) => {
      const existing = prev[key] || {};
      chrome.storage.session.set({
        [key]: {
          webid: webid || existing.webid || '',
          fpRequestId: fpRequestId || existing.fpRequestId || '',
          updatedAt: Date.now(),
        },
      });
    });
  },
  { urls: ['https://api2.newtake.tv/*'] },
  ['requestHeaders']
);

chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.session.remove(`tab_${tabId}`);
});

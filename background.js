// Records every host each tab contacts. Observe only, never blocks.
// Source of truth is memory; each change writes the tab's whole entry to storage.session
// because the service worker is killed after ~30 s idle.

/** @type {Map<number, Record<string, {type: string, count: number}>>} */
const logs = new Map();

async function tabLog(tabId) {
  if (!logs.has(tabId)) {
    const key = `req:${tabId}`;
    const saved = (await chrome.storage.session.get(key))[key];
    // Another event for this tab may have created the entry while we awaited.
    if (!logs.has(tabId)) logs.set(tabId, saved ?? {});
  }
  return logs.get(tabId);
}

async function record({ tabId, url, type }) {
  if (tabId < 0) return; // requests not tied to a tab (extensions, prefetch)
  let host;
  try { host = new URL(url).hostname; } catch { return; }
  if (!host) return;

  if (type === 'main_frame') logs.set(tabId, {});
  const log = await tabLog(tabId);
  const entry = (log[host] ??= { type, count: 0 });
  entry.count++;
  // Hostnames only: full URLs and query strings can carry personal data.
  await chrome.storage.session.set({ [`req:${tabId}`]: log });
}

const filter = { urls: ['<all_urls>'] };
chrome.webRequest.onCompleted.addListener(record, filter);
// Blocked or failed requests still mean "the page tried to contact X".
chrome.webRequest.onErrorOccurred.addListener(record, filter);

chrome.tabs.onRemoved.addListener((tabId) => {
  logs.delete(tabId);
  chrome.storage.session.remove(`req:${tabId}`);
});

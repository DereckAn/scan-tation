import '@ui-sdk/web/button';

const siteEl = document.getElementById('site');
const statusEl = document.getElementById('status');

// chrome.tabs only exists inside the extension; opening popup.html directly still renders.
const [tab] = globalThis.chrome?.tabs ? await chrome.tabs.query({ active: true, currentWindow: true }) : [];
siteEl.textContent = tab?.url ? new URL(tab.url).host : 'No tab';

document.querySelector('ui-button').addEventListener('action', (event) => {
  // ponytail: placeholder until #5 assembles a real scan.
  event.detail.waitUntil(new Promise((r) => setTimeout(r, 600)).then(() => {
    statusEl.textContent = 'Scanning arrives in Phase 1.';
  }));
});

import '@ui-sdk/web/button';
import { scanTab } from './scan.js';

const siteEl = document.getElementById('site');
const statusEl = document.getElementById('status');
const rawEl = document.getElementById('raw');

// chrome.tabs only exists inside the extension; opening popup.html directly still renders.
const [tab] = globalThis.chrome?.tabs ? await chrome.tabs.query({ active: true, currentWindow: true }) : [];
siteEl.textContent = tab?.url ? new URL(tab.url).host : 'No tab';

document.getElementById('scan').addEventListener('action', (event) => {
  event.detail.waitUntil(run());
});

async function run() {
  if (!tab?.url?.startsWith('http')) {
    statusEl.textContent = 'Open a web page to scan it.';
    return;
  }
  statusEl.textContent = '';
  try {
    const scan = await scanTab(tab);
    rawEl.textContent = JSON.stringify(scan, null, 2);
  } catch (err) {
    statusEl.textContent = `Scan failed: ${err.message}`;
  }
}

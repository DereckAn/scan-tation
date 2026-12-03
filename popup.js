import '@ui-sdk/web/button';
import { scanTab } from './scan.js';

const siteEl = document.getElementById('site');
const statusEl = document.getElementById('status');
const rawEl = document.getElementById('raw');

// chrome.tabs only exists inside the extension; opening popup.html directly still renders.
const [tab] = globalThis.chrome?.tabs ? await chrome.tabs.query({ active: true, currentWindow: true }) : [];
siteEl.textContent = tab?.url ? new URL(tab.url).host : 'No tab';

let lastScan = null;

document.getElementById('scan').addEventListener('action', (event) => {
  event.detail.waitUntil(run());
});

// Requests that fired before the service worker woke up are missed; a reload captures all.
document.getElementById('rescan').addEventListener('action', (event) => {
  event.detail.waitUntil(reloadTab().then(run));
});

document.getElementById('copy').addEventListener('action', (event) => {
  if (lastScan) event.detail.waitUntil(navigator.clipboard.writeText(JSON.stringify(lastScan, null, 2)));
});

function reloadTab() {
  return new Promise((resolve) => {
    const done = (id, info) => {
      if (id !== tab.id || info.status !== 'complete') return;
      chrome.tabs.onUpdated.removeListener(done);
      setTimeout(resolve, 1500); // late trackers fire after load
    };
    chrome.tabs.onUpdated.addListener(done);
    chrome.tabs.reload(tab.id);
  });
}

async function run() {
  if (!tab?.url?.startsWith('http')) {
    statusEl.textContent = 'Open a web page to scan it.';
    return;
  }
  statusEl.textContent = '';
  try {
    const scan = await scanTab(tab);
    lastScan = scan;
    rawEl.textContent = JSON.stringify(scan, null, 2);
  } catch (err) {
    statusEl.textContent = `Scan failed: ${err.message}`;
  }
}

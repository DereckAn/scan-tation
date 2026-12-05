import '@ui-sdk/web/button';
import '@ui-sdk/web/tabs';
import '@ui-sdk/web/accordion';
import { scanTab } from './scan.js';
import { analyze } from './rules.js';

const $ = (id) => document.getElementById(id);
const statusEl = $('status');

// chrome.tabs only exists inside the extension; opening popup.html directly still renders.
const [tab] = globalThis.chrome?.tabs ? await chrome.tabs.query({ active: true, currentWindow: true }) : [];
$('site').textContent = tab?.url ? new URL(tab.url).host : 'No tab';

let lastScan = null;

$('scan').addEventListener('action', (event) => {
  event.detail.waitUntil(run());
});

// Requests that fired before the service worker woke up are missed; a reload captures all.
$('rescan').addEventListener('action', (event) => {
  event.detail.waitUntil(reloadTab().then(run));
});

$('copy').addEventListener('action', (event) => {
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
    lastScan = await scanTab(tab);
    render(analyze(lastScan), lastScan);
  } catch (err) {
    statusEl.textContent = `Scan failed: ${err.message}`;
  }
}

// Everything shown comes from the scanned site: escape it.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LEVEL_LABEL = { bad: 'Bad', warn: 'Warning', info: 'Info', ok: 'Good' };

function render(report, scan) {
  $('report').hidden = false;
  $('verdict').dataset.verdict = report.verdict;
  $('verdict-title').textContent = report.title;
  $('summary').textContent = report.summary;

  $('findings').innerHTML = `<ui-accordion multiple>${report.findings.map((f, i) => `
    <ui-accordion-item value="f${i}" data-level="${f.level}">
      <ui-accordion-header><h3><ui-accordion-trigger>
        <button type="button" aria-expanded="false">
          <span class="badge">${LEVEL_LABEL[f.level]}</span> ${esc(f.title)}
        </button>
      </ui-accordion-trigger></h3></ui-accordion-header>
      <ui-accordion-panel hidden><p>${esc(f.detail)}</p></ui-accordion-panel>
    </ui-accordion-item>`).join('')}</ui-accordion>`;

  $('raw').textContent = JSON.stringify(scan, null, 2);
}

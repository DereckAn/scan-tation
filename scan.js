import { registrableDomain } from './psl.js';

// Builds the scan object (ARCHITECTURE.md › Data contract) for one tab.
// Chrome APIs live here so rules.js never sees them.

export async function scanTab(tab) {
  const url = new URL(tab.url);
  const [requests, page] = await Promise.all([requestLog(tab.id), collectPage(tab.id)]);
  const [cookies, policy, terms] = await Promise.all([
    cookieNames([url.hostname, ...requests.map((r) => r.host)], `${url.protocol}//${registrableDomain(url.hostname)}`),
    fetchDoc(page.policyLinks, 'privacy', url.origin, ['/privacy', '/privacy-policy']).then(renderedIfThin),
    fetchDoc(page.policyLinks, 'terms', url.origin, ['/terms', '/terms-of-service']),
  ]);
  return {
    pageUrl: tab.url,
    protocol: url.protocol,
    requests,
    cookies,
    page,
    policy,
    terms,
  };
}

async function requestLog(tabId) {
  const key = `req:${tabId}`;
  const log = (await chrome.storage.session.get(key))[key] ?? {};
  return Object.entries(log).map(([host, { type }]) => ({ host, type }));
}

async function collectPage(tabId) {
  const [res] = await chrome.scripting.executeScript({ target: { tabId }, files: ['collect.js'] });
  return res?.result ?? { scripts: [], iframes: [], forms: [], hasConsentBanner: false, policyLinks: [] };
}

// Names and domains only; cookie values never enter the scan.
// Third-party cookies set under CHIPS live in a partition keyed by the top-level site.
async function cookieNames(hosts, topLevelSite) {
  const seen = new Map();
  const get = (details) => Promise.resolve().then(() => chrome.cookies.getAll(details)).catch(() => []); // partitionKey needs Chrome 119+
  const lists = await Promise.all([...new Set(hosts)].flatMap((domain) => [
    get({ domain }),
    get({ domain, partitionKey: { topLevelSite } }),
  ]));
  for (const c of lists.flat()) seen.set(`${c.name}@${c.domain}`, { name: c.name, domain: c.domain });
  return [...seen.values()];
}

// First linked doc of that kind, else the usual paths. First one with text wins.
async function fetchDoc(links, kind, origin, fallbacks) {
  const urls = [...links.filter((l) => l.kind === kind).map((l) => l.href), ...fallbacks.map((p) => origin + p)];
  let last = { url: null, status: null, text: '' };
  for (const url of [...new Set(urls)].slice(0, 4)) {
    try {
      const res = await fetch(url, { credentials: 'omit', redirect: 'follow' });
      const text = res.ok ? htmlToText(await res.text()) : '';
      last = { url: res.url || url, status: res.status, text, source: 'fetched' };
      if (text) return last;
    } catch {
      last = { url, status: null, text: '' };
    }
  }
  return last;
}

// Script and style text is not policy text (lounge.ai returned tracker JS without this).
export function htmlToText(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, noscript, template, svg').forEach((el) => el.remove());
  return (doc.body?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

// Client-rendered policies (React shells etc.) fetch as almost no text.
// Open the page in a background tab, let it render, read innerText, close it.
const THIN = 500;
async function renderedIfThin(doc) {
  if (doc.text.length >= THIN || !doc.status || doc.status >= 400) return doc;
  let tabId;
  try {
    ({ id: tabId } = await chrome.tabs.create({ url: doc.url, active: false }));
    await new Promise((resolve) => {
      const timer = setTimeout(done, 10_000);
      function done() { clearTimeout(timer); chrome.tabs.onUpdated.removeListener(onUpdated); resolve(); }
      function onUpdated(id, info) { if (id === tabId && info.status === 'complete') setTimeout(done, 1000); }
      chrome.tabs.onUpdated.addListener(onUpdated);
    });
    const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: () => document.body?.innerText ?? '' });
    const text = (res?.result ?? '').replace(/\s+/g, ' ').trim();
    return text.length > doc.text.length ? { ...doc, text, source: 'rendered' } : doc;
  } catch {
    return doc;
  } finally {
    if (tabId !== undefined) chrome.tabs.remove(tabId).catch(() => {});
  }
}

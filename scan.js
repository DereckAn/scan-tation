import { registrableDomain } from './psl.js';

// Builds the scan object (ARCHITECTURE.md › Data contract) for one tab.
// Chrome APIs live here so rules.js never sees them.

export async function scanTab(tab) {
  const url = new URL(tab.url);
  const [requests, page] = await Promise.all([requestLog(tab.id), collectPage(tab.id)]);
  const site = registrableDomain(url.hostname);
  const [cookies, policy, terms] = await Promise.all([
    // getAll({domain}) matches that domain and its subdomains, never a parent: asking for ai.lounge.ai
    // misses _ga/_fbp on .lounge.ai. The registrable domain covers the site and all its subdomains.
    cookieNames([site, ...requests.map((r) => r.host)], `${url.protocol}//${site}`),
    inlineDoc(page, 'privacy', tab.url) ?? fetchDoc(page.policyLinks, 'privacy', url.origin, ['/privacy', '/privacy-policy']).then(renderedIfThin),
    inlineDoc(page, 'terms', tab.url) ?? fetchDoc(page.policyLinks, 'terms', url.origin, ['/terms', '/terms-of-service']),
  ]);
  // The text now lives in policy/terms; keep only where it was found.
  page.inlineDocs = (page.inlineDocs ?? []).map(({ kind, id }) => ({ kind, id }));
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

// Policy text already in the page (a modal opened by a footer button), found by collect.js.
function inlineDoc(page, kind, pageUrl) {
  const doc = page.inlineDocs?.find((d) => d.kind === kind);
  return doc && { url: `${pageUrl.replace(/#.*$/, '')}#${doc.id}`, status: 200, text: doc.text, source: 'inline' };
}

const DOC_LINK = {
  privacy: /privacy (policy|notice|statement)|datenschutzerkl|aviso de privacidad|política de privacidad/i,
  terms: /terms (of (use|service))|terms and conditions|términos/i,
};
const THIN = 500;
// Inside <main> a <header> often holds the title and "Last updated" date, so keep it there.
const CHROME_ALL = 'nav, header, footer, aside, [role=navigation], [role=banner], [role=contentinfo]';
const CHROME_IN_MAIN = 'nav, aside, [role=navigation]';

// Linked docs of that kind first, shortest path first (CNN's footer also links a podcast
// called "Terms of Service"), then the usual paths. A thin page that links to the real
// policy (a "privacy center" landing page) is followed once.
async function fetchDoc(links, kind, origin, fallbacks) {
  const pathLen = (u) => { try { return new URL(u).pathname.length; } catch { return Infinity; } };
  const linked = links.filter((l) => l.kind === kind).map((l) => l.href).sort((a, b) => pathLen(a) - pathLen(b));
  const queue = [...new Set([...linked, ...fallbacks.map((p) => origin + p)])].slice(0, 4).map((url) => ({ url }));
  const tried = new Set();
  let best = { url: null, status: null, text: '' };
  while (queue.length && tried.size < 6) {
    const { url, followed } = queue.shift();
    if (tried.has(url)) continue;
    tried.add(url);
    try {
      const res = await fetch(url, { credentials: 'omit', redirect: 'follow' });
      if (!res.ok) {
        if (!best.status) best = { url: res.url || url, status: res.status, text: '' };
        continue;
      }
      const { text, next } = readDoc(await res.text(), res.url || url, DOC_LINK[kind]);
      const doc = { url: res.url || url, status: res.status, text, source: 'fetched' };
      // A page we were sent to by a "Privacy Policy" link is the policy, even if it renders client-side.
      if (text.length >= THIN || followed) return doc;
      if (!best.text || text.length > best.text.length) best = doc;
      if (next && !tried.has(next)) queue.unshift({ url: next, followed: true });
    } catch {
      if (!best.url) best = { url, status: null, text: '' };
    }
  }
  return best;
}

// Policy text = the page's main content. Site menus and footers name companies too
// ("Sign in with Google", social links) and would count as disclosure.
// Script and style text is not policy text either (lounge.ai returned tracker JS without this).
export function readDoc(html, baseUrl, linkRe) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let next = null;
  for (const a of doc.querySelectorAll('a[href]')) {
    if (!linkRe?.test(a.textContent)) continue;
    try {
      const href = new URL(a.getAttribute('href'), baseUrl).href.replace(/#.*$/, '');
      if (href.startsWith('http') && href !== baseUrl.replace(/#.*$/, '')) { next = href; break; }
    } catch { /* bad href */ }
  }
  doc.querySelectorAll('script, style, noscript, template, svg').forEach((el) => el.remove());
  const root = doc.querySelector('main, [role=main], article') ?? doc.body;
  root?.querySelectorAll(root === doc.body ? CHROME_ALL : CHROME_IN_MAIN).forEach((el) => el.remove());
  root?.querySelectorAll('*').forEach((el) => el.append(' ')); // "Policy</h1><p>How" must not read "PolicyHow"
  return { text: (root?.textContent ?? '').replace(/\s+/g, ' ').trim(), next };
}

// Client-rendered policies (React shells, OneTrust notices) fetch as almost no text.
// Open the page in a background tab and read its main content until the text stops growing:
// CNN's policy is injected ~0.8 s after load, and inactive tabs run slower than that.
const POLL_MS = 500;
const MAX_WAIT_MS = 10_000;

async function renderedIfThin(doc) {
  if (doc.text.length >= THIN || !doc.status || doc.status >= 400) return doc;
  let tabId;
  try {
    ({ id: tabId } = await chrome.tabs.create({ url: doc.url, active: false }));
    let text = '';
    let unchanged = 0;
    const deadline = Date.now() + MAX_WAIT_MS;
    // Done when long enough and steady for 1 s, or steady for 3 s (a page that really is short).
    while (Date.now() < deadline && !(text.length >= THIN && unchanged >= 2) && unchanged < 6) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      const next = await readTab(tabId);
      unchanged = next.length === text.length ? unchanged + 1 : 0;
      text = next;
    }
    return text.length > doc.text.length ? { ...doc, text, source: 'rendered' } : doc;
  } catch {
    return doc;
  } finally {
    if (tabId !== undefined) chrome.tabs.remove(tabId).catch(() => {});
  }
}

// Main content text of a tab, without its menus. Read-only: the page may still be rendering.
async function readTab(tabId) {
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const root = document.querySelector('main, [role=main], article') ?? document.body;
        if (!root) return '';
        const menus = root === document.body
          ? 'nav, header, footer, aside, [role=navigation], [role=banner], [role=contentinfo]'
          : 'nav, aside, [role=navigation]';
        let text = root.innerText;
        for (const el of root.querySelectorAll(menus)) text = text.replace(el.innerText, ' ');
        return text;
      },
    });
    return (res?.result ?? '').replace(/\s+/g, ' ').trim();
  } catch {
    return ''; // not committed yet, or an error page
  }
}

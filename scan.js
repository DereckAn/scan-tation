// Builds the scan object (ARCHITECTURE.md › Data contract) for one tab.
// Chrome APIs live here so rules.js never sees them.

export async function scanTab(tab) {
  const url = new URL(tab.url);
  const [requests, page] = await Promise.all([requestLog(tab.id), collectPage(tab.id)]);
  const cookies = await cookieNames([url.hostname, ...requests.map((r) => r.host)]);
  return {
    pageUrl: tab.url,
    protocol: url.protocol,
    requests,
    cookies,
    page,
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
async function cookieNames(hosts) {
  const seen = new Map();
  const lists = await Promise.all([...new Set(hosts)].map((domain) => chrome.cookies.getAll({ domain })));
  for (const c of lists.flat()) seen.set(`${c.name}@${c.domain}`, { name: c.name, domain: c.domain });
  return [...seen.values()];
}

// The brain: scan object → { verdict, summary, findings }. Pure, no Chrome APIs.
import { lookupHost, lookupCookie } from './trackers.js';

// ponytail: last-two-labels rule, wrong for co.uk-style suffixes; PSL subset in #15.
export function registrableDomain(host) {
  return host.toLowerCase().split('.').slice(-2).join('.');
}

const hostOf = (url) => { try { return new URL(url).hostname; } catch { return ''; } };

/** Precomputed lookups shared by every rule. */
function context(scan) {
  const site = registrableDomain(hostOf(scan.pageUrl));
  const isThirdParty = (host) => host && registrableDomain(host) !== site;

  const hosts = new Set(scan.requests.map((r) => r.host));
  for (const src of scan.page.scripts) hosts.add(hostOf(src));
  for (const f of scan.page.iframes) hosts.add(hostOf(f.src));
  const thirdPartyHosts = [...hosts].filter(isThirdParty).sort();

  /** @type {Map<string, {company, category, aliases, hosts: string[]}>} */
  const trackers = new Map();
  for (const host of thirdPartyHosts) {
    const info = lookupHost(host);
    if (!info) continue;
    if (!trackers.has(info.company)) trackers.set(info.company, { ...info, hosts: [] });
    trackers.get(info.company).hosts.push(host);
  }

  const trackingCookies = scan.cookies
    .map((c) => ({ ...c, company: lookupCookie(c.name) }))
    .filter((c) => c.company);

  return {
    site,
    isThirdParty,
    thirdPartyHosts,
    trackers: [...trackers.values()],
    trackingCookies,
    policyText: (scan.policy?.text ?? '').toLowerCase(),
  };
}

const list = (items) => items.join(', ');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const RULES = [
  // 1. Page not HTTPS
  (scan) => scan.protocol === 'https:' ? [] : [{
    level: 'bad', id: 'not-https', title: 'Page is not encrypted',
    detail: 'This page loads over plain HTTP, so anyone on your network can read or change it.',
  }],

  // 2. Third-party hosts contacted
  (scan, ctx) => {
    if (!ctx.thirdPartyHosts.length) return [];
    const known = ctx.trackers.map((t) => t.company);
    const unknown = ctx.thirdPartyHosts.filter((h) => !lookupHost(h));
    return [{
      level: 'info', id: 'third-parties', title: `Contacts ${plural(ctx.thirdPartyHosts.length, 'other domain')}`,
      detail: [known.length && `Known companies: ${list(known)}.`, unknown.length && `Other domains: ${list(unknown)}.`]
        .filter(Boolean).join(' '),
    }];
  },

  // 3. Ad / analytics / marketing / social trackers
  (scan, ctx) => {
    const found = ctx.trackers.filter((t) => t.category !== 'session-replay');
    return found.length ? [{
      level: 'warn', id: 'trackers', title: `${plural(found.length, 'tracker')} on this page`,
      detail: found.map((t) => `${t.company} (${t.category})`).join(', ') + '.',
    }] : [];
  },

  // 4. Session replay
  (scan, ctx) => {
    const found = ctx.trackers.filter((t) => t.category === 'session-replay');
    return found.length ? [{
      level: 'bad', id: 'session-replay', title: 'Records your session',
      detail: `${list(found.map((t) => t.company))} can replay your clicks, scrolling and typing.`,
    }] : [];
  },

  // 5. Tracking cookies, with or without a consent banner
  (scan, ctx) => {
    if (!ctx.trackingCookies.length) return [];
    const names = [...new Set(ctx.trackingCookies.map((c) => c.name))];
    const banner = scan.page.hasConsentBanner;
    return [{
      level: banner ? 'info' : 'warn', id: 'tracking-cookies',
      title: banner ? `${plural(names.length, 'tracking cookie')} set` : `${plural(names.length, 'tracking cookie')} set without asking`,
      detail: `${list(names)}.` + (banner ? ' A consent banner is shown.' : ' No consent banner was found.'),
    }];
  },
];

export function analyze(scan, { now = Date.now() } = {}) {
  const ctx = { ...context(scan), now };
  const findings = RULES.flatMap((rule) => rule(scan, ctx));
  return { findings, ctx };
}

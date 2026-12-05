// The brain: scan object → { verdict, summary, findings }. Pure, no Chrome APIs.
import { lookupHost, lookupScript, lookupCookie } from './trackers.js';
import { registrableDomain } from './psl.js';

export { registrableDomain };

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
  const add = (info, host) => {
    if (!info) return;
    if (!trackers.has(info.company)) trackers.set(info.company, { ...info, hosts: [] });
    const t = trackers.get(info.company);
    if (!t.hosts.includes(host)) t.hosts.push(host);
  };
  for (const host of thirdPartyHosts) add(lookupHost(host), host);
  for (const src of scan.page.scripts) if (isThirdParty(hostOf(src))) add(lookupScript(src), hostOf(src));

  // A tracker whose script is on the page but whose host never shows up in the request log was
  // stopped by the browser (Brave Shields, uBlock...). Only trust that when the log saw the page
  // load itself; otherwise the log may just have started late.
  const trackingCookies = scan.cookies
    .map((c) => ({ ...c, company: lookupCookie(c.name) }))
    .filter((c) => c.company);

  const requested = new Set(scan.requests.map((r) => r.host));
  // A tracker's own cookie (_ga, _fbp, _gcl_au...) proves its script ran, even when the request
  // log started late (worker asleep, extension just reloaded).
  const withCookie = new Set(trackingCookies.map((c) => c.company));
  const logComplete = scan.requests.some((r) => r.type === 'main_frame');
  // Only a <script> tag is evidence: ad-sync iframes are often still loading when the scan runs.
  const scriptHosts = new Set(scan.page.scripts.map(hostOf));
  for (const t of trackers.values()) {
    t.status = t.hosts.some((h) => requested.has(h)) || withCookie.has(t.company) ? 'loaded'
      : logComplete && t.hosts.some((h) => scriptHosts.has(h)) ? 'blocked' : 'unknown';
  }


  return {
    site,
    isThirdParty,
    thirdPartyHosts,
    trackers: [...trackers.values()],
    trackingCookies,
    policyText: (scan.policy?.text ?? '').toLowerCase(),
  };
}

/** Shorter than this, the policy is treated as missing (a landing page, an error, a JS shell). */
const POLICY_MIN = 200;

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
      detail: found.map((t) => `${t.company} (${t.category}${t.status === 'blocked' ? ', blocked' : ''})`).join(', ') + '.',
    }] : [];
  },

  // 3b. Trackers the browser blocked, or that the log can't confirm
  (scan, ctx) => {
    const blocked = ctx.trackers.filter((t) => t.status === 'blocked');
    const unknown = ctx.trackers.filter((t) => t.status === 'unknown');
    const out = [];
    if (blocked.length) out.push({
      level: 'info', id: 'blocked', title: `Your browser blocked ${plural(blocked.length, 'tracker')}`,
      detail: `${list(blocked.map((t) => t.company))} ${blocked.length === 1 ? 'is' : 'are'} on the page but never loaded, so a blocker (Brave Shields, uBlock...) stopped them. Visitors without one get tracked.`,
    });
    if (unknown.length && !scan.requests.some((r) => r.type === 'main_frame')) out.push({
      level: 'info', id: 'unconfirmed', title: `${plural(unknown.length, 'tracker')} not seen loading`,
      detail: `${list(unknown.map((t) => t.company))} ${unknown.length === 1 ? 'is' : 'are'} on the page, but the request log started after it loaded. Use Reload & rescan to see which ones load.`,
    });
    return out;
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
  // 6. Tracker company not mentioned in the privacy policy
  (scan, ctx) => {
    if (ctx.policyText.length < POLICY_MIN) return []; // rule 7 reports the missing policy instead
    const missing = ctx.trackers.filter((t) => !t.aliases.some((a) => mentions(ctx.policyText, a)));
    return missing.length ? [{
      level: 'bad', id: 'undisclosed', title: `Policy doesn't mention ${plural(missing.length, 'tracker')}`,
      detail: `The privacy policy never names ${list(missing.map((t) => t.company))}.`
        + (scan.policy.source === 'rendered' ? ' (Policy read from the rendered page.)' : ''),
      companies: missing.map((t) => t.company),
    }] : [];
  },

  // 7. No privacy policy, or a policy page whose text never appeared
  (scan, ctx) => {
    if (ctx.policyText.length >= POLICY_MIN) return [];
    const { url, status } = scan.policy ?? {};
    if (url && status >= 200 && status < 300) return [{
      level: 'warn', id: 'policy-unreadable', title: "Privacy policy couldn't be read",
      detail: `${url} loads, but its text never appeared. It is probably filled in by a script that your browser or a blocker stopped (Brave Shields, uBlock...).`,
    }];
    return [{
      level: 'bad', id: 'no-policy', title: 'No privacy policy found',
      detail: url
        ? `Tried ${url} (${status ?? 'no response'}) and found no policy.`
        : 'No privacy policy link on the page and none at the usual addresses.',
    }];
  },

  // 8. Red-flag phrases
  (scan, ctx) => {
    const t = ctx.policyText;
    const out = [];
    const sloppy = ['draft', 'counsel to review', 'lorem ipsum', 'insert company name', '[company]']
      .filter((p) => mentions(t, p));
    if (sloppy.length) out.push({
      level: 'warn', id: 'policy-draft', title: 'Policy looks unfinished',
      detail: `It contains ${list(sloppy.map((p) => `"${p}"`))}.`,
    });
    const sells = [...t.matchAll(/(\w+\s+\w+\s+)?(we may sell|sell your (personal )?(data|information))/g)]
      .filter((m) => !/\b(not|never|don't|won't)\b/.test(m[1] ?? ''));
    if (sells.length) out.push({
      level: 'bad', id: 'sells-data', title: 'Policy says it may sell your data',
      detail: `It says "${sells[0][2]}".`,
    });
    return out;
  },

  // 9. Green flags
  (scan, ctx) => {
    const t = ctx.policyText;
    const flags = [
      [/do not sell|don't sell|never sell|will not sell/, 'says it does not sell your data'],
      [/delete your (account|data|personal data|information)|account deletion|deleting your account|right to (erasure|deletion)/, 'explains how to delete your data'],
      [/\bgdpr\b|general data protection regulation/, 'covers GDPR rights'],
      [/data portability|right to (data )?portability|data export|export (your|a copy of your) data|download (a copy of )?your data|copy of your (personal )?data/, 'lets you export your data'],
    ].filter(([re]) => re.test(t)).map(([, label]) => label);
    return flags.length ? [{
      level: 'ok', id: 'policy-good', title: 'Policy has good signs',
      detail: `It ${list(flags)}.`,
    }] : [];
  },

  // 10. Forms that send data elsewhere or unencrypted
  (scan, ctx) => {
    const bad = scan.page.forms.filter((a) => a.startsWith('http:') || ctx.isThirdParty(hostOf(a)));
    return bad.length ? [{
      level: 'bad', id: 'insecure-form', title: 'A form sends your input elsewhere',
      detail: `Form data goes to ${list([...new Set(bad.map((a) => a.startsWith('http:') ? `${a} (unencrypted)` : hostOf(a)))])}.`,
    }] : [];
  },

  // 11. Hidden third-party iframe
  (scan, ctx) => {
    const hidden = scan.page.iframes.filter((f) => f.hidden && ctx.isThirdParty(hostOf(f.src)));
    return hidden.length ? [{
      level: 'warn', id: 'hidden-iframe', title: 'Hidden frames from other sites',
      detail: `Invisible frames load ${list([...new Set(hidden.map((f) => hostOf(f.src)))])}.`,
    }] : [];
  },

  // 12. Policy last updated more than 3 years ago
  (scan, ctx) => {
    const updated = policyDate(scan.policy?.text ?? '');
    if (!updated) return [];
    const years = (ctx.now - updated) / (365.25 * 864e5);
    return years > 3 ? [{
      level: 'warn', id: 'policy-old', title: 'Policy is out of date',
      detail: `Last updated ${new Date(updated).toISOString().slice(0, 10)}, over ${Math.floor(years)} years ago.`,
    }] : [];
  },
];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function mentions(text, phrase) {
  return new RegExp(`(^|[^a-z0-9])${escapeRe(phrase)}($|[^a-z0-9])`).test(text);
}

/** "Last updated: March 3, 2021" / "Effective 2021-03-03" → ms, or null. */
export function policyDate(text) {
  const m = text.match(/(last (updated|modified|revised)|effective( date)?|updated( on)?)\s*[:\-–]?\s*(?:on\s+)?([A-Za-z]+\.? \d{1,2}(?:st|nd|rd|th)?,? \d{4}|\d{1,2} [A-Za-z]+ \d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{4})/i);
  if (!m) return null;
  const t = Date.parse(m[5].replace(/(\d)(st|nd|rd|th)/, '$1'));
  return Number.isNaN(t) ? null : t;
}

const LEVELS = ['bad', 'warn', 'info', 'ok'];
const VERDICTS = {
  careful: 'Be careful',
  tracking: 'Normal site, heavy tracking',
  clean: 'Looks clean',
};

function summarize(findings, ctx, scan) {
  const n = ctx.trackers.length;
  const undisclosed = findings.find((f) => f.id === 'undisclosed')?.companies.length ?? 0;
  const noPolicy = findings.some((f) => f.id === 'no-policy');
  const unreadable = findings.some((f) => f.id === 'policy-unreadable');
  const blocked = ctx.trackers.filter((t) => t.status === 'blocked').length;
  const consent = scan.page.hasConsentBanner ? '' : ' before any consent';
  let s = !n ? 'No known trackers'
    : !blocked ? `Loads ${plural(n, 'tracker')}${consent}`
    : blocked === n ? `Tries to load ${plural(n, 'tracker')}${consent} (your browser blocked all of them)`
    : `Loads ${plural(n - blocked, 'tracker')}${consent} (your browser blocked ${blocked} more)`;
  if (noPolicy) s += '; no privacy policy could be found';
  else if (unreadable) s += "; the privacy policy couldn't be read";
  else if (n && undisclosed === n) s += `; the privacy policy mentions none of them`;
  else if (undisclosed) s += `; the privacy policy names only ${n - undisclosed} of them`;
  else if (n) s += '; the privacy policy names them';
  return `${s}.`;
}

export function analyze(scan, { now = Date.now() } = {}) {
  const ctx = { ...context(scan), now };
  const findings = RULES.flatMap((rule) => rule(scan, ctx))
    .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
  const verdict = findings.some((f) => f.level === 'bad') ? 'careful'
    : findings.some((f) => f.level === 'warn') ? 'tracking' : 'clean';
  return {
    verdict,
    title: verdict === 'tracking' && !ctx.trackers.length ? 'A few concerns' : VERDICTS[verdict],
    summary: summarize(findings, ctx, scan),
    findings,
    trackers: ctx.trackers,
  };
}

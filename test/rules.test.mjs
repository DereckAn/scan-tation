import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, policyDate, registrableDomain } from '../rules.js';

const load = (name) => JSON.parse(readFileSync(new URL(`fixtures/${name}.json`, import.meta.url)));
const now = Date.parse('2026-11-30');
const ids = (report) => report.findings.map((f) => f.id);

// Real scan of ai.lounge.ai, Dec 5 2026, in Brave with Shields on (Copy scan JSON; policy text
// as readDoc returns it). The tracker scripts are on the page but none of them loaded.
test('lounge.ai: four trackers before consent, none named in the policy', () => {
  const report = analyze(load('lounge'), { now });
  const companies = report.trackers.map((t) => t.company);
  for (const c of ['Google Ads', 'Meta', 'LinkedIn', 'Cometly']) assert.ok(companies.includes(c), c);

  const undisclosed = report.findings.find((f) => f.id === 'undisclosed');
  for (const c of ['Google Ads', 'Meta', 'LinkedIn', 'Cometly']) assert.ok(undisclosed.companies.includes(c), c);

  const good = report.findings.find((f) => f.id === 'policy-good').detail;
  for (const g of ['does not sell', 'delete', 'GDPR', 'export']) assert.ok(good.includes(g), g);
  assert.ok(!ids(report).includes('policy-old')); // "Last updated October 2026"
  assert.equal(report.verdict, 'careful');
  assert.ok(report.trackers.every((t) => t.status === 'blocked'));
  assert.ok(ids(report).includes('blocked'));
  assert.equal(report.summary,
    'Tries to load 5 trackers before any consent (your browser blocked all of them); the privacy policy mentions none of them.');
});

// Real scan of edition.cnn.com, Dec 5 2026, in Brave with Shields on, captured before #30:
// the policy is a landing page whose text never loaded.
test('cnn: ad tech found, some blocked; unreadable policy is not "missing" or "not mentioned"', () => {
  const report = analyze(load('cnn'), { now });
  const companies = report.trackers.map((t) => t.company);
  for (const c of ['Permutive', 'Magnite (Rubicon)', 'Integral Ad Science', 'Bombora', 'Piano', 'FreeWheel', 'Google Ads', 'comScore'])
    assert.ok(companies.includes(c), c);
  const status = Object.fromEntries(report.trackers.map((t) => [t.company, t.status]));
  assert.equal(status.Piano, 'loaded'); // c2.piano.io was requested
  assert.equal(status.Permutive, 'blocked');
  assert.ok(ids(report).includes('policy-unreadable'));
  assert.ok(!ids(report).includes('no-policy'));
  assert.ok(!ids(report).includes('undisclosed'));
  assert.ok(ids(report).includes('hidden-iframe'));
  assert.match(report.summary, /\(your browser blocked \d+ more\); the privacy policy couldn't be read\.$/);
});

test('unfinished policy is flagged', () => {
  const scan = load('clean');
  scan.policy.text = 'DRAFT - for counsel to review. ' + scan.policy.text;
  assert.ok(ids(analyze(scan, { now })).includes('policy-draft'));
});

test('clean site comes out clean', () => {
  const report = analyze(load('clean'), { now });
  assert.equal(report.verdict, 'clean', JSON.stringify(report.findings, null, 2));
  assert.deepEqual(ids(report), ['policy-good']);
});

test('"we may sell" without a negation is a red flag', () => {
  const scan = load('clean');
  scan.policy.text += ' We may sell your data to partners.';
  assert.ok(ids(analyze(scan, { now })).includes('sells-data'));
});

test('policyDate reads common formats', () => {
  assert.equal(policyDate('Last updated: March 3rd, 2019'), Date.parse('March 3, 2019'));
  assert.equal(policyDate('Effective date: 2024-01-02'), Date.parse('2024-01-02'));
  assert.equal(policyDate('Last updated October 2026'), Date.parse('October 2026'));
  assert.equal(policyDate('no date here'), null);
});

test('registrableDomain', () => {
  assert.equal(registrableDomain('px.ads.linkedin.com'), 'linkedin.com');
  assert.equal(registrableDomain('shop.example.co.uk'), 'example.co.uk');
  assert.equal(registrableDomain('www.tienda.com.mx'), 'tienda.com.mx');
  assert.equal(registrableDomain('alice.github.io'), 'alice.github.io');
  assert.equal(registrableDomain('co.uk'), 'co.uk');
});

test('two sites on github.io are third parties to each other', () => {
  const scan = load('clean');
  scan.pageUrl = 'https://alice.github.io/';
  scan.requests = [{ host: 'bob.github.io', type: 'script' }];
  assert.ok(ids(analyze(scan, { now })).includes('third-parties'));
});

test('gtag AW- id is Google Ads; "sign in with Google" discloses nothing', () => {
  const scan = load('clean');
  scan.page.scripts = ['https://www.googletagmanager.com/gtag/js?id=AW-1', 'https://www.googletagmanager.com/gtag/js?id=G-1'];
  scan.policy.text += ' Sign in with Google or a magic link.';
  const report = analyze(scan, { now });
  assert.deepEqual(report.trackers.map((t) => t.company).sort(), ['Google Ads', 'Google Analytics']);
  assert.deepEqual(report.findings.find((f) => f.id === 'undisclosed').companies.sort(), ['Google Ads', 'Google Analytics']);
});

test('without the page load in the log, unseen trackers are "unknown", not "blocked"', () => {
  const scan = load('lounge');
  scan.requests = scan.requests.filter((r) => r.type !== 'main_frame');
  const report = analyze(scan, { now });
  assert.ok(report.trackers.every((t) => t.status === 'unknown'));
  assert.ok(ids(report).includes('unconfirmed'));
  assert.ok(!ids(report).includes('blocked'));
  assert.match(report.summary, /^Loads 5 trackers before any consent;/);
});

test('a 404 policy is still "no policy"', () => {
  const scan = load('clean');
  scan.policy = { url: 'https://quiet.example.org/privacy', status: 404, text: '' };
  assert.ok(ids(analyze(scan, { now })).includes('no-policy'));
});

// Real scan of edition.cnn.com, Dec 5 2026, in Chrome without blockers (hosts, scripts, frames as
// captured; cookies trimmed; the WBD policy is an excerpt of the sentences that name companies).
test('cnn in Chrome: ad tech is known, loaded, and mostly not named in the policy', () => {
  const report = analyze(load('cnn-chrome'), { now });
  const companies = report.trackers.map((t) => t.company);
  for (const c of ['Google Ads', 'Amazon Ads', 'Criteo', 'TripleLift', 'GumGum', 'LiveIntent', 'Wunderkind', 'Nielsen', 'Sovrn'])
    assert.ok(companies.includes(c), c);
  assert.ok(report.trackers.length >= 60, `only ${report.trackers.length} trackers`);
  assert.ok(!report.trackers.some((t) => t.status === 'blocked'), 'nothing is blocked in plain Chrome');
  const undisclosed = report.findings.find((f) => f.id === 'undisclosed').companies;
  assert.ok(!undisclosed.includes('Nielsen')); // the policy names Nielsen
  assert.ok(ids(report).includes('policy-good')); // deletion + portability
  assert.equal(report.verdict, 'careful');
  assert.match(report.summary, /^Loads \d+ trackers; the privacy policy names only 1 of them\.$/);
});

// Real Chrome rescan of ai.lounge.ai right after the extension was reloaded: the request log
// caught only two requests, but _ga, _gcl_au and _fbp show those trackers ran.
test("a tracker's cookie counts as proof it loaded", () => {
  const scan = load('lounge');
  scan.requests = [{ host: 'ai.lounge.ai', type: 'xmlhttprequest' }, { host: 'px.ads.linkedin.com', type: 'xmlhttprequest' }];
  scan.cookies = [['_ga_SQSWC32TRK', '.lounge.ai'], ['_ga', '.lounge.ai'], ['lg-origin', 'ai.lounge.ai'], ['_gcl_au', '.lounge.ai'],
    ['_fbp', '.lounge.ai'], ['lg-anon', 'ai.lounge.ai'], ['__cf_bm', '.auth.lounge.ai']].map(([name, domain]) => ({ name, domain }));
  const report = analyze(scan, { now });
  const status = Object.fromEntries(report.trackers.map((t) => [t.company, t.status]));
  assert.deepEqual(status, {
    'Google Ads': 'loaded', 'Google Analytics': 'loaded', Meta: 'loaded', LinkedIn: 'loaded', Cometly: 'unknown',
  });
  assert.equal(report.findings.find((f) => f.id === 'tracking-cookies').title, '4 tracking cookies set without asking');
  assert.match(report.findings.find((f) => f.id === 'unconfirmed').detail, /^Cometly is on the page/);
});

// Real Chrome scan of allbirds.com, Dec 5 2026: a Shopify store whose policy lives in an in-page
// modal (excerpt kept here). Cookies are the real names; the policy names only Google.
test('allbirds: Shopify-store trackers and cookies are known; inline policy is read', () => {
  const report = analyze(load('allbirds'), { now });
  const companies = report.trackers.map((t) => t.company);
  for (const c of ['Attentive', 'Impact', 'Elevar', 'Shopify', 'Microsoft Clarity', 'TikTok', 'Pinterest', 'Reddit'])
    assert.ok(companies.includes(c), c);
  assert.ok(ids(report).includes('session-replay')); // Clarity
  assert.ok(!ids(report).includes('no-policy'));
  assert.ok(!report.findings.find((f) => f.id === 'undisclosed').companies.includes('Google Analytics'));
  const cookies = report.findings.find((f) => f.id === 'tracking-cookies');
  assert.equal(cookies.level, 'warn');
  assert.ok(Number.parseInt(cookies.title, 10) >= 25, cookies.title);
  assert.match(report.summary, /^Loads 11 trackers before any consent; the privacy policy names only 1 of them\.$/);
});

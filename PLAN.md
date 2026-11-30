# scan-tation — Chrome extension (Option 1: rules only, no AI, no API key)

Click the toolbar icon on any site → get a plain-language report:
what the site loads, who tracks you, whether the privacy policy admits it, and a bottom line.
Everything runs locally. Nothing leaves the browser except fetching the site's own policy pages.

## Principles
- Manifest V3, Chrome only, plain JS (ES modules), no UI framework.
- Popup UI uses [ui-sdk](https://ui-sdk.dev/) Web Components (`@ui-sdk/web`), pinned to an exact version.
  It's the only npm dependency besides `esbuild`, and only the popup is bundled
  (`npm run build` → `popup.bundle.js`). Everything else loads as-is.
- All judgment lives in one pure module (`rules.js`) so it can be tested with plain `node`.
- Data in, findings out. The popup only renders.

## Files
```
manifest.json      MV3 manifest, permissions
background.js      service worker: records every request per tab
collect.js         injected into the page on scan: scripts, iframes, forms, banner, policy links
trackers.js        domain → { company, category } list + known tracking cookie names
rules.js           pure: scan data → findings[] + verdict   (the "brain")
popup.html/.js     runs the scan, fetches policy text, renders the report with ui-sdk components
popup.css          styles for the (unstyled) ui-sdk components
package.json       @ui-sdk/web + esbuild; scripts: build, test
test/rules.test.mjs  node:assert test, fixture = the real lounge.ai scan
test/fixtures/lounge.json  that fixture
```

## Permissions (manifest)
- `webRequest` (observe only, no blocking), `cookies`, `scripting`, `activeTab`, `tabs`, `storage`
- `host_permissions: ["<all_urls>"]` (needed to see requests/cookies and fetch `/privacy`)

## How a scan works
1. **background.js** listens to `chrome.webRequest.onCompleted` for all tabs all the time.
   Per tabId it stores `{url, host, type, status}`; resets on a new `main_frame` navigation.
   Stored in `chrome.storage.session` (the service worker gets killed; memory alone would lose it).
2. User clicks the icon → **popup.js**:
   - gets the tab's request log from background
   - injects **collect.js** via `chrome.scripting.executeScript` → returns:
     script srcs, iframe srcs (+ hidden or not), form actions, cookie-banner detected?,
     links whose href/text match privacy|terms|cookie
   - `chrome.cookies.getAll({domain})` for the site and every contacted host → cookie names + domains
     (names only, never values)
   - `fetch()` the privacy + terms links (fallback `/privacy`, `/privacy-policy`, `/terms`),
     parse with `DOMParser`, **strip `<script>`/`<style>` before reading text**
     (lounge.ai returned tracker JS as "text" without this)
   - calls `rules.analyze(scan)` → renders findings
3. "Reload & rescan" button: requests that fired before the worker woke up are missed;
   reloading the tab captures everything from the first byte.

## The scan object (contract between collection and rules)
```js
{
  pageUrl, protocol,
  requests: [{ host, type }],           // deduped
  cookies:  [{ name, domain }],
  page: { scripts, iframes: [{src, hidden}], forms: [action], hasConsentBanner },
  policy: { url, text, status },        // text '' if missing
  terms:  { url, text, status }
}
```

## Rules (rules.js) — each returns 0..n findings `{level: ok|info|warn|bad, id, title, detail}`
| # | Check | Level |
|---|-------|-------|
| 1 | Page not HTTPS | bad |
| 2 | Third-party hosts contacted (count, grouped by company via trackers.js) | info |
| 3 | Ad/analytics trackers present (Google Ads, Meta Pixel, LinkedIn, TikTok, …) | warn |
| 4 | Session-replay tools (Hotjar, FullStory, Clarity, LogRocket, Smartlook) | bad |
| 5 | Tracking cookies set (`_ga`, `_gcl_au`, `_fbp`, `li_*`, `_ttp`, …) **and** no consent banner | warn |
| 6 | Tracker company not mentioned anywhere in the privacy policy (alias match: Meta = meta/facebook) | bad |
| 7 | No privacy policy found / 404 / empty | bad |
| 8 | Red-flag phrases: `draft`, `counsel to review`, `lorem ipsum`, `we may sell`, `sell your (personal )?(data|information)` not preceded by `not`/`never` | warn/bad |
| 9 | Green flags: `do not sell`, `delete your account`, `GDPR`, data-export | ok |
| 10 | Form posts to a different domain or over http | bad |
| 11 | Hidden third-party iframe | warn |
| 12 | Policy "last updated" older than 3 years | warn |

**Verdict** from counts: no bad/warn → "Looks clean"; trackers only → "Normal site, heavy tracking";
any undisclosed tracker / no policy / insecure form → "Be careful".
One-line summary built from a template, e.g.
"Loads 5 ad trackers before any consent; the privacy policy mentions none of them."

## trackers.js
Start hand-curated (~100 domains covering Google, Meta, LinkedIn, TikTok, X, Microsoft, Amazon,
Hotjar, Segment, Mixpanel, Cometly, HubSpot, Intercom, …) with `{company, category, aliases}`.
Lookup = walk up the hostname (`px.ads.linkedin.com` → `ads.linkedin.com` → `linkedin.com`).
Upgrade path: generate from DuckDuckGo Tracker Radar / Disconnect list
(both CC BY-NC-SA — fine for a personal/non-commercial project, check before selling).

## Test
`node --test test/` — runs `analyze()` on the lounge.ai fixture and asserts it finds:
Google Ads, Meta, LinkedIn, Cometly; no consent banner; those 4 not in the policy;
"draft" red flag; verdict = "Be careful".

## Phases
0. Repo skeleton + manifest; load unpacked in `chrome://extensions`, icon shows a popup.
1. background.js request log + collect.js + cookies → dump raw scan JSON in the popup.
2. trackers.js + rules.js + test with the lounge.ai fixture.
3. Popup report UI (verdict on top, findings grouped bad → warn → ok, raw data collapsible).
4. Hardening: client-rendered policy pages (fallback: open in background tab, read rendered text, close),
   partitioned cookies, more trackers.
Later: Option 2 — feed findings to Chrome's built-in Gemini Nano for a prose summary.

## Known limits (say so in the UI)
- Sees only what loads in your browser, not what the server does afterwards.
- Not a malware scanner (VirusTotal lookup could be an optional extra).
- Your own blockers (uBlock etc.) hide requests → fewer trackers reported.

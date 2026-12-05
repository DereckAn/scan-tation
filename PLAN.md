# scan-tation — Chrome extension (Option 1: rules only, no AI, no API key)

Click the toolbar icon on any site → get a plain-language report:
what the site loads, who tracks you, whether the privacy policy admits it, and a bottom line.
Everything runs locally. Nothing leaves the browser except fetching the site's own policy pages.

## Principles
- Manifest V3, Chrome only, plain JS (ES modules), no UI framework.
- Popup UI uses [ui-sdk](https://ui-sdk.dev/) Web Components (`@ui-sdk/web` + its peer `@ui-sdk/core`),
  both pinned to `0.1.0-beta.20`. They're the only npm dependencies besides `esbuild` (`0.28.2`), and only the popup is bundled
  (`npm run build` → `popup.bundle.js`). Everything else loads as-is.
- All judgment lives in one pure module (`rules.js`) so it can be tested with plain `node`.
- Data in, findings out. The popup only renders.

## Files
```
manifest.json      MV3 manifest, permissions
background.js      service worker: records every request per tab
collect.js         injected into the page on scan: scripts, iframes, forms, banner, policy links
scan.js            popup side: builds the scan object (request log, collect, cookies, policy text)
trackers.js        domain → { company, category } list + known tracking cookie names
trackers.generated.js  optional extra list from Disconnect (scripts/gen-trackers.mjs)
psl.js             trimmed public suffix list → registrable domain
rules.js           pure: scan data → findings[] + verdict   (the "brain")
popup.html/.js     runs the scan, renders the report with ui-sdk components
popup.css          styles for the (unstyled) ui-sdk components
package.json       @ui-sdk/web + @ui-sdk/core + esbuild, all exact; scripts: build, test
icons/             16/32/48/128 PNG
test/*.test.mjs    node:test + node:assert
test/fixtures/     lounge.json, cnn.json (real scans, Dec 5), clean.json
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
  policy: { url, text, status, source },  // text '' if missing; source fetched|rendered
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
`npm test` (`node --test`, picks up `test/*.test.mjs`) — runs `analyze()` on real scans
(ai.lounge.ai, edition.cnn.com, both Dec 5 2026) and a clean site. lounge.ai must find Google Ads,
Meta, LinkedIn, Cometly, none named in its policy, verdict "Be careful"; CNN must find its ad tech
and report its privacy landing page as "no policy" only.

## Phases
Tracked on the [scan-tation board](https://github.com/users/DereckAn/projects/8).

| Phase | Issue | Status |
|-------|-------|--------|
| 0. Repo skeleton + manifest; load unpacked, icon shows a popup with a ui-sdk button | #1 | ✅ Done (`d3b08a9`) |
| 1. background.js request log + collect.js + cookies → dump raw scan JSON in the popup | #2 (#3, #4, #5) | ✅ Done |
| 2. trackers.js + rules.js + test with the lounge.ai fixture | #6 (#7, #8, #9) | ✅ Done |
| 3. Popup report UI (verdict on top, findings grouped bad → warn → ok, raw data collapsible) | #10 | ✅ Done |
| 4. Hardening: client-rendered policy fallback, partitioned cookies, more trackers, PSL | #11 (#12–#15) | ✅ Done |
| 5. Fixes from real scans: policy reading, tracker coverage, rule fixes | #29 (#30–#32), #36, #38 | ✅ Done |
| Later: Option 2 — Chrome's built-in Gemini Nano for a prose summary | #16 | Backlog |

Workflow: one branch and one PR per issue; parent issues close with their last child's PR.

Notes:
- Fixtures are real "Copy scan JSON" exports. lounge.ai's policy no longer says "draft"; that
  rule is covered by a synthetic case.
- First real scans (Dec 5) worked end to end in Chrome. The landing-page follow and main-content
  reading (#30) were checked against the live pages, not yet through the extension itself.

## Known limits (say so in the UI)
- Sees only what loads in your browser, not what the server does afterwards.
- Not a malware scanner (VirusTotal lookup could be an optional extra).
- Your own blockers (Brave Shields, uBlock) stop requests before the extension sees them. Trackers
  whose scripts are on the page but never load are shown as blocked; a policy filled in by a blocked
  script shows as "couldn't be read".

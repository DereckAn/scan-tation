# Architecture

scan-tation is a Manifest V3 Chrome extension. It watches what a page loads, reads the page and
its privacy policy, and runs a fixed set of rules to produce a plain-language report.
No server, no AI, no API key. The popup UI is built from [ui-sdk](https://ui-sdk.dev/)
Web Components. See [PLAN.md](PLAN.md) for scope and phases.

## Components

```mermaid
flowchart LR
  subgraph Browser tab
    P[Web page]
    C[collect.js<br/>injected on scan]
  end
  subgraph Extension
    B[background.js<br/>service worker]
    S[(chrome.storage.session<br/>req:&lt;tabId&gt;)]
    U[popup.js]
    T[trackers.js]
    R[rules.js]
  end
  P -- network requests --> B
  B -- request log --> S
  U -- read log --> S
  U -- executeScript --> C
  C -- page facts --> U
  U -- chrome.cookies --> U
  U -- fetch /privacy /terms --> P
  U -- scan object --> R
  T --> R
  R -- findings + verdict --> U
```

| Component | Runs in | Job | Knows about |
|-----------|---------|-----|-------------|
| `background.js` | service worker, always | Log every completed request per tab | Chrome APIs only |
| `collect.js` | the page, only when a scan runs | Report scripts, iframes, forms, cookie banner, policy links | The DOM only |
| `scan.js` | popup, while open | Gather everything into one scan object | Chrome APIs, `psl.js` |
| `popup.js` | popup, while open | Run the scan, call rules, render with ui-sdk components | `scan.js`, `rules.js`, `@ui-sdk/web` |
| `trackers.js` | imported module | Map a hostname or cookie name to `{company, category, aliases}` | Nothing (pure data and lookups) |
| `rules.js` | imported module | Scan object → findings + verdict | `trackers.js` only (pure, no Chrome APIs) |

The key boundary: **only `rules.js` and `trackers.js` decide anything, and they never touch a
Chrome API.** That makes them testable with `node --test` and keeps the rest a thin shell.

## Scan sequence

```mermaid
sequenceDiagram
  actor User
  participant Pop as popup.js
  participant St as storage.session
  participant Pg as collect.js (page)
  participant Ck as chrome.cookies
  participant Site as site server
  participant R as rules.js

  User->>Pop: click icon
  Pop->>St: get req:<tabId>
  Pop->>Pg: executeScript(collect)
  Pg-->>Pop: {scripts, iframes, forms, hasConsentBanner, policyLinks}
  Pop->>Ck: getAll({domain}) for site + each host
  Ck-->>Pop: [{name, domain}]
  Pop->>Site: fetch privacy + terms URLs
  Site-->>Pop: HTML → strip script/style → text
  Pop->>R: analyze(scan)
  R-->>Pop: {verdict, summary, findings[]}
  Pop-->>User: report
```

## Request log (background.js)

- Listener: `chrome.webRequest.onCompleted` (and `onErrorOccurred`, so blocked/failed
  requests still count as "the page tried to contact X"), all URLs, observe-only.
- A `main_frame` request for a tab starts a fresh log for that tab.
- Source of truth is an in-memory `Map<tabId, Map<host, {type, count}>>`; after each event
  the tab's entry is written whole to `chrome.storage.session` under `req:<tabId>`.
  Writing the full entry (not read-modify-write) avoids races between rapid events.
- On worker start the map is lazily rehydrated from storage; the service worker is killed
  after ~30 s idle, so memory alone is not enough.
- `chrome.tabs.onRemoved` deletes the tab's key.
- Hosts are deduped; only `host` and resource `type` are kept. No full URLs, no query strings
  (they can contain personal data).

The popup reads `req:<tabId>` directly from `storage.session` (popups are a trusted context),
so no message passing between popup and worker is needed.

## Data contract

The scan object is the only thing `rules.js` sees. Anything new a rule needs gets added here first.

```js
/** @typedef {{
 *   pageUrl: string,
 *   protocol: 'https:' | 'http:' | string,
 *   requests: { host: string, type: string }[],
 *   cookies:  { name: string, domain: string }[],
 *   page: {
 *     scripts: string[],                       // external script srcs
 *     iframes: { src: string, hidden: boolean }[],
 *     forms: string[],                         // resolved form action URLs
 *     hasConsentBanner: boolean,
 *     policyLinks: { kind: 'privacy'|'terms'|'cookie', href: string }[],
 *     inlineDocs: { kind: 'privacy'|'terms', id: string }[],  // policy shown in an in-page modal
 *   },
 *   policy: { url: string|null, status: number|null, text: string, source?: 'inline'|'fetched'|'rendered' },
 *   terms:  { url: string|null, status: number|null, text: string },
 * }} Scan */

/** @typedef {{ level: 'ok'|'info'|'warn'|'bad', id: string, title: string, detail: string }} Finding */
/** @typedef {{ verdict: 'clean'|'tracking'|'careful', summary: string, findings: Finding[] }} Report */
```

`rules.analyze(scan) → Report`. Each rule is a function `(scan, ctx) → Finding[]`, listed in one
array; `ctx` holds precomputed lookups (trackers found, first-party domain) so rules don't redo them.

## Key decisions

| Decision | Why | Revisit when |
|----------|-----|--------------|
| Plain JS ES modules; only the popup is bundled | `@ui-sdk/web` imports `@ui-sdk/core` by bare name, which Chrome can't resolve, and MV3 forbids loading it from a CDN. `esbuild popup.js --bundle` fixes that; background, collect and rules stay unbundled | The code needs TypeScript-level safety |
| UI from `@ui-sdk/web` (Web Components), exact version pinned | Requested; accessible headless behaviors (tabs, accordion, tooltip, toast) without a framework | It's beta (first release Nov 12 2026, ~1 release/day): upgrade deliberately, never with `^` |
| Rules are pure functions | Testable in Node with a recorded fixture; no browser needed | Never; keep this boundary |
| Inject `collect.js` only on scan (not a permanent content script) | Zero cost on pages you never scan | We need data from before the user clicks |
| Request log is always on | Trackers fire on load; starting at click time would miss them | — |
| Hand-curated tracker list | Small, license-clean, readable | Coverage gaps hurt; generate from Tracker Radar / Disconnect |
| "First party" = registrable domain from a trimmed PSL (`psl.js`, ~130 suffixes) | No full-list dependency, covers `co.uk`, `com.mx`, `github.io` | A real site is misjudged; bundle the full PSL |
| Policy text from `fetch` + `DOMParser`; under 500 chars → read the rendered page in a background tab | Fast path opens no tabs; JS-rendered policies still work | — |
| Policy already in the page (a footer button opening a modal, e.g. Allbirds) is read first, `source: 'inline'` | Some sites have no policy page at all; the modal text is in the DOM | — |
| Optional generated tracker list (Disconnect) under the curated one | Coverage without losing curated names/aliases | Licence (CC BY-NC-SA) blocks a commercial release |

## Popup UI (ui-sdk)

Components are imported per entry so only what's used gets bundled, e.g.
`import '@ui-sdk/web/tabs'`. They're headless: `popup.css` does all the styling.

| Part of the report | ui-sdk component |
|--------------------|------------------|
| Findings / Trackers / Raw data views | `tabs` |
| Each finding's detail, collapsed by default | `accordion` |
| Raw scan JSON | `collapsible` + `scroll-area` |
| Copy JSON, Reload & rescan | `button` |
| "Copied" confirmation | `toast` |
| Why a tracker matters (hover on company name) | `tooltip` |

Build: `npm run build` → `esbuild popup.js --bundle --format=esm --outfile=popup.bundle.js`.
`popup.html` loads `popup.bundle.js`; the bundle is gitignored. Load the repo root unpacked as before.

## Privacy of the extension itself

- Nothing is sent anywhere except `fetch` requests to the scanned site's own policy and terms pages.
- Cookie **values** are never read into the scan; only names and domains.
- Request URLs are reduced to hostnames before storage.
- `storage.session` is in memory and cleared when the browser closes.

## Testing

- `test/rules.test.mjs` with `node:test` + `node:assert`, no framework.
- Fixtures are recorded scan objects (`test/fixtures/*.json`); the first is lounge.ai.
- The popup has a "Copy scan JSON" button so any real site can become a new fixture.
- Chrome-API code (`background.js`, `popup.js`, `collect.js`) is checked by loading the
  unpacked extension and scanning a known site; it's kept thin enough not to need unit tests.

## Layout

```
manifest.json
background.js
collect.js
scan.js            builds the scan object (Chrome APIs)
psl.js             trimmed public suffix list
popup.html
popup.js           source (imports @ui-sdk/web)
popup.bundle.js    built by `npm run build`, gitignored
popup.css
package.json       @ui-sdk/web + @ui-sdk/core + esbuild, all exact; scripts: build, test
trackers.js
trackers.generated.js   empty until `npm run gen:trackers`
rules.js
scripts/gen-trackers.mjs
icons/
test/
  rules.test.mjs
  gen-trackers.test.mjs
  fixtures/lounge.json, clean.json
PLAN.md
ARCHITECTURE.md
```

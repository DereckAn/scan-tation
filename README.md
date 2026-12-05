# scan-tation

A Chrome extension that scans the site you're on and tells you, in plain language,
who tracks you and whether the site's privacy policy admits it. Everything runs locally:
no AI, no API key, no server.

## Run it

```bash
npm install
npm run build
```

Then in Chrome: open `chrome://extensions`, turn on **Developer mode**,
click **Load unpacked**, and pick this folder. Pin the extension and click its icon.

Run `npm run build` again after changing `popup.js`, then click the reload icon on the
extension's card. Other files only need the reload.

To work on the popup UI without Chrome, serve the folder and open a recorded scan:
`python3 -m http.server 5173`, then `http://localhost:5173/popup.html?fixture=lounge`.

## Test

```bash
npm test
```

## Bigger tracker list

`trackers.js` is hand-curated. To add Disconnect's list on top, download
[`services.json`](https://github.com/disconnectme/disconnect-tracking-protection) and run:

```bash
npm run gen:trackers -- path/to/services.json
```

That writes `trackers.generated.js`; curated entries still win. **Licence:** Disconnect's list
(like DuckDuckGo's Tracker Radar) is CC BY-NC-SA 4.0: fine for personal, non-commercial use,
attribution required, and a build that ships it must use the same licence. Check before selling.

## Docs

- [PLAN.md](PLAN.md): scope, rules and phases
- [ARCHITECTURE.md](ARCHITECTURE.md): components, data flow and decisions

The popup UI uses [ui-sdk](https://ui-sdk.dev/) Web Components (`@ui-sdk/web`, pinned exact).

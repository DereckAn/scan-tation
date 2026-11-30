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

## Test

```bash
npm test
```

## Docs

- [PLAN.md](PLAN.md): scope, rules and phases
- [ARCHITECTURE.md](ARCHITECTURE.md): components, data flow and decisions

The popup UI uses [ui-sdk](https://ui-sdk.dev/) Web Components (`@ui-sdk/web`, pinned exact).

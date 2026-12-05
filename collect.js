// Injected into the page on scan via chrome.scripting.executeScript({files}).
// The value of the last expression is the result, so the whole file is one IIFE.
(() => {
  const abs = (u) => { try { return new URL(u, location.href).href; } catch { return null; } };

  const scripts = [...document.scripts].map((s) => s.src).filter(Boolean);

  const isHidden = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return cs.display === 'none' || cs.visibility === 'hidden' || el.hidden
      || r.width <= 1 || r.height <= 1
      || r.right < 0 || r.bottom < 0;
  };
  const iframes = [...document.querySelectorAll('iframe[src]')]
    .map((f) => ({ src: abs(f.getAttribute('src')), hidden: isHidden(f) }))
    .filter((f) => f.src?.startsWith('http'));

  const forms = [...document.forms].map((f) => abs(f.getAttribute('action') ?? '')).filter(Boolean);

  // Consent banner: a known CMP on the page, or a visible element that talks about cookies.
  const cmp = ['__tcfapi', '__cmp', 'OneTrust', 'OptanonWrapper', 'Cookiebot', 'CookieConsent', 'Didomi', 'UC_UI', 'klaro']
    .some((g) => g in window);
  const bannerSel = '[id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i],[id*=gdpr i],[class*=gdpr i],[aria-label*=cookie i]';
  const banner = [...document.querySelectorAll(bannerSel)]
    .some((el) => !isHidden(el) && /cookie|consent|gdpr/i.test(el.innerText ?? '') && el.querySelector('button,a,[role=button]'));
  const hasConsentBanner = cmp || banner;

  const policyLinks = [];
  for (const a of document.querySelectorAll('a[href]')) {
    const text = `${a.textContent} ${a.getAttribute('href')}`.toLowerCase();
    const kind = /privac|datenschutz|privacidad|confidentialit/.test(text) ? 'privacy'
      : /terms|conditions|\btos\b|términos/.test(text) ? 'terms'
      : /cookie/.test(text) ? 'cookie' : null;
    const href = abs(a.getAttribute('href'));
    if (kind && href?.startsWith('http') && !policyLinks.some((l) => l.href === href)) {
      policyLinks.push({ kind, href });
    }
  }

  // Some sites (Allbirds) have no policy page: the footer button opens a modal whose full text is
  // already in the DOM, e.g. <a aria-controls="modal-privacy-policy">Privacy policy</a> with no href.
  const inlineDocs = [];
  for (const el of document.querySelectorAll('[aria-controls], [data-target], [data-bs-target], a[href^="#"]')) {
    const label = el.textContent.toLowerCase();
    const kind = /privac/.test(label) ? 'privacy' : /terms|conditions/.test(label) ? 'terms' : null;
    const id = (el.getAttribute('aria-controls') || el.getAttribute('data-bs-target') || el.getAttribute('data-target')
      || el.getAttribute('href') || '').replace(/^#/, '');
    const target = kind && id && document.getElementById(id);
    if (!target || inlineDocs.some((d) => d.kind === kind)) continue;
    // Hidden modals have no layout, so innerText won't space blocks apart: pad a copy instead.
    const copy = target.cloneNode(true);
    copy.querySelectorAll('script, style, button').forEach((n) => n.remove());
    copy.querySelectorAll('*').forEach((n) => n.append(' '));
    const text = copy.textContent.replace(/\s+/g, ' ').trim().slice(0, 200_000);
    if (text.length >= 500) inlineDocs.push({ kind, id, text });
  }

  return { scripts, iframes, forms, hasConsentBanner, policyLinks, inlineDocs };
})();

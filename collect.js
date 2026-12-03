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

  return { scripts, iframes, forms, hasConsentBanner, policyLinks };
})();

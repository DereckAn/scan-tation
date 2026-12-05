// Trimmed Public Suffix List: multi-label suffixes common enough to matter.
// Anything not listed falls back to a one-label suffix (com, org, io, ...).
// ponytail: hand-picked subset; bundle the full PSL if real sites show wrong first-party calls.
const SUFFIXES = new Set(`
co.uk org.uk ac.uk gov.uk me.uk ltd.uk plc.uk net.uk sch.uk
com.au net.au org.au edu.au gov.au asn.au id.au
co.nz org.nz net.nz govt.nz ac.nz
co.jp ne.jp or.jp ac.jp go.jp
co.kr or.kr ac.kr go.kr
com.br net.br org.br gov.br
com.mx org.mx gob.mx edu.mx net.mx
com.ar org.ar gob.ar
com.co org.co gov.co
com.pe gob.pe
com.cn net.cn org.cn gov.cn edu.cn
com.hk org.hk edu.hk
com.tw org.tw edu.tw
com.sg edu.sg gov.sg
co.in net.in org.in gov.in ac.in
co.za org.za gov.za ac.za
com.tr org.tr gov.tr
co.il org.il ac.il
com.ua org.ua
com.my com.ph com.vn com.pk com.ng com.eg com.sa co.id or.id ac.id
github.io gitlab.io pages.dev workers.dev netlify.app vercel.app herokuapp.com
web.app firebaseapp.com azurewebsites.net cloudfront.net blogspot.com
wordpress.com wixsite.com squarespace.com myshopify.com glitch.me onrender.com fly.dev
`.trim().split(/\s+/));

/** px.ads.linkedin.com → linkedin.com; shop.example.co.uk → example.co.uk; me.github.io → me.github.io */
export function registrableDomain(host) {
  const labels = host.toLowerCase().replace(/\.$/, '').split('.');
  for (let i = 0; i < labels.length - 1; i++) {
    if (SUFFIXES.has(labels.slice(i + 1).join('.'))) return labels.slice(i).join('.');
  }
  return labels.slice(-2).join('.');
}

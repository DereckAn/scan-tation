import GENERATED from './trackers.generated.js';

// Hand-curated tracker list. Pure data + lookups, no Chrome APIs.
// Categories: ads, analytics, session-replay, social, marketing.
// aliases: words that count as "the policy mentions this company".

const COMPANIES = [
  // Plain "google" is not enough: policies say "sign in with Google" without disclosing ads or analytics.
  { company: 'Google Ads', category: 'ads', aliases: ['google ads', 'google adwords', 'google adsense', 'doubleclick', 'google marketing platform', 'google advertising'], domains: [
    'doubleclick.net', 'googleadservices.com', 'googlesyndication.com', 'googletagservices.com',
    'adservice.google.com', 'pagead2.googlesyndication.com', 'googleads.g.doubleclick.net', 'ads.google.com',
    'adtrafficquality.google', 'imasdk.googleapis.com'] },
  { company: 'Google Analytics', category: 'analytics', aliases: ['google analytics', 'google tag manager', 'google tag', 'google signals'], domains: [
    'google-analytics.com', 'analytics.google.com', 'googletagmanager.com', 'region1.google-analytics.com'] },
  { company: 'Meta', category: 'ads', aliases: ['meta', 'facebook', 'instagram'], domains: [
    'facebook.net', 'facebook.com', 'connect.facebook.net', 'fbcdn.net', 'instagram.com', 'fbsbx.com'] },
  { company: 'LinkedIn', category: 'ads', aliases: ['linkedin'], domains: [
    'linkedin.com', 'licdn.com', 'ads.linkedin.com', 'px.ads.linkedin.com', 'snap.licdn.com'] },
  { company: 'TikTok', category: 'ads', aliases: ['tiktok', 'bytedance'], domains: [
    'tiktok.com', 'analytics.tiktok.com', 'tiktokcdn.com', 'byteoversea.com', 'tiktokw.us'] },
  { company: 'X (Twitter)', category: 'ads', aliases: ['twitter', 'x corp'], domains: [
    'ads-twitter.com', 'static.ads-twitter.com', 'analytics.twitter.com', 't.co', 'twitter.com', 'x.com'] },
  { company: 'Microsoft Ads', category: 'ads', aliases: ['microsoft', 'bing'], domains: [
    'bat.bing.com', 'bing.com', 'msads.net'] },
  { company: 'Microsoft Clarity', category: 'session-replay', aliases: ['clarity', 'microsoft'], domains: [
    'clarity.ms'] },
  { company: 'Amazon Ads', category: 'ads', aliases: ['amazon'], domains: [
    'amazon-adsystem.com', 'assoc-amazon.com'] },
  { company: 'Pinterest', category: 'ads', aliases: ['pinterest'], domains: [
    'pinterest.com', 'pinimg.com', 'ct.pinterest.com'] },
  { company: 'Snap', category: 'ads', aliases: ['snapchat', 'snap inc'], domains: [
    'sc-static.net', 'snapchat.com', 'tr.snapchat.com'] },
  { company: 'Reddit', category: 'ads', aliases: ['reddit'], domains: [
    'redditstatic.com', 'alb.reddit.com', 'reddit.com'] },
  { company: 'Criteo', category: 'ads', aliases: ['criteo'], domains: ['criteo.com', 'criteo.net'] },
  { company: 'Taboola', category: 'ads', aliases: ['taboola'], domains: ['taboola.com'] },
  { company: 'Outbrain', category: 'ads', aliases: ['outbrain'], domains: ['outbrain.com'] },
  { company: 'The Trade Desk', category: 'ads', aliases: ['trade desk'], domains: ['adsrvr.org'] },
  { company: 'AppNexus (Xandr)', category: 'ads', aliases: ['xandr', 'appnexus'], domains: ['adnxs.com'] },
  { company: 'Quantcast', category: 'ads', aliases: ['quantcast'], domains: ['quantserve.com', 'quantcount.com'] },
  { company: 'AdRoll', category: 'ads', aliases: ['adroll'], domains: ['adroll.com'] },
  { company: 'Yahoo', category: 'ads', aliases: ['yahoo'], domains: ['ads.yahoo.com', 'analytics.yahoo.com', 'pbs.yahoo.com', 'yimg.com'] },
  { company: 'Cometly', category: 'marketing', aliases: ['cometly'], domains: ['cometly.com', 'cometlytrack.com'] },
  { company: 'Hotjar', category: 'session-replay', aliases: ['hotjar'], domains: ['hotjar.com', 'hotjar.io'] },
  { company: 'FullStory', category: 'session-replay', aliases: ['fullstory'], domains: ['fullstory.com'] },
  { company: 'LogRocket', category: 'session-replay', aliases: ['logrocket'], domains: ['logrocket.io', 'lr-ingest.io', 'lr-in.com'] },
  { company: 'Smartlook', category: 'session-replay', aliases: ['smartlook'], domains: ['smartlook.com', 'smartlook.cloud'] },
  { company: 'Mouseflow', category: 'session-replay', aliases: ['mouseflow'], domains: ['mouseflow.com'] },
  { company: 'Lucky Orange', category: 'session-replay', aliases: ['lucky orange'], domains: ['luckyorange.com', 'luckyorange.net'] },
  { company: 'Inspectlet', category: 'session-replay', aliases: ['inspectlet'], domains: ['inspectlet.com'] },
  { company: 'Segment', category: 'analytics', aliases: ['segment', 'twilio'], domains: ['segment.com', 'segment.io', 'cdn.segment.com'] },
  { company: 'Mixpanel', category: 'analytics', aliases: ['mixpanel'], domains: ['mixpanel.com', 'mxpnl.com'] },
  { company: 'Amplitude', category: 'analytics', aliases: ['amplitude'], domains: ['amplitude.com'] },
  { company: 'Heap', category: 'analytics', aliases: ['heap'], domains: ['heap.io', 'heapanalytics.com'] },
  { company: 'PostHog', category: 'analytics', aliases: ['posthog'], domains: ['posthog.com', 'i.posthog.com'] },
  { company: 'Adobe', category: 'analytics', aliases: ['adobe', 'omniture'], domains: ['omtrdc.net', 'demdex.net', '2o7.net', 'everesttech.net'] },
  { company: 'Matomo', category: 'analytics', aliases: ['matomo', 'piwik'], domains: ['matomo.cloud'] },
  { company: 'Plausible', category: 'analytics', aliases: ['plausible'], domains: ['plausible.io'] },
  { company: 'Yandex', category: 'analytics', aliases: ['yandex'], domains: ['mc.yandex.ru', 'yandex.ru'] },
  { company: 'New Relic', category: 'analytics', aliases: ['new relic'], domains: ['nr-data.net', 'newrelic.com'] },
  { company: 'Sentry', category: 'analytics', aliases: ['sentry'], domains: ['sentry.io', 'sentry-cdn.com'] },
  { company: 'Datadog', category: 'analytics', aliases: ['datadog'], domains: ['browser-intake-datadoghq.com', 'datadoghq.com'] },
  { company: 'Optimizely', category: 'analytics', aliases: ['optimizely'], domains: ['optimizely.com'] },
  { company: 'VWO', category: 'analytics', aliases: ['vwo', 'wingify'], domains: ['visualwebsiteoptimizer.com', 'wingify.com'] },
  { company: 'Chartbeat', category: 'analytics', aliases: ['chartbeat'], domains: ['chartbeat.com', 'chartbeat.net'] },
  { company: 'comScore', category: 'analytics', aliases: ['comscore'], domains: ['scorecardresearch.com'] },
  { company: 'HubSpot', category: 'marketing', aliases: ['hubspot'], domains: [
    'hubspot.com', 'hs-scripts.com', 'hs-analytics.net', 'hsforms.net', 'hs-banner.com', 'hscollectedforms.net', 'hsadspixel.net'] },
  { company: 'Intercom', category: 'marketing', aliases: ['intercom'], domains: ['intercom.io', 'intercomcdn.com', 'intercomassets.com'] },
  { company: 'Drift', category: 'marketing', aliases: ['drift', 'salesloft'], domains: ['drift.com', 'driftt.com'] },
  { company: 'Marketo', category: 'marketing', aliases: ['marketo', 'adobe'], domains: ['marketo.net', 'mktoresp.com'] },
  { company: 'Salesforce', category: 'marketing', aliases: ['salesforce', 'pardot'], domains: ['pardot.com', 'exacttarget.com', 'krxd.net'] },
  { company: 'Klaviyo', category: 'marketing', aliases: ['klaviyo'], domains: ['klaviyo.com'] },
  { company: 'Mailchimp', category: 'marketing', aliases: ['mailchimp', 'intuit'], domains: ['chimpstatic.com', 'list-manage.com'] },
  { company: 'Zendesk', category: 'marketing', aliases: ['zendesk'], domains: ['zdassets.com', 'zendesk.com'] },
  { company: 'Crisp', category: 'marketing', aliases: ['crisp'], domains: ['crisp.chat'] },
  { company: 'Tawk.to', category: 'marketing', aliases: ['tawk'], domains: ['tawk.to'] },
  { company: 'Clearbit', category: 'marketing', aliases: ['clearbit'], domains: ['clearbit.com', 'clearbitscripts.com'] },
  { company: '6sense', category: 'marketing', aliases: ['6sense'], domains: ['6sc.co', '6sense.com'] },
  { company: 'ZoomInfo', category: 'marketing', aliases: ['zoominfo'], domains: ['zoominfo.com', 'ws.zoominfo.com'] },
  { company: 'Hyros', category: 'marketing', aliases: ['hyros'], domains: ['hyros.com'] },
  { company: 'Triple Whale', category: 'marketing', aliases: ['triple whale'], domains: ['triplewhale.com'] },
  { company: 'Rewardful', category: 'marketing', aliases: ['rewardful'], domains: ['rewardful.com', 'getrewardful.com'] },
  { company: 'Calendly', category: 'marketing', aliases: ['calendly'], domains: ['calendly.com'] },
  { company: 'YouTube', category: 'social', aliases: ['youtube'], domains: ['youtube.com', 'youtube-nocookie.com', 'ytimg.com'] },
  { company: 'Vimeo', category: 'social', aliases: ['vimeo'], domains: ['vimeo.com', 'vimeocdn.com'] },
  { company: 'AddThis', category: 'social', aliases: ['addthis'], domains: ['addthis.com'] },
  { company: 'ShareThis', category: 'social', aliases: ['sharethis'], domains: ['sharethis.com'] },
  // Ad tech seen on news sites (edition.cnn.com, Dec 2026).
  { company: 'Permutive', category: 'ads', aliases: ['permutive'], domains: ['permutive.app', 'permutive.com'] },
  { company: 'Magnite (Rubicon)', category: 'ads', aliases: ['magnite', 'rubicon', 'spotx'], domains: ['rubiconproject.com', 'magnite.com', 'spotxchange.com'] },
  { company: 'Integral Ad Science', category: 'ads', aliases: ['integral ad science', 'ias'], domains: ['adsafeprotected.com', 'iasds01.com'] },
  { company: 'Bombora', category: 'marketing', aliases: ['bombora'], domains: ['ml314.com'] },
  { company: 'Piano', category: 'analytics', aliases: ['piano', 'cxense', 'tinypass'], domains: ['piano.io', 'tinypass.com', 'cxense.com'] },
  { company: 'FreeWheel', category: 'ads', aliases: ['freewheel'], domains: ['stickyadstv.com', 'fwmrm.net'] },
  { company: 'Zeta Global', category: 'marketing', aliases: ['zeta'], domains: ['rezync.com', 'zetaglobal.net', 'rfihub.com'] },
  { company: 'Blockthrough', category: 'ads', aliases: ['blockthrough'], domains: ['btloader.com', 'ad-delivery.net'] },
  { company: 'Index Exchange', category: 'ads', aliases: ['index exchange'], domains: ['casalemedia.com', 'indexww.com'] },
  { company: 'PubMatic', category: 'ads', aliases: ['pubmatic'], domains: ['pubmatic.com'] },
  { company: 'OpenX', category: 'ads', aliases: ['openx'], domains: ['openx.net'] },
  { company: 'Lotame', category: 'ads', aliases: ['lotame'], domains: ['crwdcntrl.net'] },
  { company: 'LiveRamp', category: 'ads', aliases: ['liveramp'], domains: ['rlcdn.com', 'liveramp.com', 'pippio.com'] },
  { company: 'ID5', category: 'ads', aliases: ['id5'], domains: ['id5-sync.com', 'id5-tech.io', 'eu-1-id5-sync.com'] },
  // More ad tech from a full Chrome scan of edition.cnn.com (Dec 2026).
  { company: '33Across', category: 'ads', aliases: ['33across'], domains: ['33across.com', 'tynt.com'] },
  { company: 'TripleLift', category: 'ads', aliases: ['triplelift'], domains: ['3lift.com', 'triplelift.com'] },
  { company: 'Adform', category: 'ads', aliases: ['adform'], domains: ['adform.net'] },
  { company: 'GumGum', category: 'ads', aliases: ['gumgum'], domains: ['gumgum.com'] },
  { company: 'Sharethrough', category: 'ads', aliases: ['sharethrough'], domains: ['sharethrough.com'] },
  { company: 'Teads', category: 'ads', aliases: ['teads'], domains: ['teads.tv'] },
  { company: 'Yieldmo', category: 'ads', aliases: ['yieldmo'], domains: ['yieldmo.com'] },
  { company: 'Smaato', category: 'ads', aliases: ['smaato'], domains: ['smaato.net'] },
  { company: 'Sovrn', category: 'ads', aliases: ['sovrn'], domains: ['lijit.com', 'sovrn.com'] },
  { company: 'Seedtag', category: 'ads', aliases: ['seedtag'], domains: ['seedtag.com'] },
  { company: 'Unruly', category: 'ads', aliases: ['unruly'], domains: ['unrulymedia.com'] },
  { company: 'OneTag', category: 'ads', aliases: ['onetag'], domains: ['onetag-sys.com'] },
  { company: 'MobileFuse', category: 'ads', aliases: ['mobilefuse'], domains: ['mobilefuse.com'] },
  { company: 'Ozone Project', category: 'ads', aliases: ['ozone project'], domains: ['the-ozone-project.com'] },
  { company: 'Minute Media', category: 'ads', aliases: ['minute media', 'minutemedia'], domains: ['minutemedia-prebid.com'] },
  { company: 'Equativ (Smart AdServer)', category: 'ads', aliases: ['equativ', 'smart adserver'], domains: ['smartadserver.com'] },
  { company: 'Nexxen (Amobee)', category: 'ads', aliases: ['nexxen', 'amobee'], domains: ['a-mo.net', 'amobee.com'] },
  { company: 'AdaptMX', category: 'ads', aliases: ['adaptmx'], domains: ['amxrtb.com', 'a-mx.com', 'amx1.net'] },
  { company: 'Flashtalking', category: 'ads', aliases: ['flashtalking'], domains: ['flashtalking.com'] },
  { company: 'Connatix', category: 'ads', aliases: ['connatix'], domains: ['connatix.com'] },
  { company: 'Cadent', category: 'ads', aliases: ['cadent'], domains: ['cadent.com'] },
  { company: 'Kueez', category: 'ads', aliases: ['kueez'], domains: ['kueezrtb.com'] },
  { company: 'Rich Audience', category: 'ads', aliases: ['rich audience'], domains: ['richaudience.com'] },
  { company: 'Adition', category: 'ads', aliases: ['adition'], domains: ['adition.com'] },
  { company: 'Brightline', category: 'ads', aliases: ['brightline'], domains: ['brightline.tv'] },
  { company: 'LoopMe', category: 'ads', aliases: ['loopme'], domains: ['loopme.me'] },
  { company: 'Basis (SiteScout)', category: 'ads', aliases: ['sitescout', 'basis technologies'], domains: ['sitescout.com'] },
  { company: 'Xaxis', category: 'ads', aliases: ['xaxis', 'groupm'], domains: ['mookie1.com'] },
  { company: 'MediaGo', category: 'ads', aliases: ['mediago'], domains: ['mediago.io', 'mediagotechnology.com'] },
  { company: 'Crimtan', category: 'ads', aliases: ['crimtan'], domains: ['ctnsnet.com'] },
  { company: 'AdGear (Samsung Ads)', category: 'ads', aliases: ['adgear', 'samsung ads'], domains: ['adgrx.com'] },
  { company: 'IQM', category: 'ads', aliases: ['iqm'], domains: ['iqm.com'] },
  { company: 'Start.io', category: 'ads', aliases: ['start.io', 'startapp'], domains: ['startappnetwork.com'] },
  { company: 'Opera Ads', category: 'ads', aliases: ['opera ads'], domains: ['adx.opera.com'] },
  { company: 'Storygize', category: 'ads', aliases: ['storygize'], domains: ['storygize.net'] },
  { company: 'LiveIntent', category: 'ads', aliases: ['liveintent'], domains: ['liadm.com', 'liveintent.com'] },
  { company: 'Neustar (TransUnion)', category: 'ads', aliases: ['neustar', 'transunion'], domains: ['agkn.com'] },
  { company: 'Tapad', category: 'ads', aliases: ['tapad'], domains: ['tapad.com'] },
  { company: 'MediaMath', category: 'ads', aliases: ['mediamath'], domains: ['mathtag.com'] },
  // Shopify-store tools (allbirds.com, Dec 2026). "impact" alone is too common a word to be an alias.
  { company: 'Attentive', category: 'marketing', aliases: ['attentive'], domains: ['attn.tv', 'attentivemobile.com'] },
  { company: 'Impact', category: 'marketing', aliases: ['impact.com', 'impact radius', 'impact tech'], domains: ['pxf.io', 'impactcdn.com', 'impact.com', 'sjv.io', 'ojrq.net'] },
  { company: 'Elevar', category: 'marketing', aliases: ['elevar'], domains: ['getelevar.com'] },
  { company: 'Shopify', category: 'analytics', aliases: ['shopify'], domains: ['shop.app', 'shopifysvc.com'] },
  { company: 'Wunderkind', category: 'marketing', aliases: ['wunderkind', 'bounce exchange', 'bouncex'], domains: ['bounceexchange.com', 'bouncex.net', 'wknd.ai'] },
  { company: 'Wayfair', category: 'marketing', aliases: ['wayfair'], domains: ['t.wayfair.com'] },
  { company: 'Nielsen', category: 'analytics', aliases: ['nielsen'], domains: ['imrworldwide.com', 'nielsen.com'] },
  { company: 'Cloudflare Web Analytics', category: 'analytics', aliases: ['cloudflare'], domains: ['cloudflareinsights.com'] },
  { company: 'Disqus', category: 'social', aliases: ['disqus'], domains: ['disqus.com', 'disquscdn.com'] },
];

/** Known tracking cookie names. A trailing * matches any suffix. */
const COOKIES = {
  '_ga': 'Google Analytics', '_ga_*': 'Google Analytics', '_gid': 'Google Analytics', '_gat*': 'Google Analytics',
  '_gcl_au': 'Google Ads', '_gcl_aw': 'Google Ads', 'IDE': 'Google Ads', 'test_cookie': 'Google Ads', 'NID': 'Google Ads',
  '_fbp': 'Meta', '_fbc': 'Meta', 'fr': 'Meta',
  'li_*': 'LinkedIn', 'lidc': 'LinkedIn', 'bcookie': 'LinkedIn', 'UserMatchHistory': 'LinkedIn', 'AnalyticsSyncHistory': 'LinkedIn',
  '_ttp': 'TikTok', 'ttwid': 'TikTok',
  'personalization_id': 'X (Twitter)', 'muc_ads': 'X (Twitter)',
  '_uetsid': 'Microsoft Ads', '_uetvid': 'Microsoft Ads', 'MUID': 'Microsoft Ads',
  '_clck': 'Microsoft Clarity', '_clsk': 'Microsoft Clarity',
  '_hjSession*': 'Hotjar', '_hjid': 'Hotjar', '_hj*': 'Hotjar',
  '_pin_unauth': 'Pinterest', '_pinterest_ct_ua': 'Pinterest',
  '_scid': 'Snap', '_rdt_uuid': 'Reddit',
  'hubspotutk': 'HubSpot', '__hstc': 'HubSpot', '__hssc': 'HubSpot', '__hssrc': 'HubSpot',
  'intercom-*': 'Intercom', 'ajs_anonymous_id': 'Segment', 'ajs_user_id': 'Segment',
  'mp_*': 'Mixpanel', 'amp_*': 'Amplitude', 'ph_*': 'PostHog',
  'comet_*': 'Cometly', '_mkto_trk': 'Marketo', '_fs_*': 'FullStory', 'fs_uid': 'FullStory',
  'ar_debug': 'Google Ads', '__Secure-3PSID': 'Google Ads',
  // Shopify-store tools (allbirds.com, Dec 2026).
  '_tt_enable_cookie': 'TikTok', 'ttcsid*': 'TikTok', 'CLID': 'Microsoft Clarity',
  '__attentive_*': 'Attentive', '_attn_*': 'Attentive', '__attn_*': 'Attentive',
  'IR_*': 'Impact', 'irld': 'Impact',
  '_shopify_analytics': 'Shopify', '_shopify_marketing': 'Shopify', '_shopify_y': 'Shopify', '_shopify_s': 'Shopify',
};

const index = (list) => new Map(list.flatMap(({ domains, ...info }) => domains.map((d) => [d, info])));
// Curated is searched at every level first, so it wins even over a more specific generated domain.
const CURATED = index(COMPANIES);
const LISTS = [CURATED, index(GENERATED)];
const BY_COMPANY = new Map([...GENERATED, ...COMPANIES].map(({ domains, ...info }) => [info.company, info]));

/** px.ads.linkedin.com → ads.linkedin.com → linkedin.com. Returns {company, category, aliases} or null. */
export function lookupHost(host) {
  const labels = host.toLowerCase().replace(/\.$/, '').split('.');
  for (const map of LISTS) {
    for (let i = 0; i < labels.length - 1; i++) {
      const hit = map.get(labels.slice(i).join('.'));
      if (hit) return hit;
    }
  }
  return null;
}

/** Tracker from a script URL: the gtag loader serves Analytics (G-…) and Ads (AW-…) from one host. */
export function lookupScript(src) {
  if (/googletagmanager\.com\/gtag\/js\?(.*&)?id=(AW|DC)-/i.test(src)) return BY_COMPANY.get('Google Ads');
  try { return lookupHost(new URL(src).hostname); } catch { return null; }
}

/** Company for a tracking cookie name, or null. */
export function lookupCookie(name) {
  if (COOKIES[name]) return COOKIES[name];
  for (const [pattern, company] of Object.entries(COOKIES)) {
    if (pattern.endsWith('*') && name.startsWith(pattern.slice(0, -1))) return company;
  }
  return null;
}

export function company(name) {
  return BY_COMPANY.get(name) ?? null;
}

export const CATEGORY_WHY = {
  ads: 'Builds an ad profile of you across sites.',
  analytics: 'Measures what you do on this site.',
  'session-replay': 'Records your clicks, scrolling and typing to replay later.',
  social: 'Lets a social network see you visited, even without clicking.',
  marketing: 'Ties your visit to a sales or marketing profile.',
};

import type { SeoRoute } from '../routes'

/**
 * Company pages: the comparison hub and one page per competitor, the changelog and roadmap
 * (rendered from CHANGELOG.md and docs/ROADMAP.md), privacy and about. They are ordinary SEO
 * routes (prerendered, in the sitemap, with canonical, hreflang and an OG card) rendered by
 * src/seo/SitePage.tsx. The compare hub, privacy and about pages exist in English, Bengali and
 * Hindi; the others are English only.
 */
export type SitePageId = 'compare' | 'vs' | 'changelog' | 'roadmap' | 'privacy' | 'about'

const UPDATED = '2026-12-04'

export const SITE_ROUTES: SeoRoute[] = [
  {
    id: 'compare',
    path: 'compare/',
    locale: 'en',
    group: 'compare',
    kind: 'site',
    title: 'Dcaption AI vs Submagic, OpusClip, CapCut & VEED: 2026 Comparison',
    description:
      'Compare Dcaption AI with Submagic, OpusClip, CapCut and VEED: prices as of Dec 2026, free-plan limits, privacy and features. Free forever, private, open source.',
    name: 'Compare caption tools',
    ogTitle: 'Dcaption AI vs the paid caption tools',
    ogImage: 'compare.png',
    ogAlt: 'Dcaption AI compared with Submagic, OpusClip, CapCut and VEED',
    updated: UPDATED,
  },
  {
    id: 'compare-bn',
    path: 'bn/compare/',
    locale: 'bn',
    group: 'compare',
    kind: 'site',
    title: 'Dcaption AI বনাম Submagic, OpusClip, CapCut ও VEED: তুলনা',
    description:
      'Dcaption AI-এর সঙ্গে Submagic, OpusClip, CapCut ও VEED-এর তুলনা: ডিসেম্বর ২০২৬-এর দাম, ফ্রি প্ল্যানের সীমা, প্রাইভেসি ও ফিচার। চিরকাল ফ্রি, প্রাইভেট, ওপেন সোর্স।',
    name: 'ক্যাপশন টুলের তুলনা',
    ogTitle: 'Dcaption AI বনাম পেইড ক্যাপশন টুল',
    ogImage: 'compare-bn.png',
    ogAlt: 'Submagic, OpusClip, CapCut ও VEED-এর সঙ্গে Dcaption AI-এর তুলনা',
    updated: UPDATED,
  },
  {
    id: 'compare-hi',
    path: 'hi/compare/',
    locale: 'hi',
    group: 'compare',
    kind: 'site',
    title: 'Dcaption AI बनाम Submagic, OpusClip, CapCut और VEED: तुलना',
    description:
      'Dcaption AI की Submagic, OpusClip, CapCut और VEED से तुलना: दिसंबर 2026 की क़ीमतें, फ़्री प्लान की सीमाएँ, प्राइवेसी और फ़ीचर। हमेशा मुफ़्त, प्राइवेट, ओपन सोर्स।',
    name: 'कैप्शन टूल की तुलना',
    ogTitle: 'Dcaption AI बनाम पेड कैप्शन टूल',
    ogImage: 'compare-hi.png',
    ogAlt: 'Submagic, OpusClip, CapCut और VEED से Dcaption AI की तुलना',
    updated: UPDATED,
  },
  {
    id: 'vs-submagic',
    path: 'vs/submagic/',
    locale: 'en',
    group: 'vs-submagic',
    kind: 'site',
    title: 'Dcaption AI vs Submagic: Feature-by-Feature Comparison (Dec 2026)',
    description:
      'Dcaption AI vs Submagic side by side: price, video limits, caption styles, silence cutting, export quality and privacy. Submagic prices as of Dec 2026, with sources.',
    name: 'Dcaption AI vs Submagic',
    ogTitle: 'Dcaption AI vs Submagic, feature by feature',
    ogImage: 'vs-submagic.png',
    ogAlt: 'Dcaption AI vs Submagic: $0 and on-device against a paid cloud plan',
    updated: UPDATED,
  },
  {
    id: 'vs-opusclip',
    path: 'vs/opusclip/',
    locale: 'en',
    group: 'vs-opusclip',
    kind: 'site',
    title: 'Dcaption AI vs OpusClip: AI Clips, Captions & Price (Dec 2026)',
    description:
      'Dcaption AI vs OpusClip side by side: AI clip finding, virality scores, credits, watermarks, aspect ratios and privacy. OpusClip prices as of Dec 2026, with sources.',
    name: 'Dcaption AI vs OpusClip',
    ogTitle: 'Dcaption AI vs OpusClip, feature by feature',
    ogImage: 'vs-opusclip.png',
    ogAlt: 'Dcaption AI vs OpusClip: on-device AI clips with no credits',
    updated: UPDATED,
  },
  {
    id: 'vs-capcut',
    path: 'vs/capcut/',
    locale: 'en',
    group: 'vs-capcut',
    kind: 'site',
    title: 'Dcaption AI vs CapCut: Free Auto Captions Compared (Dec 2026)',
    description:
      'Dcaption AI vs CapCut for auto captions: what CapCut puts behind Pro, price as of Dec 2026, privacy, subtitle files and open source. Honest, sourced comparison.',
    name: 'Dcaption AI vs CapCut',
    ogTitle: 'Dcaption AI vs CapCut for auto captions',
    ogImage: 'vs-capcut.png',
    ogAlt: 'Dcaption AI vs CapCut: free auto captions without a Pro plan',
    updated: UPDATED,
  },
  {
    id: 'vs-veed',
    path: 'vs/veed/',
    locale: 'en',
    group: 'vs-veed',
    kind: 'site',
    title: 'Dcaption AI vs VEED: Subtitles, Watermarks & Price (Dec 2026)',
    description:
      'Dcaption AI vs VEED side by side: auto-subtitle minutes, 720p watermarked free exports, subtitle downloads, privacy and price as of Dec 2026, from VEED’s own pages.',
    name: 'Dcaption AI vs VEED',
    ogTitle: 'Dcaption AI vs VEED, feature by feature',
    ogImage: 'vs-veed.png',
    ogAlt: 'Dcaption AI vs VEED: no watermark and no subtitle minutes',
    updated: UPDATED,
  },
  {
    id: 'changelog',
    path: 'changelog/',
    locale: 'en',
    group: 'changelog',
    kind: 'site',
    title: 'Changelog: What’s New in Dcaption AI',
    description:
      'Every Dcaption AI release and what changed: new caption styles, AI features, audio tools, exports and fixes. Rendered from CHANGELOG.md in the open-source repository.',
    name: 'Changelog',
    ogTitle: 'What’s new in Dcaption AI',
    ogImage: 'changelog.png',
    ogAlt: 'Dcaption AI changelog: every release and what changed',
    updated: UPDATED,
  },
  {
    id: 'roadmap',
    path: 'roadmap/',
    locale: 'en',
    group: 'roadmap',
    kind: 'site',
    title: 'Roadmap: What Dcaption AI Is Building Next',
    description:
      'What is being built next in Dcaption AI, how items are ranked, what has shipped and what is out of scope. Rendered from docs/ROADMAP.md, open to contributions.',
    name: 'Roadmap',
    ogTitle: 'What Dcaption AI is building next',
    ogImage: 'roadmap.png',
    ogAlt: 'Dcaption AI roadmap: next up, shipped and non-goals',
    updated: UPDATED,
  },
  {
    id: 'privacy',
    path: 'privacy/',
    locale: 'en',
    group: 'privacy',
    kind: 'site',
    title: 'Privacy: Your Video Never Leaves Your Device | Dcaption AI',
    description:
      'Dcaption AI uploads nothing: no account, no cookies, no analytics. What runs where, what the browser downloads, what it stores locally and how to delete it.',
    name: 'Privacy',
    ogTitle: 'Privacy: nothing is uploaded, ever',
    ogImage: 'privacy.png',
    ogAlt: 'Dcaption AI privacy: 0 bytes of your video uploaded',
    updated: UPDATED,
  },
  {
    id: 'privacy-bn',
    path: 'bn/privacy/',
    locale: 'bn',
    group: 'privacy',
    kind: 'site',
    title: 'প্রাইভেসি: আপনার ভিডিও আপনার ডিভাইসেই থাকে | Dcaption AI',
    description:
      'Dcaption AI কিছুই আপলোড করে না: অ্যাকাউন্ট, কুকি বা অ্যানালিটিক্স নেই। কী কোথায় চলে, ব্রাউজার কী ডাউনলোড করে, কী লোকালি রাখে আর কীভাবে মুছবেন।',
    name: 'প্রাইভেসি',
    ogTitle: 'প্রাইভেসি: কিছুই আপলোড হয় না',
    ogImage: 'privacy-bn.png',
    ogAlt: 'Dcaption AI প্রাইভেসি: আপনার ভিডিওর ০ বাইট আপলোড হয়',
    updated: UPDATED,
  },
  {
    id: 'privacy-hi',
    path: 'hi/privacy/',
    locale: 'hi',
    group: 'privacy',
    kind: 'site',
    title: 'प्राइवेसी: आपका वीडियो आपके डिवाइस पर ही रहता है | Dcaption AI',
    description:
      'Dcaption AI कुछ भी अपलोड नहीं करता: न अकाउंट, न कुकी, न एनालिटिक्स। क्या कहाँ चलता है, ब्राउज़र क्या डाउनलोड करता है, क्या लोकल रखता है और उसे कैसे मिटाएँ।',
    name: 'प्राइवेसी',
    ogTitle: 'प्राइवेसी: कुछ भी अपलोड नहीं होता',
    ogImage: 'privacy-hi.png',
    ogAlt: 'Dcaption AI प्राइवेसी: आपके वीडियो का 0 बाइट अपलोड होता है',
    updated: UPDATED,
  },
  {
    id: 'about',
    path: 'about/',
    locale: 'en',
    group: 'about',
    kind: 'site',
    title: 'About Dcaption AI: Built in the Open from West Bengal',
    description:
      'Dcaption AI is a free, open-source caption editor built by Aniruddha Adak in West Bengal, India. Why it exists, how it stays free, and how to contribute.',
    name: 'About',
    ogTitle: 'About Dcaption AI',
    ogImage: 'about.png',
    ogAlt: 'About Dcaption AI: open source, built in West Bengal',
    updated: UPDATED,
  },
  {
    id: 'about-bn',
    path: 'bn/about/',
    locale: 'bn',
    group: 'about',
    kind: 'site',
    title: 'Dcaption AI সম্পর্কে: পশ্চিমবঙ্গ থেকে, সবার জন্য খোলা',
    description:
      'Dcaption AI একটি ফ্রি, ওপেন-সোর্স ক্যাপশন এডিটর, পশ্চিমবঙ্গের অনিরুদ্ধ আদকের তৈরি। কেন এটা বানানো, কীভাবে ফ্রি থাকে আর কীভাবে অবদান রাখবেন।',
    name: 'আমাদের কথা',
    ogTitle: 'Dcaption AI সম্পর্কে',
    ogImage: 'about-bn.png',
    ogAlt: 'Dcaption AI সম্পর্কে: ওপেন সোর্স, পশ্চিমবঙ্গে তৈরি',
    updated: UPDATED,
  },
  {
    id: 'about-hi',
    path: 'hi/about/',
    locale: 'hi',
    group: 'about',
    kind: 'site',
    title: 'Dcaption AI के बारे में: पश्चिम बंगाल से, सबके लिए खुला',
    description:
      'Dcaption AI एक मुफ़्त, ओपन-सोर्स कैप्शन एडिटर है, जिसे पश्चिम बंगाल के अनिरुद्ध आदक ने बनाया। यह क्यों बना, मुफ़्त कैसे रहता है और योगदान कैसे दें।',
    name: 'हमारे बारे में',
    ogTitle: 'Dcaption AI के बारे में',
    ogImage: 'about-hi.png',
    ogAlt: 'Dcaption AI के बारे में: ओपन सोर्स, पश्चिम बंगाल में बना',
    updated: UPDATED,
  },
]

/** Which page layout a site route uses: its id without the locale suffix ('vs-*' share one). */
export function sitePageOf(id: string): SitePageId {
  const base = id.replace(/-(bn|hi)$/, '')
  if (base.startsWith('vs-')) return 'vs'
  return base as SitePageId
}

/** The page a site route sits under in the breadcrumb (vs pages sit under the compare hub). */
export function parentOf(id: string): string | null {
  return id.startsWith('vs-') ? 'compare' : null
}

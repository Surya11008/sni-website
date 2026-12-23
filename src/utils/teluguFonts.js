/**
 * Complete catalog of 43 Telugu fonts for User Account Settings.
 * Default (#1): Sree Krushnadevaraya (applied automatically for users who haven't chosen another font).
 *
 * Uses CSS `unicode-range` (U+0C00-0C7F + Telugu combining marks) so English text stays crisp
 * in `Inter` while ALL Telugu words site-wide (past, present, and future) render in the chosen font + style.
 */

export const STORAGE_KEY_FONT = 'sni_telugu_font_id';
export const STORAGE_KEY_STYLE = 'sni_telugu_font_style';
const STYLE_ELEMENT_ID = 'sni-global-telugu-font';
const TELUGU_UNICODE_RANGE =
  'U+0951-0952, U+0964-0965, U+0B83, U+0C00-0C7F, U+1CD5-1CD6, U+1CD8, U+1CDA, U+1CF2, U+200C-200D, U+25CC';

const STYLE_PRESETS = {
  regularItalicBold: [
    { id: 'regular', label: 'Regular', weight: 400, style: 'normal' },
    { id: 'italic', label: 'Italic', weight: 400, style: 'italic' },
    { id: 'bold', label: 'Bold', weight: 700, style: 'normal' },
    { id: 'bold-italic', label: 'Bold Italic', weight: 700, style: 'italic' },
  ],
  thinFamily: [
    { id: 'thin', label: 'Thin', weight: 100, style: 'normal' },
    { id: 'thin-italic', label: 'Thin Italic', weight: 100, style: 'italic' },
    { id: 'light', label: 'Light', weight: 300, style: 'normal' },
    { id: 'regular', label: 'Regular', weight: 400, style: 'normal' },
    { id: 'italic', label: 'Italic', weight: 400, style: 'italic' },
    { id: 'bold', label: 'Bold', weight: 700, style: 'normal' },
    { id: 'bold-italic', label: 'Bold Italic', weight: 700, style: 'italic' },
  ],
  notoFull: [
    { id: 'thin', label: 'Thin', weight: 100, style: 'normal' },
    { id: 'extralight', label: 'ExtraLight', weight: 200, style: 'normal' },
    { id: 'light', label: 'Light', weight: 300, style: 'normal' },
    { id: 'regular', label: 'Regular', weight: 400, style: 'normal' },
    { id: 'italic', label: 'Italic', weight: 400, style: 'italic' },
    { id: 'medium', label: 'Medium', weight: 500, style: 'normal' },
    { id: 'semibold', label: 'SemiBold', weight: 600, style: 'normal' },
    { id: 'bold', label: 'Bold', weight: 700, style: 'normal' },
    { id: 'bold-italic', label: 'Bold Italic', weight: 700, style: 'italic' },
    { id: 'extrabold', label: 'ExtraBold', weight: 800, style: 'normal' },
    { id: 'black', label: 'Black', weight: 900, style: 'normal' },
  ],
  chathura: [
    { id: 'thin', label: 'Thin', weight: 100, style: 'normal' },
    { id: 'light', label: 'Light', weight: 300, style: 'normal' },
    { id: 'regular', label: 'Regular', weight: 400, style: 'normal' },
    { id: 'italic', label: 'Italic', weight: 400, style: 'italic' },
    { id: 'bold', label: 'Bold', weight: 700, style: 'normal' },
    { id: 'extrabold', label: 'ExtraBold', weight: 800, style: 'normal' },
  ],
};

// Exact ordered list requested by the user (1..43)
export const TELUGU_FONTS_CATALOG = [
  {
    id: 'sree-krushnadevaraya',
    number: 1,
    name: 'Sree Krushnadevaraya',
    googleFamily: 'Sree Krushnadevaraya',
    cssFamily: 'Sree Krushnadevaraya',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'ramabhadhra',
    number: 2,
    name: 'Ramabhadhra',
    googleFamily: 'Ramabhadra',
    cssFamily: 'Ramabhadra',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'dhurjati',
    number: 3,
    name: 'Dhurjati',
    googleFamily: 'Dhurjati',
    cssFamily: 'Dhurjati',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'gidugu',
    number: 4,
    name: 'Gidugu',
    googleFamily: 'Gidugu',
    cssFamily: 'Gidugu',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'gurajada',
    number: 5,
    name: 'Gurajada',
    googleFamily: 'Gurajada',
    cssFamily: 'Gurajada',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'lakki-reddy',
    number: 6,
    name: 'Lakki reddy',
    googleFamily: 'Lakki Reddy',
    cssFamily: 'Lakki Reddy',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'mandali',
    number: 7,
    name: 'Mandali',
    googleFamily: 'Mandali',
    cssFamily: 'Mandali',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'ntr',
    number: 8,
    name: 'NTR',
    googleFamily: 'NTR',
    cssFamily: 'NTR',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'potti-sreeramulu',
    number: 9,
    name: 'Potti Sreeramulu',
    googleFamily: null,
    cssFamily: 'Potti Sreeramulu',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'purushothama',
    number: 10,
    name: 'Purushothama',
    googleFamily: null,
    cssFamily: 'Purushothama',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'ramaneeyawin',
    number: 11,
    name: 'Ramaneeyawin',
    googleFamily: null,
    cssFamily: 'RamaneeyaWin',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'ramaraja',
    number: 12,
    name: 'Ramaraja',
    googleFamily: 'Ramaraja',
    cssFamily: 'Ramaraja',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'ravi-prakash',
    number: 13,
    name: 'Ravi Prakash',
    googleFamily: 'Ravi Prakash',
    cssFamily: 'Ravi Prakash',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'suravaram',
    number: 14,
    name: 'Suravaram',
    googleFamily: 'Suravaram',
    cssFamily: 'Suravaram',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'syamala-ramana',
    number: 15,
    name: 'Syamala Ramana',
    googleFamily: null,
    cssFamily: 'Syamala Ramana',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'timmana',
    number: 16,
    name: 'Timmana',
    googleFamily: 'Timmana',
    cssFamily: 'Timmana',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'chathura-thin',
    number: 17,
    name: 'Chathura Thin',
    googleFamily: 'Chathura:wght@100;300;400;700;800',
    cssFamily: 'Chathura',
    google: true,
    styles: STYLE_PRESETS.chathura,
  },
  {
    id: 'annamayya',
    number: 18,
    name: 'Annamayya',
    googleFamily: null,
    cssFamily: 'Annamayya',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'nandakam',
    number: 19,
    name: 'Nandakam',
    googleFamily: null,
    cssFamily: 'Nandakam',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'noto-sans',
    number: 20,
    name: 'Noto Sans',
    googleFamily: 'Noto Sans Telugu:wght@100..900',
    cssFamily: 'Noto Sans Telugu',
    google: true,
    styles: STYLE_PRESETS.notoFull,
  },
  {
    id: 'ponnala',
    number: 21,
    name: 'Ponnala',
    googleFamily: 'Ponnala',
    cssFamily: 'Ponnala',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'mallanna',
    number: 22,
    name: 'Mallanna',
    googleFamily: 'Mallanna',
    cssFamily: 'Mallanna',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'lohit',
    number: 23,
    name: 'Lohit',
    googleFamily: null,
    cssFamily: 'Lohit Telugu',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'kanaka-durga',
    number: 24,
    name: 'Kanaka Durga',
    googleFamily: null,
    cssFamily: 'Kanaka Durga',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'jims',
    number: 25,
    name: 'Jims',
    googleFamily: null,
    cssFamily: 'Jims',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'nandini',
    number: 26,
    name: 'Nandini',
    googleFamily: null,
    cssFamily: 'Nandini',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'nats',
    number: 27,
    name: 'NATS',
    googleFamily: null,
    cssFamily: 'NATS',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'peddana',
    number: 28,
    name: 'Peddana',
    googleFamily: 'Peddana',
    cssFamily: 'Peddana',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'pothana',
    number: 29,
    name: 'Pothana',
    googleFamily: null,
    cssFamily: 'Pothana2000',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'tenaliramakrishna',
    number: 30,
    name: 'Tenaliramakrishna',
    googleFamily: 'Tenali Ramakrishna',
    cssFamily: 'Tenali Ramakrishna',
    google: true,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'tikkana',
    number: 31,
    name: 'Tikkana',
    googleFamily: null,
    cssFamily: 'Tikkana',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'pvnr',
    number: 32,
    name: 'Pvnr',
    googleFamily: null,
    cssFamily: 'PVNR',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'seelaveerraju',
    number: 33,
    name: 'seelaveerraju',
    googleFamily: null,
    cssFamily: 'Seelaveerraju',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'spbalasubrahmanyam',
    number: 34,
    name: 'Spbalasubrahmanyam',
    googleFamily: null,
    cssFamily: 'SPBalasubrahmanyam',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'subhadra',
    number: 35,
    name: 'Subhadra',
    googleFamily: null,
    cssFamily: 'Subhadra',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'goutami',
    number: 36,
    name: 'Goutami',
    googleFamily: null,
    cssFamily: 'Gautami',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'gist-tlot-golkonda',
    number: 37,
    name: 'Gist Tlot Golkonda',
    googleFamily: null,
    cssFamily: 'GIST-TLOTGolkonda',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'gist-tlot-athreya',
    number: 38,
    name: 'Gist Tlot Athreya',
    googleFamily: null,
    cssFamily: 'GIST-TLOTAthreya',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'gist-tlot-vennela',
    number: 39,
    name: 'Gist Tlot Vennela',
    googleFamily: null,
    cssFamily: 'GIST-TLOTVennela',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'gist-tlot-sitara',
    number: 40,
    name: 'Gist Tlot Sitara',
    googleFamily: null,
    cssFamily: 'GIST-TLOTSitara',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'vajram',
    number: 41,
    name: 'Vajram',
    googleFamily: null,
    cssFamily: 'Vajram',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'suguna',
    number: 42,
    name: 'Suguna',
    googleFamily: null,
    cssFamily: 'Suguna',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
  {
    id: 'vemanaz',
    number: 43,
    name: 'Vemanaz',
    googleFamily: null,
    cssFamily: 'Vemana2000',
    google: false,
    styles: STYLE_PRESETS.regularItalicBold,
  },
];

export const DEFAULT_TELUGU_FONT_ID = 'sree-krushnadevaraya';
export const DEFAULT_TELUGU_STYLE_ID = 'regular';

const loadedFontLinks = new Set();

export function getTeluguFontById(id) {
  return (
    TELUGU_FONTS_CATALOG.find((f) => f.id === id) ||
    TELUGU_FONTS_CATALOG[0]
  );
}

export function getTeluguStyleOption(font, styleId) {
  const styles = font?.styles || STYLE_PRESETS.regularItalicBold;
  return styles.find((s) => s.id === styleId) || styles[0];
}

export function getSavedTeluguFontPref() {
  try {
    const fontId = localStorage.getItem(STORAGE_KEY_FONT) || DEFAULT_TELUGU_FONT_ID;
    const styleId = localStorage.getItem(STORAGE_KEY_STYLE) || DEFAULT_TELUGU_STYLE_ID;
    const font = getTeluguFontById(fontId);
    const style = getTeluguStyleOption(font, styleId);
    return { fontId: font.id, styleId: style.id };
  } catch {
    return { fontId: DEFAULT_TELUGU_FONT_ID, styleId: DEFAULT_TELUGU_STYLE_ID };
  }
}

export function loadTeluguGoogleFont(font) {
  if (!font?.google || !font?.googleFamily || typeof document === 'undefined') return;
  const familyKey = font.googleFamily.replace(/\s+/g, '+');
  if (loadedFontLinks.has(familyKey)) return;
  loadedFontLinks.add(familyKey);

  const linkId = `sni-gf-${font.id}`;
  if (document.getElementById(linkId)) return;

  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${familyKey}&display=swap`;
  document.head.appendChild(link);
}

export function preloadAllGoogleTeluguFonts() {
  TELUGU_FONTS_CATALOG.forEach((font) => {
    if (font.google) loadTeluguGoogleFont(font);
  });
}

// Fetch the Telugu woff2 URL from Google Fonts so unicode-range overrides work cleanly
// for ALL Telugu words (even inside elements with explicit inline font-family from Firestore).
const fontUrlCache = new Map();

async function resolveTeluguWoff2Url(font) {
  if (!font?.google || !font?.googleFamily) return null;
  if (fontUrlCache.has(font.id)) return fontUrlCache.get(font.id);

  try {
    const familyQuery = font.googleFamily.replace(/\s+/g, '+');
    const res = await fetch(`https://fonts.googleapis.com/css2?family=${familyQuery}&display=swap`);
    if (!res.ok) return null;
    const cssText = await res.text();
    // Pick the telugu @font-face block (or fallback to first woff2)
    const teluguBlockMatch = cssText.match(/\/\*\s*telugu\s*\*\/[\s\S]*?src:\s*url\(([^)]+\.woff2)\)/i);
    const anyMatch = cssText.match(/src:\s*url\(([^)]+\.woff2)\)/i);
    const url = teluguBlockMatch?.[1] || anyMatch?.[1] || null;
    if (url) fontUrlCache.set(font.id, url);
    return url;
  } catch {
    return null;
  }
}

function writeGlobalTeluguStyle(font, styleObj, woff2Url = null) {
  if (typeof document === 'undefined') return;
  let styleEl = document.getElementById(STYLE_ELEMENT_ID);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ELEMENT_ID;
    document.head.appendChild(styleEl);
  }

  const familyName = font.cssFamily;
  const weight = styleObj?.weight || 400;
  const fontStyle = styleObj?.style || 'normal';

  const overrideFaces = woff2Url
    ? `
@font-face {
  font-family: 'SNI-Telugu-Active';
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url(${woff2Url}) format('woff2');
  unicode-range: ${TELUGU_UNICODE_RANGE};
}
@font-face {
  font-family: 'NTR';
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url(${woff2Url}) format('woff2');
  unicode-range: ${TELUGU_UNICODE_RANGE};
}
@font-face {
  font-family: 'Noto Sans Telugu';
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url(${woff2Url}) format('woff2');
  unicode-range: ${TELUGU_UNICODE_RANGE};
}
@font-face {
  font-family: 'Sri Krishnadevaraya';
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url(${woff2Url}) format('woff2');
  unicode-range: ${TELUGU_UNICODE_RANGE};
}
@font-face {
  font-family: 'SNI-NTR-Telugu';
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url(${woff2Url}) format('woff2');
  unicode-range: ${TELUGU_UNICODE_RANGE};
}
`
    : `
@font-face {
  font-family: 'SNI-Telugu-Active';
  font-style: normal;
  font-weight: 100 900;
  src: local('${familyName}');
  unicode-range: ${TELUGU_UNICODE_RANGE};
}
`;

  styleEl.textContent = `
${overrideFaces}
:root {
  --font-telugu-active: 'SNI-Telugu-Active', '${familyName}', 'NTR', sans-serif;
  --font-telugu-weight: ${weight};
  --font-telugu-style: ${fontStyle};
  --font-sans: 'Inter', 'SNI-Telugu-Active', '${familyName}', 'NTR', system-ui, -apple-system, sans-serif;
  --font-serif: ui-serif, Georgia, Cambria, 'Times New Roman', Times, 'SNI-Telugu-Active', '${familyName}', 'NTR', serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', 'SNI-Telugu-Active', '${familyName}', 'NTR', monospace;
}
body {
  font-family: 'Inter', 'SNI-Telugu-Active', '${familyName}', 'NTR', system-ui, -apple-system, sans-serif;
}
.font-krishna, .font-telugu {
  font-family: 'SNI-Telugu-Active', '${familyName}', 'Inter', sans-serif;
  font-weight: ${weight};
  font-style: ${fontStyle};
}
html[data-sni-telugu-style="italic"] .rich-html-content,
html[data-sni-telugu-style="italic"] .font-telugu,
html[data-sni-telugu-style="italic"] .font-krishna {
  font-style: italic;
}
html[data-sni-telugu-weight="700"] .rich-html-content,
html[data-sni-telugu-weight="800"] .rich-html-content,
html[data-sni-telugu-weight="900"] .rich-html-content {
  font-weight: ${weight};
}
html[data-sni-telugu-weight="100"] .rich-html-content,
html[data-sni-telugu-weight="200"] .rich-html-content,
html[data-sni-telugu-weight="300"] .rich-html-content {
  font-weight: ${weight};
}
`;

  document.documentElement.setAttribute('data-sni-telugu-font', font.id);
  document.documentElement.setAttribute('data-sni-telugu-weight', String(weight));
  document.documentElement.setAttribute('data-sni-telugu-style', fontStyle);
}

export async function applyGlobalTeluguFont(fontId, styleId = DEFAULT_TELUGU_STYLE_ID, persist = true) {
  const font = getTeluguFontById(fontId);
  const styleObj = getTeluguStyleOption(font, styleId);

  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY_FONT, font.id);
      localStorage.setItem(STORAGE_KEY_STYLE, styleObj.id);
    } catch {
      // ignore storage errors
    }
  }

  loadTeluguGoogleFont(font);
  // Apply immediately with best-effort family/local fallback
  writeGlobalTeluguStyle(font, styleObj, fontUrlCache.get(font.id) || null);

  // Then fetch exact Telugu woff2 URL from Google Fonts so unicode-range override applies everywhere
  if (font.google && !fontUrlCache.has(font.id)) {
    const woff2Url = await resolveTeluguWoff2Url(font);
    if (woff2Url) {
      writeGlobalTeluguStyle(font, styleObj, woff2Url);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('sni-telugu-font-changed', {
        detail: { fontId: font.id, styleId: styleObj.id, font, style: styleObj },
      })
    );
  }

  return { font, style: styleObj };
}

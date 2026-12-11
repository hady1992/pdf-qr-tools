// Fonts the editor draws with on screen AND embeds in the exported PDF.
// Using the same files in both places keeps the download identical to what the user saw.
// All fonts are SIL Open Font License (bundled from @fontsource).

const files = import.meta.glob(
  [
    "../node_modules/@fontsource/{arimo,tinos,cousine}/files/*-latin{,-ext}-{400,700}-{normal,italic}.woff",
    "../node_modules/@fontsource/{cairo,noto-naskh-arabic}/files/*-{latin,latin-ext,arabic}-{400,700}-normal.woff",
  ],
  { query: "?url", import: "default", eager: true },
);

const RANGES = {
  latin: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  "latin-ext": "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
  arabic: "U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC",
};
const SUBSET_ORDER = ["latin", "latin-ext", "arabic"];

// `arabic` names the family used for Arabic letters when the chosen family has none.
export const EDITOR_FONTS = [
  { key: "cairo", label: "Cairo", pkg: "cairo", css: "PS Cairo", arabic: "cairo" },
  { key: "naskh", label: "Noto Naskh Arabic", pkg: "noto-naskh-arabic", css: "PS Naskh", arabic: "naskh" },
  { key: "arimo", label: "Arimo (Arial)", pkg: "arimo", css: "PS Arimo", arabic: "cairo" },
  { key: "tinos", label: "Tinos (Times)", pkg: "tinos", css: "PS Tinos", arabic: "naskh" },
  { key: "cousine", label: "Cousine (Courier)", pkg: "cousine", css: "PS Cousine", arabic: "cairo" },
];
const BY_KEY = Object.fromEntries(EDITOR_FONTS.map((font) => [font.key, font]));
const BY_CSS = Object.fromEntries(EDITOR_FONTS.map((font) => [font.css, font]));

export function parseUnicodeRange(value) {
  return value.split(",").map((part) => {
    const [start, end] = part.trim().replace(/^U\+/i, "").split("-");
    return [parseInt(start, 16), parseInt(end || start, 16)];
  });
}

const FACES = Object.entries(files).flatMap(([path, url]) => {
  const match = path.match(/files\/(.+)-(latin-ext|latin|arabic)-(400|700)-(normal|italic)\.woff$/);
  const family = match && EDITOR_FONTS.find((font) => font.pkg === match[1]);
  if (!family) return [];
  return [{ family: family.key, css: family.css, subset: match[2], weight: Number(match[3]), style: match[4], url, range: RANGES[match[2]], ranges: parseUnicodeRange(RANGES[match[2]]) }];
});

export function fontFamilyStack(key) {
  const font = BY_KEY[key] || BY_KEY.arimo;
  const names = [...new Set([font.css, BY_KEY[font.arabic].css, BY_KEY.arimo.css])];
  return names.map((name) => `"${name}"`).join(", ");
}

/** Maps a Fabric fontFamily value (a stack, or an older plain name) to a font key. */
export function fontKeyFromFamily(value = "") {
  const first = String(value).split(",")[0].replace(/["']/g, "").trim();
  if (BY_CSS[first]) return BY_CSS[first].key;
  if (BY_KEY[first]) return first;
  if (/times|georgia|serif/i.test(first)) return "tinos";
  if (/courier|mono/i.test(first)) return "cousine";
  return "arimo";
}

let registered = false;
export function registerEditorFonts() {
  if (registered || typeof FontFace === "undefined") return;
  registered = true;
  for (const face of FACES) {
    document.fonts.add(new FontFace(face.css, `url(${face.url}) format("woff")`, { weight: String(face.weight), style: face.style, unicodeRange: face.range }));
  }
}

/** Loads the faces a piece of text needs, so measuring and drawing use the real font. */
export function loadEditorFont(fontFamily, { weight = "normal", style = "normal", text = "A" } = {}) {
  registerEditorFonts();
  return document.fonts.load(`${style} ${weight} 16px ${fontFamily}`, text || "A").catch(() => []);
}

function nearestWeight(weight) {
  const numeric = weight === "bold" ? 700 : weight === "normal" || weight === undefined ? 400 : Number(weight) || 400;
  return numeric >= 600 ? 700 : 400;
}

/**
 * The ordered list of faces used for a text object, the same order the browser
 * uses for the CSS stack: chosen family, its Arabic partner, then Arimo.
 */
export function faceChain(key, weight, style) {
  const font = BY_KEY[key] || BY_KEY.arimo;
  const families = [...new Set([font.key, font.arabic, "arimo"])];
  const wantWeight = nearestWeight(weight);
  const wantStyle = style === "italic" || style === "oblique" ? "italic" : "normal";
  return families.flatMap((family) => {
    const faces = FACES.filter((face) => face.family === family);
    const styleFaces = faces.some((face) => face.style === wantStyle) ? faces.filter((face) => face.style === wantStyle) : faces.filter((face) => face.style === "normal");
    const weightFaces = styleFaces.some((face) => face.weight === wantWeight) ? styleFaces.filter((face) => face.weight === wantWeight) : styleFaces.filter((face) => face.weight === 400);
    return weightFaces.sort((a, b) => SUBSET_ORDER.indexOf(a.subset) - SUBSET_ORDER.indexOf(b.subset));
  });
}

export function faceCovers(face, codePoint) {
  return face.ranges.some(([start, end]) => codePoint >= start && codePoint <= end);
}

export function hasArabic(text) {
  return /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/.test(text);
}

// Orders one line of mixed Arabic/Latin text for drawing left to right in a PDF.
import bidiFactory from "bidi-js";

let bidi;

// Characters fontkit treats as Arabic script. When a string contains one, fontkit lays it
// out right-to-left and reverses the glyphs itself. Arabic-Indic digits count, while the
// Arabic comma, semicolon, question mark and tatweel are shared ("Common") characters.
const ARABIC_SCRIPT = /[؀-؋؍-ؚ؝؞ؠ-ؿف-ۿݐ-ݿࡰ-ࣿﭐ-﷿ﹰ-ﻼ]/;

/** True when fontkit will reverse this string while shaping it. */
export function fontkitReverses(text) {
  return ARABIC_SCRIPT.test(text);
}

/**
 * Splits a line into runs in visual (left-to-right) order, each with one font face.
 * `text` of every run is what to hand to fontkit: for strings fontkit reverses
 * (Arabic words, Arabic-Indic numbers) that is the reverse of the visual order, so
 * after fontkit's own reversal the glyphs land in the right place and Arabic letters
 * are shaped in their natural (logical) order.
 */
export function visualRuns(text, baseDirection, pickFace) {
  bidi ||= bidiFactory();
  const levels = bidi.getEmbeddingLevels(text, baseDirection);
  const order = Array.from({ length: text.length }, (_, i) => i);
  for (const [start, end] of bidi.getReorderSegments(text, levels)) {
    const slice = order.slice(start, end + 1).reverse();
    order.splice(start, slice.length, ...slice);
  }
  const mirrored = bidi.getMirroredCharactersMap(text, levels.levels);
  const runs = [];
  for (const index of order) {
    const code = text.charCodeAt(index);
    if (code >= 0xdc00 && code <= 0xdfff) continue; // low surrogate: drawn with its pair
    const rtl = Boolean(levels.levels[index] & 1);
    const point = text.codePointAt(index);
    const char = (rtl && mirrored.get(index)) || String.fromCodePoint(point);
    const face = pickFace(point);
    const last = runs.at(-1);
    if (last && last.face === face && last.rtl === rtl) last.chars.push(char);
    else runs.push({ face, rtl, chars: [char] });
  }
  return runs.map(({ face, rtl, chars }) => {
    const visual = chars.join("");
    return { face, rtl, visual, text: fontkitReverses(visual) ? [...chars].reverse().join("") : visual };
  });
}

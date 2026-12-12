// Removes text that the user replaced in the editor from the page's content stream,
// so the old words are gone from the file instead of only being painted over.
// Conservative: an operation is removed only when it lies inside a replaced area and
// removing it cannot shift any other text. Everything else is left as it was.
import { PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFRef, StandardFontEmbedder, StandardFonts, decodePDFRawStream } from "pdf-lib";

const WHITESPACE = new Set([0, 9, 10, 12, 13, 32]);
const DELIMITERS = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);
const IDENTITY = [1, 0, 0, 1, 0, 0];

function multiply(m, n) {
  return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
}
function apply(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }

/** Splits a content stream into operations: { op, args, start, end } with byte offsets. */
export function parseContent(bytes) {
  const ops = [];
  let args = [];
  let argsStart = -1;
  let i = 0;
  const stack = [];
  const pushValue = (value, start) => {
    if (stack.length) stack.at(-1).push(value);
    else { if (argsStart < 0) argsStart = start; args.push(value); }
  };
  while (i < bytes.length) {
    const c = bytes[i];
    if (WHITESPACE.has(c)) { i++; continue; }
    const start = i;
    if (c === 37) { while (i < bytes.length && bytes[i] !== 10 && bytes[i] !== 13) i++; continue; }
    if (c === 40) { // literal string
      const out = [];
      let depth = 1; i++;
      while (i < bytes.length && depth) {
        let b = bytes[i++];
        if (b === 92) {
          const e = bytes[i++];
          const map = { 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 };
          if (map[e] !== undefined) out.push(map[e]);
          else if (e >= 48 && e <= 55) {
            let v = e - 48;
            for (let k = 0; k < 2 && bytes[i] >= 48 && bytes[i] <= 55; k++) v = v * 8 + bytes[i++] - 48;
            out.push(v & 255);
          } else if (e === 13) { if (bytes[i] === 10) i++; }
          else if (e !== 10) out.push(e);
          continue;
        }
        if (b === 40) depth++;
        if (b === 41 && --depth === 0) break;
        out.push(b);
      }
      pushValue({ string: Uint8Array.from(out) }, start);
      continue;
    }
    if (c === 60 && bytes[i + 1] === 60) { stack.push([]); stack.at(-1).dict = true; if (stack.length === 1 && argsStart < 0) argsStart = start; i += 2; continue; }
    if (c === 62 && bytes[i + 1] === 62) { const value = stack.pop() || []; i += 2; pushValue({ dict: value }, start); continue; }
    if (c === 60) { // hex string
      let hex = ""; i++;
      while (i < bytes.length && bytes[i] !== 62) { if (!WHITESPACE.has(bytes[i])) hex += String.fromCharCode(bytes[i]); i++; }
      i++;
      if (hex.length % 2) hex += "0";
      pushValue({ string: Uint8Array.from(hex.match(/../g) || [], (h) => parseInt(h, 16)) }, start);
      continue;
    }
    if (c === 91) { if (!stack.length && argsStart < 0) argsStart = start; stack.push([]); i++; continue; }
    if (c === 93) { const value = stack.pop() || []; i++; pushValue(value, start); continue; }
    if (c === 47) { i++; while (i < bytes.length && !WHITESPACE.has(bytes[i]) && !DELIMITERS.has(bytes[i])) i++; pushValue({ name: String.fromCharCode(...bytes.subarray(start + 1, i)) }, start); continue; }
    while (i < bytes.length && !WHITESPACE.has(bytes[i]) && !DELIMITERS.has(bytes[i])) i++;
    if (i === start) { i++; continue; } // stray delimiter
    const token = String.fromCharCode(...bytes.subarray(start, i));
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(token)) { pushValue(Number(token), start); continue; }
    if (token === "true" || token === "false" || token === "null") { pushValue(token, start); continue; }
    if (stack.length) { stack.length = 0; } // malformed: drop unfinished arrays
    if (token === "BI") { // inline image: skip its binary data up to EI
      let j = i;
      while (j < bytes.length - 2 && !(bytes[j] === 73 && bytes[j + 1] === 68 && WHITESPACE.has(bytes[j + 2]))) j++;
      j += 3;
      while (j < bytes.length - 2 && !(WHITESPACE.has(bytes[j - 1]) && bytes[j] === 69 && bytes[j + 1] === 73 && (j + 2 >= bytes.length || WHITESPACE.has(bytes[j + 2]) || DELIMITERS.has(bytes[j + 2])))) j++;
      i = j + 2;
      ops.push({ op: "BI", args: [], start: argsStart < 0 ? start : argsStart, end: i });
    } else {
      ops.push({ op: token, args, start: argsStart < 0 ? start : argsStart, end: i });
    }
    args = []; argsStart = -1;
  }
  return ops;
}

function lookup(doc, value) { return value instanceof PDFRef ? doc.context.lookup(value) : value; }
function numbers(doc, array) { return array instanceof PDFArray ? array.asArray().map((v) => lookup(doc, v)).map((v) => (v instanceof PDFNumber ? v.asNumber() : 0)) : null; }

/** Glyph widths for a font resource, in 1/1000 text units; `known` is false when widths must be guessed. */
function fontMetrics(doc, fontDict) {
  const fallback = { twoByte: false, known: false, width: () => 500 };
  if (!(fontDict instanceof PDFDict)) return fallback;
  const subtype = fontDict.get(PDFName.of("Subtype"))?.toString();
  if (subtype === "/Type0") {
    const encoding = lookup(doc, fontDict.get(PDFName.of("Encoding")))?.toString();
    const descendant = lookup(doc, numbersOrArray(doc, fontDict.get(PDFName.of("DescendantFonts")))?.[0]);
    if (!(descendant instanceof PDFDict) || !/Identity-[HV]/.test(encoding || "")) return { ...fallback, twoByte: true };
    const dw = lookup(doc, descendant.get(PDFName.of("DW")));
    const defaultWidth = dw instanceof PDFNumber ? dw.asNumber() : 1000;
    const widths = new Map();
    const w = lookup(doc, descendant.get(PDFName.of("W")));
    if (w instanceof PDFArray) {
      const items = w.asArray().map((v) => lookup(doc, v));
      for (let k = 0; k < items.length;) {
        const first = items[k] instanceof PDFNumber ? items[k].asNumber() : 0;
        if (items[k + 1] instanceof PDFArray) { numbers(doc, items[k + 1]).forEach((value, n) => widths.set(first + n, value)); k += 2; }
        else { const last = items[k + 1]?.asNumber?.() ?? first; const value = items[k + 2]?.asNumber?.() ?? defaultWidth; for (let cid = first; cid <= last; cid++) widths.set(cid, value); k += 3; }
      }
    }
    return { twoByte: true, known: true, width: (code) => widths.get(code) ?? defaultWidth };
  }
  const widths = numbers(doc, lookup(doc, fontDict.get(PDFName.of("Widths"))));
  const firstChar = lookup(doc, fontDict.get(PDFName.of("FirstChar")));
  if (!widths || !(firstChar instanceof PDFNumber)) return standardFontMetrics(fontDict.get(PDFName.of("BaseFont"))?.toString()) || fallback;
  const first = firstChar.asNumber();
  const descriptor = lookup(doc, fontDict.get(PDFName.of("FontDescriptor")));
  const missing = descriptor instanceof PDFDict ? lookup(doc, descriptor.get(PDFName.of("MissingWidth")))?.asNumber?.() ?? 0 : 0;
  return { twoByte: false, known: true, width: (code) => widths[code - first] ?? missing };
}
// The 14 standard fonts may leave out their width table; their widths are fixed by the PDF standard.
const STANDARD_ALIASES = { Arial: "Helvetica", ArialMT: "Helvetica", "Arial-BoldMT": "Helvetica-Bold", "Arial-ItalicMT": "Helvetica-Oblique", "Arial-BoldItalicMT": "Helvetica-BoldOblique", TimesNewRoman: "Times-Roman", TimesNewRomanPSMT: "Times-Roman", "TimesNewRomanPS-BoldMT": "Times-Bold", CourierNew: "Courier", CourierNewPSMT: "Courier" };
function standardFontMetrics(baseFont) {
  const name = String(baseFont || "").replace(/^\//, "").replace(/^[A-Z]{6}\+/, "");
  const standard = STANDARD_ALIASES[name] || name;
  if (!Object.values(StandardFonts).includes(standard)) return null;
  const embedder = StandardFontEmbedder.for(standard);
  const cache = new Map();
  const width = (code) => {
    if (!cache.has(code)) {
      try { cache.set(code, embedder.widthOfTextAtSize(String.fromCharCode(code), 1000)); } catch { cache.set(code, 500); }
    }
    return cache.get(code);
  };
  return { twoByte: false, known: true, width };
}
function numbersOrArray(doc, value) { const v = lookup(doc, value); return v instanceof PDFArray ? v.asArray() : null; }

function contentBytes(doc, page) {
  const contents = lookup(doc, page.node.get(PDFName.of("Contents")));
  const streams = contents instanceof PDFArray ? contents.asArray().map((ref) => lookup(doc, ref)) : [contents];
  if (!streams.length || streams.some((stream) => !(stream instanceof PDFRawStream))) return null;
  const parts = streams.map((stream) => decodePDFRawStream(stream).decode());
  const total = parts.reduce((sum, part) => sum + part.length + 1, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; out[offset++] = 10; }
  return out;
}

/**
 * Removes text operations whose whole run lies inside one of `areas`
 * ({ x0, y0, x1, y1 } in PDF user space). Returns how many were removed.
 */
export function removeTextInAreas(doc, page, areas) {
  if (!areas.length) return 0;
  const bytes = contentBytes(doc, page);
  if (!bytes) return 0;
  const ops = parseContent(bytes);
  const resources = page.node.Resources();
  const fonts = lookup(doc, resources?.get(PDFName.of("Font")));
  const metricsCache = new Map();
  const metricsFor = (name) => {
    if (!metricsCache.has(name)) metricsCache.set(name, fontMetrics(doc, fonts instanceof PDFDict ? lookup(doc, fonts.get(PDFName.of(name))) : null));
    return metricsCache.get(name);
  };

  let state = { ctm: IDENTITY, font: null, size: 0, tc: 0, tw: 0, th: 1, tl: 0 };
  const saved = [];
  let tm = IDENTITY, tlm = IDENTITY;
  const shows = [];
  const lineStarts = new Set(["BT", "ET", "Td", "TD", "Tm", "T*", "'", '"']);
  const nextLine = () => { tlm = multiply(tlm, [1, 0, 0, 1, 0, -state.tl]); tm = tlm; };

  ops.forEach((operation, index) => {
    const { op, args } = operation;
    switch (op) {
      case "q": saved.push({ ...state }); break;
      case "Q": state = saved.pop() || state; break;
      case "cm": if (args.length === 6) state.ctm = multiply(state.ctm, args); break;
      case "BT": tm = tlm = IDENTITY; break;
      case "Tf": state.font = args[0]?.name; state.size = args[1] || 0; break;
      case "Tc": state.tc = args[0] || 0; break;
      case "Tw": state.tw = args[0] || 0; break;
      case "Tz": state.th = (args[0] ?? 100) / 100; break;
      case "TL": state.tl = args[0] || 0; break;
      case "Td": tlm = multiply(tlm, [1, 0, 0, 1, args[0] || 0, args[1] || 0]); tm = tlm; break;
      case "TD": state.tl = -(args[1] || 0); tlm = multiply(tlm, [1, 0, 0, 1, args[0] || 0, args[1] || 0]); tm = tlm; break;
      case "Tm": if (args.length === 6) tlm = tm = args; break;
      case "T*": nextLine(); break;
      case "Tj": case "TJ": case "'": case '"': {
        if (op === '"') { state.tw = args[0] || 0; state.tc = args[1] || 0; }
        if (op === "'" || op === '"') nextLine();
        const metrics = metricsFor(state.font);
        const parts = op === "TJ" ? (Array.isArray(args[0]) ? args[0] : []) : [args.at(-1)];
        let tx = 0;
        for (const part of parts) {
          if (typeof part === "number") { tx -= (part / 1000) * state.size * state.th; continue; }
          const data = part?.string || new Uint8Array();
          const step = metrics.twoByte ? 2 : 1;
          for (let k = 0; k + step <= data.length; k += step) {
            const code = metrics.twoByte ? (data[k] << 8) | data[k + 1] : data[k];
            tx += ((metrics.width(code) / 1000) * state.size + state.tc + (!metrics.twoByte && code === 32 ? state.tw : 0)) * state.th;
          }
        }
        const device = multiply(state.ctm, tm);
        const scale = Math.sqrt(Math.abs(device[0] * device[3] - device[1] * device[2])) || 1;
        shows.push({ index, op, args, start: apply(device, 0, 0), end: apply(device, tx, 0), known: metrics.known, tx, size: state.size, th: state.th, tolerance: Math.max(2, state.size * scale * 0.35) });
        tm = multiply(tm, [1, 0, 0, 1, tx, 0]);
        break;
      }
      default: break;
    }
  });

  const inside = ([x, y], tol) => areas.some((a) => x >= a.x0 - tol && x <= a.x1 + tol && y >= a.y0 - tol && y <= a.y1 + tol);
  const replacements = new Map();
  shows.forEach((show) => {
    // With guessed widths the end point is only approximate: allow it some slack.
    const endTolerance = show.known ? show.tolerance : show.tolerance + Math.abs(show.end[0] - show.start[0]) * 0.3 + Math.abs(show.end[1] - show.start[1]) * 0.3;
    if (!inside(show.start, show.tolerance) || !inside(show.end, endTolerance)) return;
    const prefix = show.op === '"' ? `${show.args[0]} Tw ${show.args[1]} Tc T* ` : show.op === "'" ? "T* " : "";
    if (show.known && show.size && show.th) {
      // Keep the pen moving by the same amount so text after it on the line does not shift.
      const adjust = -(show.tx * 1000) / (show.size * show.th);
      replacements.set(show.index, `${prefix}[${Number(adjust.toFixed(3))}] TJ`);
      return;
    }
    // Widths unknown: only safe when nothing else is drawn before the next line move.
    for (let k = show.index + 1; k < ops.length; k++) {
      if (lineStarts.has(ops[k].op)) { replacements.set(show.index, prefix.trim()); return; }
      if (ops[k].op === "Tj" || ops[k].op === "TJ") return;
    }
    replacements.set(show.index, prefix.trim());
  });
  if (!replacements.size) return 0;

  const chunks = [];
  let cursor = 0;
  const encoder = new TextEncoder();
  [...replacements.keys()].sort((a, b) => a - b).forEach((index) => {
    const { start, end } = ops[index];
    chunks.push(bytes.subarray(cursor, start), encoder.encode(` ${replacements.get(index)} `));
    cursor = end;
  });
  chunks.push(bytes.subarray(cursor));
  const output = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.length; }
  const ref = doc.context.register(doc.context.flateStream(output));
  page.node.set(PDFName.of("Contents"), doc.context.obj([ref]));
  return replacements.size;
}

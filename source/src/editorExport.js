// Writes editor objects into a PDF page as real PDF content:
// text stays text (embedded fonts, selectable and searchable), shapes and pen
// strokes become vector paths, inserted pictures keep their original pixels.
import fontkit from "@pdf-lib/fontkit";
import {
  appendBezierCurve, beginText, closePath, concatTransformationMatrix, drawObject, endText, fill, fillAndStroke,
  lineTo, moveTo, popGraphicsState, pushGraphicsState, setCharacterSqueeze, setDashPattern, setFillingRgbColor,
  setFontAndSize, setGraphicsState, setLineCap, setLineJoin, setLineWidth, setStrokingRgbColor, setTextMatrix,
  showText, stroke,
} from "pdf-lib";
import { faceChain, faceCovers, fontKeyFromFamily } from "./editorFonts.js";
import { visualRuns } from "./bidiRuns.js";

/** Screen pixels per PDF point in the editor (the scale pages are rendered at). */
export const EDITOR_SCALE = 1.35;
const KAPPA = 0.5522847498;

// 2D affine matrices as [a, b, c, d, e, f], the convention used by canvas, Fabric and PDF `cm`.
export function multiply(m, n) {
  return [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}
export function invert(m) {
  const det = m[0] * m[3] - m[1] * m[2];
  return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
}
export function applyToPoint(m, x, y) {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

let colorContext;
/** Any CSS colour → { r, g, b, a } in 0..1, or null for none/transparent. */
export function parseColor(value) {
  if (!value || typeof value !== "string" || value === "transparent" || value === "none") return null;
  let text = value.trim();
  if (!/^#|^rgba?\(/i.test(text)) {
    colorContext ||= document.createElement("canvas").getContext("2d");
    colorContext.fillStyle = "#000000";
    colorContext.fillStyle = text;
    text = colorContext.fillStyle;
  }
  let match = text.match(/^#([0-9a-f]{3,8})$/i);
  if (match) {
    let hex = match[1];
    if (hex.length <= 4) hex = [...hex].map((c) => c + c).join("");
    const n = (i) => parseInt(hex.slice(i, i + 2), 16) / 255;
    return { r: n(0), g: n(2), b: n(4), a: hex.length === 8 ? n(6) : 1 };
  }
  match = text.match(/^rgba?\(([^)]+)\)$/i);
  if (!match) return null;
  const parts = match[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  const color = { r: parts[0] / 255, g: parts[1] / 255, b: parts[2] / 255, a: parts.length > 3 ? parts[3] : 1 };
  return color.a > 0 ? color : null;
}

const LINE_CAPS = { butt: 0, round: 1, square: 2 };
const LINE_JOINS = { miter: 0, round: 1, bevel: 2 };

class PageWriter {
  constructor(doc, page, cache) {
    this.doc = doc;
    this.page = page;
    this.cache = cache;
    this.ops = [];
    this.fontKeys = new Map();
    this.stateKeys = new Map();
    this.imageKeys = new Map();
  }

  push(...ops) { this.ops.push(...ops); }

  graphicsState(fillAlpha = 1, strokeAlpha = 1, blend = "Normal") {
    const id = `${fillAlpha.toFixed(3)}|${strokeAlpha.toFixed(3)}|${blend}`;
    if (id === "1.000|1.000|Normal") return null;
    if (!this.stateKeys.has(id)) {
      const dict = this.doc.context.obj({ Type: "ExtGState", ca: fillAlpha, CA: strokeAlpha, BM: blend });
      this.stateKeys.set(id, this.page.node.newExtGState("GS", this.doc.context.register(dict)));
    }
    return this.stateKeys.get(id);
  }

  async face(face) {
    if (!this.cache.faces.has(face.url)) {
      this.cache.faces.set(face.url, (async () => {
        const bytes = new Uint8Array(await (await fetch(face.url)).arrayBuffer());
        return { bytes, metrics: fontkit.create(bytes), pdfFont: null };
      })());
    }
    return this.cache.faces.get(face.url);
  }

  async pdfFont(face) {
    const loaded = await this.face(face);
    loaded.pdfFont ||= this.doc.embedFont(loaded.bytes, { subset: true });
    const pdfFont = await loaded.pdfFont;
    if (!this.fontKeys.has(face.url)) this.fontKeys.set(face.url, this.page.node.newFontDictionary(pdfFont.name, pdfFont.ref));
    return { pdfFont, key: this.fontKeys.get(face.url) };
  }

  async image(source) {
    if (!this.cache.images.has(source.id)) {
      this.cache.images.set(source.id, (async () => {
        const bytes = await source.bytes();
        const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
        return jpeg ? this.doc.embedJpg(bytes) : this.doc.embedPng(bytes);
      })());
    }
    const embedded = await this.cache.images.get(source.id);
    if (!this.imageKeys.has(source.id)) this.imageKeys.set(source.id, this.page.node.newXObject("Image", embedded.ref));
    return this.imageKeys.get(source.id);
  }

  async draw(object, toPdf, parentOpacity = 1) {
    if (!object || object.visible === false || object.excludeFromExport) return;
    const opacity = parentOpacity * (object.opacity ?? 1);
    if (opacity <= 0.001) return;
    const matrix = multiply(toPdf, object.calcTransformMatrix());
    switch (object.type) {
      case "group":
        for (const child of object.getObjects()) await this.draw(child, toPdf, opacity);
        return;
      case "i-text":
      case "text":
      case "textbox":
        return this.text(object, matrix, opacity);
      case "image":
        return this.picture(object, matrix, opacity);
      case "rect":
        return this.shape(object, matrix, opacity, () => this.rectPath(-object.width / 2, -object.height / 2, object.width, object.height, object.rx || 0, object.ry || 0));
      case "circle":
        return this.shape(object, matrix, opacity, () => this.ellipsePath(0, 0, object.radius, object.radius));
      case "ellipse":
        return this.shape(object, matrix, opacity, () => this.ellipsePath(0, 0, object.rx, object.ry));
      case "triangle":
        return this.shape(object, matrix, opacity, () => {
          const w = object.width / 2, h = object.height / 2;
          this.push(moveTo(-w, h), lineTo(0, -h), lineTo(w, h), closePath());
        });
      case "line":
        return this.shape(object, matrix, opacity, () => {
          const p = object.calcLinePoints();
          this.push(moveTo(p.x1, p.y1), lineTo(p.x2, p.y2));
        });
      case "path":
        return this.shape(object, matrix, opacity, () => this.svgPath(object.path, object.pathOffset));
      case "polygon":
      case "polyline":
        return this.shape(object, matrix, opacity, () => {
          const points = object.points.map((p) => [p.x - object.pathOffset.x, p.y - object.pathOffset.y]);
          points.forEach(([x, y], i) => this.push(i ? lineTo(x, y) : moveTo(x, y)));
          if (object.type === "polygon") this.push(closePath());
        });
      default:
        return this.raster(object, toPdf, opacity);
    }
  }

  paintState(object, opacity, fillColor, strokeColor) {
    const blend = object.globalCompositeOperation === "multiply" ? "Multiply" : "Normal";
    const name = this.graphicsState((fillColor?.a ?? 1) * opacity, (strokeColor?.a ?? 1) * opacity, blend);
    if (name) this.push(setGraphicsState(name));
  }

  shape(object, matrix, opacity, buildPath) {
    const fillColor = parseColor(object.fill);
    const strokeColor = object.strokeWidth > 0 ? parseColor(object.stroke) : null;
    if (!fillColor && !strokeColor) return;
    this.push(pushGraphicsState(), concatTransformationMatrix(...matrix));
    this.paintState(object, opacity, fillColor, strokeColor);
    if (fillColor) this.push(setFillingRgbColor(fillColor.r, fillColor.g, fillColor.b));
    if (strokeColor) {
      this.push(setStrokingRgbColor(strokeColor.r, strokeColor.g, strokeColor.b), setLineWidth(object.strokeWidth));
      this.push(setLineCap(LINE_CAPS[object.strokeLineCap] ?? 0), setLineJoin(LINE_JOINS[object.strokeLineJoin] ?? 0));
      if (object.strokeDashArray?.length) this.push(setDashPattern(object.strokeDashArray, object.strokeDashOffset || 0));
    }
    buildPath();
    this.push(fillColor && strokeColor ? fillAndStroke() : fillColor ? fill() : stroke(), popGraphicsState());
  }

  rectPath(x, y, w, h, rx, ry) {
    rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
    if (!rx || !ry) {
      this.push(moveTo(x, y), lineTo(x + w, y), lineTo(x + w, y + h), lineTo(x, y + h), closePath());
      return;
    }
    const kx = rx * KAPPA, ky = ry * KAPPA;
    this.push(
      moveTo(x + rx, y), lineTo(x + w - rx, y),
      appendBezierCurve(x + w - rx + kx, y, x + w, y + ry - ky, x + w, y + ry), lineTo(x + w, y + h - ry),
      appendBezierCurve(x + w, y + h - ry + ky, x + w - rx + kx, y + h, x + w - rx, y + h), lineTo(x + rx, y + h),
      appendBezierCurve(x + rx - kx, y + h, x, y + h - ry + ky, x, y + h - ry), lineTo(x, y + ry),
      appendBezierCurve(x, y + ry - ky, x + rx - kx, y, x + rx, y), closePath(),
    );
  }

  ellipsePath(cx, cy, rx, ry) {
    const kx = rx * KAPPA, ky = ry * KAPPA;
    this.push(
      moveTo(cx + rx, cy),
      appendBezierCurve(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry),
      appendBezierCurve(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy),
      appendBezierCurve(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry),
      appendBezierCurve(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy),
      closePath(),
    );
  }

  svgPath(commands, offset = { x: 0, y: 0 }) {
    let cx = 0, cy = 0, sx = 0, sy = 0;
    const ox = offset.x, oy = offset.y;
    for (const [command, ...n] of commands) {
      if (command === "M") { cx = sx = n[0] - ox; cy = sy = n[1] - oy; this.push(moveTo(cx, cy)); }
      else if (command === "L") { cx = n[0] - ox; cy = n[1] - oy; this.push(lineTo(cx, cy)); }
      else if (command === "C") { this.push(appendBezierCurve(n[0] - ox, n[1] - oy, n[2] - ox, n[3] - oy, n[4] - ox, n[5] - oy)); cx = n[4] - ox; cy = n[5] - oy; }
      else if (command === "Q") {
        // PDF has no quadratic curves; raise to the equivalent cubic.
        const qx = n[0] - ox, qy = n[1] - oy, x = n[2] - ox, y = n[3] - oy;
        this.push(appendBezierCurve(cx + (2 / 3) * (qx - cx), cy + (2 / 3) * (qy - cy), x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), x, y));
        cx = x; cy = y;
      } else if (command === "Z" || command === "z") { this.push(closePath()); cx = sx; cy = sy; }
    }
  }

  async text(object, matrix, opacity) {
    const color = parseColor(object.fill);
    if (!color || !object._textLines?.length) return;
    const chain = faceChain(fontKeyFromFamily(object.fontFamily), object.fontWeight, object.fontStyle);
    const metrics = await Promise.all(chain.map((face) => this.face(face)));
    const covers = (face, code) => faceCovers(face, code) && metrics[chain.indexOf(face)].metrics.hasGlyphForCodePoint(code);
    const pickFace = (code) => chain.find((face) => covers(face, code)) || chain.find((face) => faceCovers(face, code)) || chain[0];
    const size = object.fontSize;
    const wantsItalic = object.fontStyle === "italic" || object.fontStyle === "oblique";

    this.push(pushGraphicsState(), concatTransformationMatrix(...matrix));
    const background = parseColor(object.backgroundColor);
    if (background) {
      this.push(pushGraphicsState());
      this.paintState(object, opacity, background, null);
      this.push(setFillingRgbColor(background.r, background.g, background.b));
      this.rectPath(-object.width / 2, -object.height / 2, object.width, object.height, 0, 0);
      this.push(fill(), popGraphicsState());
    }
    this.paintState(object, opacity, color, color);
    this.push(setFillingRgbColor(color.r, color.g, color.b), setStrokingRgbColor(color.r, color.g, color.b));

    const left = object._getLeftOffset();
    const top = object._getTopOffset();
    const align = object.textAlign;
    let lineTops = 0;
    for (let i = 0; i < object._textLines.length; i++) {
      const lineText = object._textLines[i].join("");
      const baseline = top + lineTops + object.getHeightOfLineImpl(i) * (1 - object._fontSizeFraction);
      lineTops += object.getHeightOfLine(i);
      const target = object.getLineWidth(i);
      // Fabric measures right-to-left lines from their right edge.
      const start = left + object._getLineLeftOffset(i) - (object.direction === "rtl" ? target : 0);
      if (lineText.trim()) {
        const runs = visualRuns(lineText, object.direction === "rtl" ? "rtl" : "ltr", pickFace);
        const fonts = await Promise.all(runs.map((run) => this.pdfFont(run.face)));
        const widths = runs.map((run, r) => fonts[r].pdfFont.widthOfTextAtSize(run.text, size));
        const total = widths.reduce((sum, w) => sum + w, 0);
        // Same font files on screen and in the PDF, so widths agree closely; absorb tiny
        // differences so centred and right-aligned lines land exactly where they were.
        const squeeze = total > 0 && Math.abs(target / total - 1) < 0.05 ? target / total : 1;
        let x = squeeze === 1 ? start + (target - total) * (align === "center" ? 0.5 : align === "right" ? 1 : 0) : start;
        runs.forEach((run, r) => {
          if (run.text) {
            // Fonts without an italic face are slanted, as the browser does on screen.
            const slant = wantsItalic && run.face.style !== "italic" ? 0.2 : 0;
            this.push(beginText(), setFontAndSize(fonts[r].key, size), setCharacterSqueeze(squeeze * 100), setTextMatrix(1, 0, slant, -1, x, baseline), showText(fonts[r].pdfFont.encodeText(run.text)), endText());
          }
          x += widths[r] * squeeze;
        });
      }
      const thickness = size / 15;
      for (const [flag, offset] of [["underline", 0.1], ["linethrough", -0.315], ["overline", -0.88]]) {
        if (!object[flag] || !lineText) continue;
        const y = baseline + size * offset;
        this.rectPath(start, y - thickness / 2, target, thickness, 0, 0);
        this.push(fill());
      }
    }
    this.push(popGraphicsState());
  }

  async picture(object, matrix, opacity) {
    const element = object.getElement();
    const src = object.getSrc?.() || element?.src || "";
    const key = await this.image({
      id: src.length < 4096 && src ? src : `${src.length}:${src.slice(-512)}`,
      bytes: async () => {
        const data = src.match(/^data:image\/(png|jpeg|jpg);base64,(.*)$/i);
        if (data) return Uint8Array.from(atob(data[2]), (c) => c.charCodeAt(0));
        const canvas = document.createElement("canvas");
        canvas.width = element.naturalWidth || element.width;
        canvas.height = element.naturalHeight || element.height;
        canvas.getContext("2d").drawImage(element, 0, 0);
        return new Uint8Array(await (await new Promise((resolve) => canvas.toBlob(resolve, "image/png"))).arrayBuffer());
      },
    });
    const w = object.width, h = object.height;
    this.push(pushGraphicsState(), concatTransformationMatrix(...matrix));
    this.paintState(object, opacity, null, null);
    this.push(concatTransformationMatrix(w, 0, 0, -h, -w / 2, h / 2), drawObject(key), popGraphicsState());
  }

  /** Last resort for object types without a vector writer: a sharp 4× bitmap. */
  async raster(object, toPdf, opacity) {
    const rect = object.getBoundingRect();
    const canvas = object.toCanvasElement({ multiplier: 4 });
    const bytes = new Uint8Array(await (await new Promise((resolve) => canvas.toBlob(resolve, "image/png"))).arrayBuffer());
    const key = await this.image({ id: `raster:${Math.random()}`, bytes: async () => bytes });
    this.push(pushGraphicsState(), concatTransformationMatrix(...multiply(toPdf, [rect.width, 0, 0, -rect.height, rect.left, rect.top + rect.height])));
    this.paintState(object, opacity, null, null);
    this.push(drawObject(key), popGraphicsState());
  }
}

/** Creates the cache shared by every page of one export (fonts and pictures embedded once). */
export function createExportCache() {
  return { faces: new Map(), images: new Map() };
}

/**
 * Draws Fabric objects (in editor pixels) onto a pdf-lib page.
 * viewportTransform is pdf.js' viewport.transform at EDITOR_SCALE for that page,
 * which maps PDF user space to editor pixels (rotation and crop box included).
 */
export async function drawObjectsOnPage(doc, page, objects, viewportTransform, cache) {
  doc.registerFontkit(fontkit);
  const writer = new PageWriter(doc, page, cache);
  const toPdf = invert(viewportTransform);
  for (const object of objects) await writer.draw(object, toPdf);
  if (writer.ops.length) page.pushOperators(...writer.ops);
}

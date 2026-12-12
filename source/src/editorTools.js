// Geometry and text helpers for the editor tools. No DOM access, so they can be unit tested.

/** "rtl" or "ltr" from the first letter that has a direction, or null when there is none yet. */
export function firstStrongDirection(text = "") {
  for (const char of text) {
    if (/[֐-ࣿיִ-﷿ﹰ-ﻼ]/.test(char) && !/[٠-٩۰-۹،؛؟ـ]/.test(char)) return "rtl";
    if (/[A-Za-zÀ-ɏͰ-ϿЀ-ӿ]/.test(char)) return "ltr";
  }
  return null;
}

/** Rectangle spanned by two points. */
export function dragBox(start, end) {
  return { left: Math.min(start.x, end.x), top: Math.min(start.y, end.y), width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) };
}

/**
 * With Shift held: boxes become squares (circles), lines snap to multiples of 45°.
 */
export function constrainPoint(start, point, kind) {
  const dx = point.x - start.x;
  const dy = point.y - start.y;
  if (kind === "line" || kind === "arrow") {
    const length = Math.hypot(dx, dy);
    const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    return { x: start.x + Math.cos(angle) * length, y: start.y + Math.sin(angle) * length };
  }
  const size = Math.max(Math.abs(dx), Math.abs(dy));
  return { x: start.x + Math.sign(dx || 1) * size, y: start.y + Math.sign(dy || 1) * size };
}

/** SVG path for an arrow from (x1, y1) to (x2, y2) with an open head scaled to the stroke. */
export function arrowPathData(x1, y1, x2, y2, strokeWidth = 3) {
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / length;
  const uy = (y2 - y1) / length;
  const head = Math.min(length * 0.5, Math.max(12, strokeWidth * 4.5));
  const spread = head * 0.55;
  const bx = x2 - ux * head;
  const by = y2 - uy * head;
  const r = (value) => Math.round(value * 100) / 100;
  return `M ${r(x1)} ${r(y1)} L ${r(x2)} ${r(y2)} M ${r(bx - uy * spread)} ${r(by + ux * spread)} L ${r(x2)} ${r(y2)} L ${r(bx + uy * spread)} ${r(by - ux * spread)}`;
}

/** Stamp shapes drawn in a 24 × 24 box. */
export const STAMP_PATHS = {
  check: "M 3 12.5 L 9.5 19 L 21 5",
  cross: "M 5 5 L 19 19 M 19 5 L 5 19",
};

/**
 * Rectangles that mark text between two points, the way a text selection runs:
 * from the start word to the end of its line, whole lines in between, then up to
 * the end word. `items` are page text items ({ x, width, baseline, fontSize, dir }),
 * `wordSpan(item, x)` returns the [left, right] of the word under x.
 * Returns null when no text is near the start or end, so callers can fall back.
 */
export function markupRects(items, start, end, kind, wordSpan) {
  const lines = [];
  for (const item of [...items].sort((a, b) => a.baseline - b.baseline)) {
    const line = lines.find((candidate) => Math.abs(candidate.baseline - item.baseline) < Math.max(2, item.fontSize * 0.45));
    if (line) { line.items.push(item); line.fontSize = Math.max(line.fontSize, item.fontSize); }
    else lines.push({ baseline: item.baseline, fontSize: item.fontSize, items: [item] });
  }
  lines.forEach((line) => {
    line.left = Math.min(...line.items.map((item) => item.x));
    line.right = Math.max(...line.items.map((item) => item.x + item.width));
    line.rtl = line.items.filter((item) => item.dir === "rtl").length > line.items.length / 2;
  });
  const lineAt = (point) => {
    let best = null;
    let bestDistance = Infinity;
    lines.forEach((line, index) => {
      const top = line.baseline - line.fontSize;
      const bottom = line.baseline + line.fontSize * 0.3;
      const dy = point.y < top ? top - point.y : point.y > bottom ? point.y - bottom : 0;
      const dx = point.x < line.left ? line.left - point.x : point.x > line.right ? point.x - line.right : 0;
      const distance = dy * 3 + dx;
      // Dragging past the end of a line is normal, so sideways distance is allowed generously.
      if (dy <= line.fontSize * 0.8 && dx <= line.fontSize * 15 && distance < bestDistance) { best = index; bestDistance = distance; }
    });
    return best;
  };
  let a = lineAt(start);
  let b = lineAt(end);
  if (a === null || b === null) return null;
  let p = start, q = end;
  if (a > b || (a === b && (lines[a].rtl ? start.x < end.x : start.x > end.x))) { [a, b] = [b, a]; [p, q] = [q, p]; }

  const spanAt = (line, x) => {
    const clamped = Math.max(line.left, Math.min(line.right, x));
    const item = line.items.find((candidate) => clamped >= candidate.x - 1 && clamped <= candidate.x + candidate.width + 1)
      || line.items.reduce((best, candidate) => (Math.abs(candidate.x + candidate.width / 2 - clamped) < Math.abs(best.x + best.width / 2 - clamped) ? candidate : best));
    return wordSpan(item, clamped);
  };

  const rects = [];
  for (let index = a; index <= b; index++) {
    const line = lines[index];
    let left = line.left;
    let right = line.right;
    // Reading order: the first line starts at the start word, the last ends at the end word.
    if (index === a) { const span = spanAt(line, p.x); if (line.rtl) right = span[1]; else left = span[0]; }
    if (index === b) { const span = spanAt(line, q.x); if (line.rtl) left = span[0]; else right = span[1]; }
    if (a === b) {
      const s1 = spanAt(line, p.x);
      const s2 = spanAt(line, q.x);
      left = Math.min(s1[0], s2[0]);
      right = Math.max(s1[1], s2[1]);
    }
    if (right - left < 1) continue;
    const size = line.fontSize;
    if (kind === "underline") rects.push({ left, top: line.baseline + size * 0.1, width: right - left, height: Math.max(1, size * 0.07) });
    else if (kind === "strike") rects.push({ left, top: line.baseline - size * 0.3, width: right - left, height: Math.max(1, size * 0.07) });
    else rects.push({ left: left - 1, top: line.baseline - size * 0.84, width: right - left + 2, height: size * 1.08 });
  }
  return rects;
}

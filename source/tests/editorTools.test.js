import test from "node:test";
import assert from "node:assert/strict";
import { arrowPathData, constrainPoint, dragBox, firstStrongDirection, markupRects } from "../src/editorTools.js";

test("text direction comes from the first letter with a direction", () => {
  assert.equal(firstStrongDirection("مرحبا Hello"), "rtl");
  assert.equal(firstStrongDirection("123 - Hello مرحبا"), "ltr");
  assert.equal(firstStrongDirection("١٢٣ ، "), null);
  assert.equal(firstStrongDirection(""), null);
});

test("dragging works in any direction and Shift makes squares and 45° lines", () => {
  assert.deepEqual(dragBox({ x: 50, y: 40 }, { x: 10, y: 100 }), { left: 10, top: 40, width: 40, height: 60 });
  assert.deepEqual(constrainPoint({ x: 0, y: 0 }, { x: 30, y: -10 }, "rectangle"), { x: 30, y: -30 });
  const p = constrainPoint({ x: 0, y: 0 }, { x: 100, y: 8 }, "line");
  assert.ok(Math.abs(p.y) < 1e-9 && Math.abs(p.x - Math.hypot(100, 8)) < 1e-9);
  const d = constrainPoint({ x: 0, y: 0 }, { x: 50, y: 45 }, "arrow");
  assert.ok(Math.abs(d.x - d.y) < 1e-9);
});

test("arrow path ends at the tip with a two-sided head", () => {
  const path = arrowPathData(0, 0, 100, 0, 2);
  const numbers = path.match(/-?\d+(\.\d+)?/g).map(Number);
  assert.deepEqual(numbers.slice(0, 4), [0, 0, 100, 0]);
  assert.match(path, /M 88 6\.6 L 100 0 L 88 -6\.6$/);
});

// Words are 10 units wide with a gap of 4; wordSpan finds the word under x.
const words = (line, baseline, dir = "ltr") => line.map((x) => ({ x, width: 10, baseline, fontSize: 12, dir }));
const wordSpan = (item) => [item.x, item.x + item.width];

test("text markup runs from the start word to the end word across lines", () => {
  const items = [...words([0, 14, 28], 100), ...words([0, 14, 28], 120), ...words([0, 14, 28], 140)];
  const rects = markupRects(items, { x: 16, y: 96 }, { x: 15, y: 136 }, "highlight", wordSpan);
  assert.equal(rects.length, 3);
  assert.deepEqual(rects.map((r) => [Math.round(r.left + 1), Math.round(r.left + r.width - 1)]), [[14, 38], [0, 38], [0, 24]]);
});

test("dragging backwards and on one line still marks the words in between", () => {
  const items = words([0, 14, 28, 42], 100);
  const rects = markupRects(items, { x: 45, y: 96 }, { x: 3, y: 98 }, "underline", wordSpan);
  assert.equal(rects.length, 1);
  assert.deepEqual([rects[0].left, rects[0].left + rects[0].width], [0, 52]);
  assert.ok(rects[0].top > 100, "underline sits below the baseline");
});

test("right-to-left lines start on the right", () => {
  const items = [...words([0, 14, 28], 100, "rtl"), ...words([0, 14, 28], 120, "rtl")];
  // From the middle word of line 1 to the middle word of line 2.
  const rects = markupRects(items, { x: 15, y: 96 }, { x: 15, y: 116 }, "strike", wordSpan);
  assert.deepEqual(rects.map((r) => [r.left, r.left + r.width]), [[0, 24], [14, 38]]);
});

test("dragging past the end of the line still marks the line", () => {
  const rects = markupRects(words([0, 14, 28], 100), { x: 2, y: 96 }, { x: 140, y: 97 }, "strike", wordSpan);
  assert.deepEqual([rects[0].left, rects[0].left + rects[0].width], [0, 38]);
});

test("no text near the drag returns null", () => {
  assert.equal(markupRects(words([0, 14], 100), { x: 300, y: 400 }, { x: 320, y: 420 }, "highlight", wordSpan), null);
});

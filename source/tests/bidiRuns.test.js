import test from "node:test";
import assert from "node:assert/strict";
import { fontkitReverses, visualRuns } from "../src/bidiRuns.js";

const LATIN = "latin", ARABIC = "arabic";
const pick = (code) => (code >= 0x600 && code <= 0x6ff ? ARABIC : LATIN);
const drawn = (runs) => runs.map((run) => (fontkitReverses(run.text) ? [...run.text].reverse().join("") : run.text)).join("");

test("Latin text stays as it is", () => {
  const runs = visualRuns("Paid in full", "ltr", pick);
  assert.deepEqual(runs.map((run) => run.text), ["Paid in full"]);
});

test("Arabic words are handed to fontkit in reading order and end up right to left", () => {
  const runs = visualRuns("مدفوع بالكامل", "ltr", pick);
  // One Arabic run (the space is in the Arabic block's neighbourhood but picked as Latin here).
  assert.equal(drawn(runs), "لماكلاب عوفدم");
  assert.ok(runs.filter((run) => run.face === ARABIC).every((run) => fontkitReverses(run.text)));
});

test("Arabic-Indic numbers keep their digit order inside Arabic text", () => {
  const runs = visualRuns("المجموع ١٢٥٠ ريال", "ltr", pick);
  // Visually, left to right: ريال, then 1-2-5-0, then المجموع.
  assert.equal(drawn(runs), "لاير ١٢٥٠ عومجملا");
  const digits = runs.find((run) => run.visual.includes("١"));
  assert.equal(digits.visual, "١٢٥٠");
  assert.equal(digits.text, "٠٥٢١", "fontkit reverses Arabic-Indic digits, so they are pre-reversed");
});

test("Latin and Arabic mixed on one line keep their own directions", () => {
  assert.equal(drawn(visualRuns("Paid in full - مدفوع", "ltr", pick)), "Paid in full - عوفدم");
  assert.equal(drawn(visualRuns("Total 1,250 EUR", "ltr", pick)), "Total 1,250 EUR");
});

test("brackets are mirrored in right-to-left text", () => {
  assert.equal(drawn(visualRuns("(مرحبا)", "rtl", pick)), "(ابحرم)");
});

import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, PDFName, StandardFonts } from "pdf-lib";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { parseContent, removeTextInAreas } from "../src/pdfTextRemoval.js";

const encode = (text) => new TextEncoder().encode(text);

async function textItems(bytes) {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const items = (await (await pdf.getPage(1)).getTextContent()).items.filter((item) => item.str.trim()).map((item) => ({ str: item.str, x: item.transform[4], y: item.transform[5] }));
  await pdf.destroy();
  return items;
}
const pageText = async (bytes) => (await textItems(bytes)).map((item) => item.str).join(" ");

/** A page whose font has explicit widths (600 units per character), with two runs in one text object. */
async function pageWithWidths(content) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 400]);
  const font = doc.context.obj({ Type: "Font", Subtype: "Type1", BaseFont: "Courier", FirstChar: 32, LastChar: 126, Widths: Array(95).fill(600) });
  page.node.set(PDFName.of("Resources"), doc.context.obj({ Font: { F1: doc.context.register(font) } }));
  page.node.set(PDFName.of("Contents"), doc.context.register(doc.context.flateStream(encode(content))));
  return doc;
}

test("parses strings, arrays, dictionaries and inline images into operations", () => {
  const ops = parseContent(encode("q 1 0 0 1 5 5 cm /Span <</ActualText (a\\)b)>> BDC BT /F1 12 Tf (x\\(y\\051) Tj [<4142> -20 (C)] TJ ET EMC BI /W 1 /H 1 ID \x00\xff EI Q"));
  assert.deepEqual(ops.map((op) => op.op), ["q", "cm", "BDC", "BT", "Tf", "Tj", "TJ", "ET", "EMC", "BI", "Q"]);
  assert.equal(new TextDecoder().decode(ops[5].args[0].string), "x(y)");
  assert.deepEqual(ops[6].args[0].map((part) => (typeof part === "number" ? part : new TextDecoder().decode(part.string))), ["AB", -20, "C"]);
});

test("removes a replaced run and keeps the rest of the line in place", async () => {
  const doc = await pageWithWidths("BT /F1 12 Tf 50 300 Td (Hello) Tj ( World) Tj ET BT /F1 12 Tf 50 250 Td (Keep me) Tj ET");
  const before = await textItems(await doc.save());
  const world = before.find((item) => item.str.includes("World"));
  // "Hello" is 5 × 7.2 pt wide, starting at x 50 on baseline 300.
  const removed = removeTextInAreas(doc, doc.getPage(0), [{ x0: 48, x1: 87, y0: 296, y1: 311 }]);
  assert.equal(removed, 1);
  const after = await textItems(await doc.save());
  assert.ok(!after.some((item) => item.str.includes("Hello")));
  const worldAfter = after.find((item) => item.str.includes("World"));
  assert.ok(Math.abs(worldAfter.x - world.x) < 0.01, `World moved from ${world.x} to ${worldAfter.x}`);
  assert.match(await pageText(await doc.save()), /Keep me/);
});

test("leaves text that is only partly inside the area", async () => {
  const doc = await pageWithWidths("BT /F1 12 Tf 50 300 Td (A long sentence here) Tj ET");
  assert.equal(removeTextInAreas(doc, doc.getPage(0), [{ x0: 48, x1: 90, y0: 296, y1: 311 }]), 0);
  assert.match(await pageText(await doc.save()), /A long sentence here/);
});

test("removes standard-font text without width tables when nothing follows on the line", async () => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([400, 400]);
  page.drawText("Total due: 1,250.00 EUR", { x: 40, y: 300, size: 12, font });
  page.drawText("Customer: John Smith", { x: 40, y: 276, size: 12, font });
  const reloaded = await PDFDocument.load(await doc.save());
  assert.equal(removeTextInAreas(reloaded, reloaded.getPage(0), [{ x0: 38, x1: 175, y0: 296, y1: 311 }]), 1);
  assert.equal(await pageText(await reloaded.save()), "Customer: John Smith");
});

test("handles rotated coordinate systems through cm", async () => {
  // Text drawn after a 90° rotation: its run goes up the page instead of across.
  const doc = await pageWithWidths("q 0 1 -1 0 200 0 cm BT /F1 10 Tf 100 50 Td (ABC) Tj ET Q");
  // Start: cm × (100, 50) = (200 - 50, 100) = (150, 100); end after 18 pt runs up to y 118.
  assert.equal(removeTextInAreas(doc, doc.getPage(0), [{ x0: 140, x1: 156, y0: 96, y1: 122 }]), 1);
  assert.deepEqual(await textItems(await doc.save()), []);
});

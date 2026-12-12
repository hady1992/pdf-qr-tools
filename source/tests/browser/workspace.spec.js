import { test, expect } from "@playwright/test";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { unzipSync } from "fflate";
import fs from "node:fs/promises";

let source;
const image = { name: "image.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6XcAAAAASUVORK5CYII=", "base64") };
const upload = () => ({ name: "sample.pdf", mimeType: "application/pdf", buffer: Buffer.from(source) });

test.beforeAll(async () => {
  const pdf = await PDFDocument.create();
  [400, 450, 500].forEach((width, i) => { const page = pdf.addPage([width, 600]); page.drawText(["PAGE ONE", "PAGE TWO", "PAGE THREE"][i], { x: 40, y: 530, size: 24 }); });
  source = await pdf.save();
});
test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("close", () => expect(errors).toEqual([]));
});
async function openTool(page, route) {
  await page.goto(`/en/${route}`);
  await page.locator("#pdfToolFile").setInputFiles(upload());
  await expect(page.locator(".file-summary")).toBeVisible();
  await expect(page.locator("#pdfToolFieldset")).toBeEnabled();
}
async function processAndDownload(page) {
  await page.locator('#pdfToolForm button[type="submit"]').click();
  await expect(page.locator("#pdfToolDownload")).toBeEnabled();
  const pending = page.waitForEvent("download");
  await page.locator("#pdfToolDownload").click();
  const download = await pending;
  return { name: download.suggestedFilename(), bytes: await fs.readFile(await download.path()) };
}
async function textInPdf(page, bytes) {
  return page.evaluate(async data => {
    const pdfjs = await import("/node_modules/pdfjs-dist/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "/node_modules/pdfjs-dist/build/pdf.worker.mjs";
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
    const texts = [];
    for (let i = 1; i <= pdf.numPages; i++) texts.push((await (await pdf.getPage(i)).getTextContent()).items.map(t => t.str).join(" "));
    await pdf.destroy(); return texts;
  }, Array.from(bytes));
}

test("PDF-only tool catalog, search, deep links, Arabic and mobile layout", async ({ page }) => {
  await page.goto("/en/");
  await expect(page.locator(".tool-data-card")).toHaveCount(16);
  await expect(page.locator("body")).not.toContainText(/QR|Barcode|protectLimit/);
  await page.locator("#toolsSearchInput").fill("merge");
  await expect(page.locator('.tool-data-card[href="/en/merge-pdf"]')).toBeVisible();
  await page.locator("#toolsSearchInput").fill("");
  await page.locator("#languageButton").click();
  await page.locator('[data-lang="ar"]').click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.screenshot({ path: "test-results/home-desktop-ar.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/home-mobile-ar.png", fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.goto("/merge-pdf");
  await expect(page.locator('[data-pdf-tool="merge-pdf"]')).toBeVisible();
  await page.goto("/#/qr");
  await expect(page.locator(".tool-data-card")).toHaveCount(16);
});

test("clean URLs: in-app links, back button, legacy hash links and per-tool FAQ", async ({ page }) => {
  await page.goto("/en/");
  await page.locator('.tool-data-card[href="/en/split-pdf"]').click();
  await expect(page).toHaveURL(/\/en\/split-pdf$/);
  await expect(page.locator('[data-pdf-tool="split-pdf"]')).toBeVisible();
  await expect(page).toHaveTitle(/Split PDF/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/split-pdf$/);
  await expect(page.locator(".tool-seo-card details")).toHaveCount(3);
  await expect(page.locator(".pdf-tool-side")).toContainText("ZIP");
  await page.goBack();
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.locator(".tool-data-card")).toHaveCount(16);
  await page.goto("/#/compress-pdf");
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/compress-pdf$/);
  await expect(page.locator('[data-pdf-tool="compress-pdf"]')).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await page.goto("/en/#/compress-pdf");
  await expect(page).toHaveURL(/\/en\/compress-pdf$/);
  await expect(page.locator("body")).toContainText("For printing, light");
});

test("each language has its own URLs, head tags and switcher links", async ({ page }) => {
  await page.goto("/merge-pdf");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page).toHaveTitle(/دمج PDF/);
  await page.goto("/de/merge-pdf");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page).toHaveTitle(/PDF zusammenfügen/);
  await page.goto("/en/merge-pdf");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle(/Merge PDF/);
  await expect(page.locator('[data-pdf-tool="merge-pdf"]')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/merge-pdf$/);
  const alternates = await page.locator('link[rel="alternate"][hreflang]').evaluateAll(links => Object.fromEntries(links.map(link => [link.hreflang, new URL(link.href).pathname])));
  expect(alternates).toEqual({ ar: "/merge-pdf", en: "/en/merge-pdf", de: "/de/merge-pdf", "x-default": "/merge-pdf" });
  await expect(page.locator('a.language-option[data-lang="de"]')).toHaveAttribute("href", "/de/merge-pdf");
  await expect(page.locator('a.language-option[data-lang="ar"]')).toHaveAttribute("href", "/merge-pdf");
  // In-app links keep the language prefix.
  await page.goto("/en/");
  await expect(page.locator('.tool-data-card[href="/en/merge-pdf"]')).toBeVisible();
  await page.goto("/de/tools");
  await expect(page.locator('.tool-data-card[href="/de/split-pdf"]')).toBeVisible();
  await expect(page.locator('.nav-link[href="/de/editor"]')).toBeVisible();
});

test("language switcher navigates between language URLs and remembers the choice", async ({ page }) => {
  await page.goto("/en/split-pdf");
  await page.locator("#languageButton").click();
  await page.locator('[data-lang="de"]').click();
  await expect(page).toHaveURL(/\/de\/split-pdf$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page).toHaveTitle(/PDF teilen/);
  await expect(page.locator('[data-pdf-tool="split-pdf"]')).toBeVisible();
  await page.locator("#languageButton").click();
  await page.locator('[data-lang="ar"]').click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/split-pdf$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.goBack();
  await expect(page).toHaveURL(/\/de\/split-pdf$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await page.goBack();
  await expect(page).toHaveURL(/\/en\/split-pdf$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  // The last explicit choice (Arabic) means the bare home page stays Arabic...
  await page.goto("/");
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  // ...and after choosing German it sends the visitor to the German home page.
  await page.locator("#languageButton").click();
  await page.locator('[data-lang="de"]').click();
  await expect(page).toHaveURL(/\/de\/$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/de\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  // Deep links name their language and are never redirected.
  await page.goto("/merge-pdf");
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/merge-pdf$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
});

test("merge accepts additional files and exports in selected order", async ({ page }) => {
  await page.goto("/en/merge-pdf");
  await page.locator("#pdfToolFile").setInputFiles(upload());
  await expect(page.locator("[data-submission-index]")).toHaveCount(1);
  const extra = await PDFDocument.create(); extra.addPage([333, 444]);
  await page.locator("#pdfToolFile").setInputFiles({ name: "extra.pdf", mimeType: "application/pdf", buffer: Buffer.from(await extra.save()) });
  await expect(page.locator("[data-submission-index]")).toHaveCount(2);
  await page.locator('[data-move-file="1:up"]').click();
  const { bytes } = await processAndDownload(page);
  const doc = await PDFDocument.load(bytes);
  expect(doc.getPages().map(p => p.getWidth())).toEqual([333, 400, 450, 500]);
});

test("split downloads ZIP of separate ranges and separate pages", async ({ page }) => {
  await openTool(page, "split-pdf");
  await page.locator('[name="ranges"]').fill("1-2, 3");
  const { name, bytes } = await processAndDownload(page);
  expect(name).toMatch(/\.zip$/);
  const docs = await Promise.all(Object.values(unzipSync(bytes)).map(b => PDFDocument.load(b)));
  expect(docs.map(d => d.getPageCount())).toEqual([2, 1]);
  await page.locator('[name="splitMode"]').selectOption("each");
  const all = await processAndDownload(page);
  expect(Object.keys(unzipSync(all.bytes))).toHaveLength(3);
});

test("select and delete pages, invalidate old results, reject deleting every page", async ({ page }) => {
  await openTool(page, "remove-pages");
  await page.locator('[data-select-page="2"]').click();
  const result = await processAndDownload(page);
  const doc = await PDFDocument.load(result.bytes);
  expect(doc.getPages().map(p => p.getWidth())).toEqual([400, 500]);
  await page.locator('[data-selection="all"]').click();
  await expect(page.locator("#pdfToolDownload")).toBeDisabled();
  await page.locator('button[type="submit"]').click();
  await expect(page.locator("#toast")).toContainText("Keep at least one page");
  await expect(page.locator("#pdfToolDownload")).toBeDisabled();
});

test("extract preserves explicit order and rejects invalid ranges", async ({ page }) => {
  await openTool(page, "extract-pages");
  await page.locator('[name="pages"]').fill("3, 1");
  const result = await processAndDownload(page);
  expect((await PDFDocument.load(result.bytes)).getPages().map(p => p.getWidth())).toEqual([500, 400]);
  await page.locator('[name="pages"]').fill("1-99");
  await page.locator('button[type="submit"]').click();
  await expect(page.locator("#toast")).toContainText("Check the page numbers");
});

test("reorder preview stays synchronized after moving, removing and rotating", async ({ page }) => {
  await openTool(page, "reorder-pages");
  await page.locator('[data-page-move="2:up"]').click();
  await expect(page.locator(".page-thumb-tool strong")).toHaveText(["Page 1", "Page 3", "Page 2"]);
  await page.locator('[data-page-delete="0"]').click();
  await expect(page.locator(".page-thumb-tool strong")).toHaveText(["Page 3", "Page 2"]);
  await page.locator('[data-page-rotate="0"]').click();
  const result = await processAndDownload(page);
  const doc = await PDFDocument.load(result.bytes);
  expect(doc.getPages().map(p => p.getWidth())).toEqual([500, 450]);
  expect(doc.getPage(0).getRotation().angle).toBe(90);
});

test("images convert to PDF and PDF pages download together as image ZIP", async ({ page }) => {
  await page.goto("/en/images-to-pdf");
  await page.locator("#pdfToolFile").setInputFiles([image, { ...image, name: "second.png" }]);
  await expect(page.locator(".image-sort-card")).toHaveCount(2);
  const result = await processAndDownload(page);
  expect((await PDFDocument.load(result.bytes)).getPageCount()).toBe(2);
  await openTool(page, "pdf-to-images");
  await page.locator('[name="pages"]').fill("1, 3");
  const zipped = await processAndDownload(page);
  expect(Object.keys(unzipSync(zipped.bytes))).toEqual(["sample-page-1.png", "sample-page-3.png"]);
});

test("compression keeps physical page dimensions; redaction removes underlying text", async ({ page }) => {
  await openTool(page, "compress-pdf");
  const compressed = await processAndDownload(page);
  const doc = await PDFDocument.load(compressed.bytes);
  expect(doc.getPages().map(p => p.getSize())).toEqual([{ width: 400, height: 600 }, { width: 450, height: 600 }, { width: 500, height: 600 }]);
  await openTool(page, "redact-pdf");
  for (const [name, value] of Object.entries({ x: "30", y: "520", w: "220", h: "45" })) await page.locator(`[name="${name}"]`).fill(value);
  const redacted = await processAndDownload(page);
  expect(await textInPdf(page, redacted.bytes)).toEqual(["", "", ""]);
});

test("editor saves added text as real text, shapes as vectors and pictures at full size", async ({ page }) => {
  await page.goto("/en/editor");
  await page.locator("#pdfInput").setInputFiles(upload());
  await expect(page.locator(".upper-canvas")).toBeVisible();
  await expect(page.locator("#editorLoading")).not.toHaveClass(/visible/);
  await page.locator('[data-tool="text"]').click();
  await page.locator(".upper-canvas").click({ position: { x: 110, y: 150 } });
  await page.keyboard.type("Added note"); await page.keyboard.press("Escape");
  await page.locator('[data-tool="text"]').click();
  await page.locator(".upper-canvas").click({ position: { x: 110, y: 260 } });
  await page.keyboard.type("مرحبا ١٢٣"); await page.keyboard.press("Escape");
  await page.locator('[data-tool="rectangle"]').click();
  await page.locator('[data-tool="draw"]').click();
  const box = await page.locator(".upper-canvas").boundingBox();
  await page.mouse.move(box.x + 60, box.y + 400); await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 430, { steps: 6 }); await page.mouse.up();
  await page.locator("#editorImageInput").setInputFiles(image);
  await expect(page.locator("#documentStatus")).toHaveClass(/changed/);
  const pending = page.waitForEvent("download"); await page.locator("#downloadPdfButton").click();
  const annotated = await fs.readFile(await (await pending).path());
  const texts = await textInPdf(page, annotated);
  expect(texts[0]).toContain("PAGE ONE");
  expect(texts[0]).toContain("Added note");
  expect(texts[0].replace(/\s+/g, "")).toContain("مرحبا");
  expect(texts[0]).toContain("١٢٣");
  expect(texts.slice(1)).toEqual(["PAGE TWO", "PAGE THREE"]);
  // The only picture is the inserted one, kept at its own size: text, shapes and ink are vectors.
  expect((await pdfImages(annotated)).map((img) => `${img.w}x${img.h}`)).toEqual(["1x1"]);
  // Fonts are embedded, so the text looks the same everywhere.
  const { PDFDict, PDFName } = await import("pdf-lib");
  const embeddedFonts = [...(await PDFDocument.load(annotated)).context.enumerateIndirectObjects()].filter(([, o]) => o instanceof PDFDict && o.has(PDFName.of("FontFile2")));
  expect(embeddedFonts.length).toBeGreaterThan(0);
});

test("editing existing text replaces the clicked word in place and removes the old one", async ({ page }) => {
  await page.goto("/en/editor");
  await page.locator("#pdfInput").setInputFiles(upload());
  await expect(page.locator(".upper-canvas")).toBeVisible();
  await expect(page.locator("#editorLoading")).not.toHaveClass(/visible/);
  await page.locator('[data-tool="editExisting"]').click();
  // "PAGE ONE": Helvetica 24 pt at x 40, baseline 530 on a 400 × 600 pt page; "ONE" spans x 113–165.
  const bounds = await page.locator(".upper-canvas").boundingBox();
  const k = bounds.width / 400;
  await page.locator(".upper-canvas").click({ position: { x: 135 * k, y: (600 - 530 - 8) * k } });
  await page.keyboard.type("TWO-X"); await page.keyboard.press("Escape");
  await expect(page.locator("#fontFamily")).toHaveValue("arimo");
  const download = page.waitForEvent("download"); await page.locator("#downloadPdfButton").click();
  const changed = await fs.readFile(await (await download).path());
  expect(await textInPdf(page, changed)).toEqual(["PAGE TWO-X", "PAGE TWO", "PAGE THREE"]);
  expect(await pdfImages(changed)).toEqual([]);
  // The covered area is the page's own white, not a grey or tinted box.
  expect(await pixelAt(page, changed, 0.62, (600 - 530 + 4) / 600)).toEqual([255, 255, 255]);
});

test("editor tools: dragged shapes, text boxes, text markup and stamps survive page changes", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/en/editor");
  await page.locator("#pdfInput").setInputFiles(upload());
  await expect(page.locator(".upper-canvas")).toBeVisible();
  await expect(page.locator("#editorLoading")).not.toHaveClass(/visible/);
  const canvas = page.locator(".upper-canvas");
  await canvas.scrollIntoViewIfNeeded();
  const b = await canvas.boundingBox();
  const k = b.width / 400; // sample pages are 400 × 600 pt
  const drag = async (x1, y1, x2, y2) => {
    await page.mouse.move(b.x + x1 * k, b.y + y1 * k);
    await page.mouse.down();
    for (let i = 1; i <= 5; i++) await page.mouse.move(b.x + (x1 + ((x2 - x1) * i) / 5) * k, b.y + (y1 + ((y2 - y1) * i) / 5) * k);
    await page.mouse.up();
  };
  // A filled rectangle exactly where it was dragged.
  await page.locator("#shapeFill").check();
  await page.locator('[data-tool="rectangle"]').click();
  await drag(200, 300, 300, 360);
  // A text box: the text wraps to its width.
  await page.locator('[data-tool="text"]').click();
  await drag(40, 150, 200, 160);
  await page.keyboard.type("Wrapped words stay inside the box that was dragged out here.");
  await page.keyboard.press("Escape");
  // Underline "PAGE ONE" (baseline 530 from the bottom) by dragging across it, then add a check mark.
  await page.locator('[data-tool="markUnderline"]').click();
  await drag(42, 62, 160, 63);
  await page.locator('[data-tool="check"]').click();
  await page.mouse.click(b.x + 60 * k, b.y + 420 * k);
  // Adding a page keeps everything editable instead of flattening it.
  await page.locator('[data-tool="select"]').click();
  await page.locator("#pageMenuButton").click();
  await page.locator("#addBlankPageButton").click();
  await expect(page.locator("#totalPages")).toHaveText("4");
  await expect(page.locator("#currentPage")).toHaveText("2");
  await page.locator("#previousPage").click();
  await expect(page.locator("#currentPage")).toHaveText("1");
  await page.locator("#undoButton").click(); // the check mark
  const download = page.waitForEvent("download"); await page.locator("#downloadPdfButton").click();
  const bytes = await fs.readFile(await (await download).path());
  const texts = await textInPdf(page, bytes);
  expect(texts).toHaveLength(4);
  expect(texts[0]).toContain("PAGE ONE");
  expect(texts[0]).toContain("Wrapped words");
  expect(texts[1]).toBe("");
  expect(texts[2]).toBe("PAGE TWO");
  expect(await pdfImages(bytes)).toEqual([]);
  expect(await pixelAt(page, bytes, 250 / 400, 330 / 600)).toEqual([253, 230, 138]);
  // Undo still works on page 1 after the reload: the check mark is gone.
  expect(await pixelAt(page, bytes, 60 / 400, 420 / 600)).toEqual([255, 255, 255]);
  expect(errors).toEqual([]);
});

test("the cover over edited text also hides dots and tails below the line, not the next line", async ({ page }) => {
  // White text on a dark banner with a mark 0.45 em under the baseline, like the dots under ي.
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const p = pdf.addPage([400, 600]);
  p.drawRectangle({ x: 0, y: 380, width: 400, height: 220, color: rgb(0.09, 0.2, 0.31) });
  p.drawText("Total 100", { x: 40, y: 500, size: 24, font, color: rgb(1, 1, 1) });
  p.drawRectangle({ x: 58, y: 487, width: 10, height: 3, color: rgb(1, 1, 1) });
  p.drawText("Next line", { x: 40, y: 462, size: 16, font, color: rgb(1, 1, 1) });
  const bytes = Buffer.from(await pdf.save());
  await page.goto("/en/editor");
  await page.locator("#pdfInput").setInputFiles({ name: "banner.pdf", mimeType: "application/pdf", buffer: bytes });
  await expect(page.locator("#editorLoading")).not.toHaveClass(/visible/);
  const b = await page.locator(".upper-canvas").boundingBox();
  const k = b.width / 400;
  await page.locator('[data-tool="editExisting"]').click();
  await page.locator(".upper-canvas").click({ position: { x: 60 * k, y: (600 - 500 - 8) * k } });
  await page.keyboard.type("Sum"); await page.keyboard.press("Escape");
  const download = page.waitForEvent("download"); await page.locator("#downloadPdfButton").click();
  const changed = await fs.readFile(await (await download).path());
  const [text] = await textInPdf(page, changed);
  expect(text).toContain("Sum 100");
  expect(text).toContain("Next line"); // the line below is untouched
  expect(text).not.toContain("Total");
  const banner = [Math.round(0.09 * 255), Math.round(0.2 * 255), Math.round(0.31 * 255)];
  const mark = await pixelAt(page, changed, 63 / 400, (600 - 488.5) / 600);
  mark.forEach((value, i) => expect(Math.abs(value - banner[i])).toBeLessThan(6));
});

// ---- image quality and compression -------------------------------------------------
async function makeJpeg(page, w, h, { quality = 0.92, marker = false } = {}) {
  const b64 = await page.evaluate(async ([w, h, q, marker]) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
    const img = g.createImageData(w, h); for (let i = 0; i < img.data.length; i += 4) { const n = Math.random() * 255; img.data[i] = n; img.data[i + 1] = 255 - n; img.data[i + 2] = (i / 4) % 255; img.data[i + 3] = 255; } g.putImageData(img, 0, 0);
    if (marker) { g.fillStyle = "#ff0000"; g.fillRect(0, 0, w / 4, h / 4); }
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
    const bytes = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s);
  }, [w, h, quality, marker]);
  return Buffer.from(b64, "base64");
}
function withExifOrientation(jpeg, value) {
  const tiff = [0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, value, 0, 0, 0, 0, 0, 0, 0];
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff], len = app1.length + 2;
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1, len >> 8, len & 255, ...app1]), jpeg.subarray(2)]);
}
async function pdfImages(bytes) {
  const { PDFName, PDFRawStream } = await import("pdf-lib");
  const doc = await PDFDocument.load(bytes);
  return [...doc.context.enumerateIndirectObjects()].map(([, o]) => o).filter((o) => o instanceof PDFRawStream && o.dict.get(PDFName.of("Subtype")) === PDFName.of("Image"))
    .map((o) => ({ w: o.dict.get(PDFName.of("Width")).asNumber(), h: o.dict.get(PDFName.of("Height")).asNumber(), bytes: o.contents }));
}
// Colour of the page at a relative point, rendered with pdf.js.
async function pixelAt(page, bytes, fx, fy) {
  return page.evaluate(async ([data, fx, fy]) => {
    const pdfjs = await import("/node_modules/pdfjs-dist/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "/node_modules/pdfjs-dist/build/pdf.worker.mjs";
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
    const p = await pdf.getPage(1); const vp = p.getViewport({ scale: 0.5 });
    const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
    await p.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
    const d = c.getContext("2d").getImageData(Math.floor(vp.width * fx), Math.floor(vp.height * fy), 1, 1).data;
    await pdf.destroy(); return [d[0], d[1], d[2]];
  }, [Array.from(bytes), fx, fy]);
}

test("images to PDF keeps the original JPEG bytes and honours EXIF rotation", async ({ page }) => {
  await page.goto("/images-to-pdf");
  const photo = await makeJpeg(page, 1200, 800, { marker: true });
  await page.locator("#pdfToolFile").setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(page.locator(".image-sort-card")).toHaveCount(1);
  await page.locator('[name="margin"]').selectOption("0");
  const plain = await processAndDownload(page);
  const [image] = await pdfImages(plain.bytes);
  expect([image.w, image.h]).toEqual([1200, 800]);
  expect(Buffer.compare(Buffer.from(image.bytes), photo)).toBe(0); // embedded unchanged

  // Orientation 6: the stored top-left (red) must appear at the top-right once rotated for display.
  await page.locator("#resetPdfTool").click();
  await page.locator("#pdfToolFile").setInputFiles({ name: "rotated.jpg", mimeType: "image/jpeg", buffer: withExifOrientation(photo, 6) });
  await page.locator('[name="pageSize"]').selectOption("image");
  const rotated = await processAndDownload(page);
  const doc = await PDFDocument.load(rotated.bytes);
  const { width, height } = doc.getPage(0).getSize();
  expect(height).toBeGreaterThan(width); // portrait after rotation
  const [r, g] = await pixelAt(page, rotated.bytes, 0.92, 0.08);
  expect(r).toBeGreaterThan(200); expect(g).toBeLessThan(60);
});

test("compression downsamples scanned pages, keeps text, and reports when nothing can be gained", async ({ page }) => {
  await page.goto("/en/compress-pdf");
  const scan = await makeJpeg(page, 2480, 3508, { quality: 0.92 }); // A4 at 300 DPI
  const pdf = await PDFDocument.create();
  for (let i = 0; i < 2; i++) { const im = await pdf.embedJpg(scan); const p = pdf.addPage([595.28, 841.89]); p.drawImage(im, { x: 0, y: 0, width: 595.28, height: 841.89 }); p.drawText(`SCAN PAGE ${i + 1}`, { x: 40, y: 800, size: 20 }); }
  const input = Buffer.from(await pdf.save());
  await page.locator("#pdfToolFile").setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer: input });
  await expect(page.locator(".file-summary")).toBeVisible();
  for (const [level, maxSide] of [["light", 2339], ["medium", 1754], ["strong", 1170]]) {
    await page.locator('[name="level"]').selectOption(level);
    const out = await processAndDownload(page);
    expect(out.bytes.length).toBeLessThan(input.length * 0.7);
    const images = await pdfImages(out.bytes);
    expect(images).toHaveLength(2);
    for (const im of images) expect(Math.max(im.w, im.h)).toBeLessThanOrEqual(maxSide);
    expect(await textInPdf(page, out.bytes)).toEqual(["SCAN PAGE 1", "SCAN PAGE 2"]);
  }
  // A text-only file cannot shrink: the original comes back with a notice.
  await page.locator("#resetPdfTool").click();
  await page.locator("#pdfToolFile").setInputFiles(upload());
  await expect(page.locator(".file-summary")).toBeVisible();
  const same = await processAndDownload(page);
  expect(same.bytes.length).toBeLessThanOrEqual(source.length);
  await expect(page.locator("#pdfToolResult")).toContainText(/already compact/);
});

test("compression also handles lossless (Flate) images", async ({ page }) => {
  await page.goto("/compress-pdf");
  const png = Buffer.from(await page.evaluate(async () => {
    const c = document.createElement("canvas"); c.width = 2000; c.height = 2800; const g = c.getContext("2d");
    const img = g.createImageData(2000, 2800); for (let i = 0; i < img.data.length; i += 4) { const n = Math.random() * 255; img.data[i] = n; img.data[i + 1] = n; img.data[i + 2] = 200; img.data[i + 3] = 255; } g.putImageData(img, 0, 0);
    const b = new Uint8Array(await (await new Promise((r) => c.toBlob(r, "image/png"))).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s);
  }), "base64");
  const pdf = await PDFDocument.create(); const im = await pdf.embedPng(png); pdf.addPage([595.28, 841.89]).drawImage(im, { x: 0, y: 0, width: 595.28, height: 841.89 });
  const input = Buffer.from(await pdf.save());
  await page.locator("#pdfToolFile").setInputFiles({ name: "flate.pdf", mimeType: "application/pdf", buffer: input });
  await expect(page.locator(".file-summary")).toBeVisible();
  await page.locator('[name="level"]').selectOption("medium");
  const out = await processAndDownload(page);
  expect(out.bytes.length).toBeLessThan(input.length * 0.5);
  const [r, g, b] = await pixelAt(page, out.bytes, 0.5, 0.5);
  expect(b).toBeGreaterThan(150); expect(Math.abs(r - g)).toBeLessThan(40); // colours survived decoding
});

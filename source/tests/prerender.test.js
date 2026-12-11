import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { prerender, localePath, sitemapXml } from "../scripts/prerender.mjs";

const template = `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta name="description" content="x" />
    <meta property="og:locale" content="ar" />
    <title>PDF Studio</title>
  </head>
  <body><div id="app"></div></body>
</html>`;

async function build() {
  const dist = await fs.mkdtemp(path.join(os.tmpdir(), "prerender-"));
  await fs.writeFile(path.join(dist, "index.html"), template);
  const written = await prerender(dist, "https://example.test");
  const read = (file) => fs.readFile(path.join(dist, file), "utf8");
  return { dist, written, read };
}

test("language paths: Arabic at the root, English and German prefixed", () => {
  assert.equal(localePath("home", "ar"), "/");
  assert.equal(localePath("merge-pdf", "ar"), "/merge-pdf");
  assert.equal(localePath("home", "en"), "/en/");
  assert.equal(localePath("merge-pdf", "de"), "/de/merge-pdf");
});

test("prerender writes every route in every language with its own head", async () => {
  const { dist, written, read } = await build();
  try {
    for (const file of ["index.html", "merge-pdf.html", "en/index.html", "en/merge-pdf.html", "de/index.html", "de/merge-pdf.html", "de/editor.html"]) assert.ok(written.includes(file), file);
    assert.equal(written.length % 3, 0);

    const ar = await read("merge-pdf.html");
    assert.match(ar, /<html lang="ar" dir="rtl">/);
    assert.match(ar, /<title>دمج PDF — PDF Studio<\/title>/);
    assert.match(ar, /<link rel="canonical" href="https:\/\/example\.test\/merge-pdf" \/>/);

    const en = await read("en/merge-pdf.html");
    assert.match(en, /<html lang="en" dir="ltr">/);
    assert.match(en, /<title>Merge PDF — PDF Studio<\/title>/);
    assert.match(en, /<meta property="og:locale" content="en_US" \/>/);
    assert.match(en, /<link rel="canonical" href="https:\/\/example\.test\/en\/merge-pdf" \/>/);
    for (const [lang, href] of [["ar", "/merge-pdf"], ["en", "/en/merge-pdf"], ["de", "/de/merge-pdf"], ["x-default", "/merge-pdf"]]) {
      assert.ok(en.includes(`<link rel="alternate" hreflang="${lang}" href="https://example.test${href}" />`), lang);
    }
    const faq = JSON.parse(en.match(/<script type="application\/ld\+json">(\{"@context":"https:\/\/schema.org","@type":"FAQPage".*?)<\/script>/)[1]);
    assert.equal(faq.inLanguage, "en");
    assert.match(faq.mainEntity[0].name, /[A-Za-z]/);
    assert.ok(en.includes('href="/en/split-pdf"'));

    const de = await read("de/index.html");
    assert.match(de, /<html lang="de" dir="ltr">/);
    assert.match(de, /<title>Alle PDF-Werkzeuge an einem Ort — PDF Studio<\/title>/);
    assert.match(de, /<link rel="canonical" href="https:\/\/example\.test\/de\/" \/>/);

    const sitemap = await read("sitemap.xml");
    assert.ok(sitemap.includes("<loc>https://example.test/de/merge-pdf</loc>"));
    assert.ok(sitemap.includes('<xhtml:link rel="alternate" hreflang="x-default" href="https://example.test/merge-pdf"/>'));
  } finally {
    await fs.rm(dist, { recursive: true, force: true });
  }
});

test("sitemap lists each URL once per language", () => {
  const xml = sitemapXml("https://example.test");
  assert.equal((xml.match(/<loc>https:\/\/example\.test\/en\/merge-pdf<\/loc>/g) || []).length, 1);
  assert.equal((xml.match(/<url>/g) || []).length % 3, 0);
});

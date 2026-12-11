// Writes one HTML file per route and language into dist/ so every page has its
// own lang/dir, title, description, canonical URL, hreflang alternates, social
// tags, structured data and a readable text body before JavaScript runs.
// Arabic lives at "/" (dist/merge-pdf.html), English at "/en/" (dist/en/...) and
// German at "/de/" (dist/de/...). The app replaces the body on boot.
import fs from "node:fs/promises";
import path from "node:path";
import translations from "../src/translations.json" with { type: "json" };
import { toolsData } from "../src/toolsData.ts";
import { toolContent } from "../src/toolContent.js";

export const LANGS = ["ar", "en", "de"];
export const DEFAULT_LANG = "ar";
const SITE_NAME = "PDF Studio";
const OG_LOCALE = { ar: "ar_AR", en: "en_US", de: "de_DE" };
const LANGUAGE_NAMES = { ar: "العربية", en: "English", de: "Deutsch" };

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
// JSON inside <script> must not be able to close the tag.
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

export function localePath(route, lang) {
  const prefix = lang === DEFAULT_LANG ? "" : `/${lang}`;
  return route === "home" ? `${prefix}/` : `${prefix}/${route}`;
}
const outputFile = (route, lang) => (lang === DEFAULT_LANG ? "" : `${lang}/`) + (route === "home" ? "index.html" : `${route}.html`);

export const ROUTES = ["home", "tools", "privacy", "contact", "editor", ...toolsData.map((tool) => tool.route)];

function pages(siteUrl, lang) {
  const t = (key) => translations[lang]?.[key] ?? translations.en[key] ?? key;
  const local = (value) => value?.[lang] ?? value?.en;
  const list = [
    { route: "home", h1: t("allToolsTitle"), title: t("allToolsTitle"), description: t("heroCopy") },
    { route: "tools", h1: t("allToolsTitle"), title: t("toolsHub"), description: t("allToolsCopy") },
    { route: "privacy", h1: t("privacyTitle"), title: t("privacy"), description: t("privacyLead") },
    { route: "contact", h1: t("contactTitle"), title: t("contact"), description: t("contactCopy") },
    { route: "editor", h1: t("pdfEditor"), title: t("pdfEditor"), description: t("pdfCardCopy") },
  ];
  for (const tool of toolsData) {
    const content = toolContent[tool.route];
    list.push({
      route: tool.route,
      h1: local(tool.title),
      title: local(tool.title),
      description: local(tool.description),
      steps: content ? local(content.steps) : [],
      faq: content ? local(content.faq) : [],
      tool,
    });
  }
  return list.map((page) => ({ ...page, lang, t, local, url: siteUrl + localePath(page.route, lang) }));
}

function structuredData(page, siteUrl) {
  const { t, lang } = page;
  const blocks = [];
  if (page.route === "home") {
    blocks.push({ "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: page.url, inLanguage: lang });
  }
  if (page.tool) {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: `${page.title} — ${SITE_NAME}`,
      url: page.url,
      description: page.description,
      inLanguage: lang,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (web browser)",
      browserRequirements: "Requires JavaScript",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    });
    blocks.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: t("home"), item: siteUrl + localePath("home", lang) },
        { "@type": "ListItem", position: 2, name: t("toolsHub"), item: siteUrl + localePath("tools", lang) },
        { "@type": "ListItem", position: 3, name: page.title, item: page.url },
      ],
    });
  }
  if (page.faq?.length) {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      inLanguage: lang,
      mainEntity: page.faq.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
    });
  }
  return blocks.map(jsonLd).join("\n    ");
}

// Every language version lists all versions (itself included) plus x-default, which is the Arabic root.
export function alternateLinks(route, siteUrl) {
  return [...LANGS.map((lang) => [lang, lang]), ["x-default", DEFAULT_LANG]].map(([hreflang, lang]) => ({ hreflang, href: siteUrl + localePath(route, lang) }));
}

function staticBody(page) {
  const { t, local, lang } = page;
  const steps = page.steps?.length ? `<section><h2>${escapeHtml(t("howToolWorks"))}</h2><ol>${page.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol></section>` : "";
  const faq = page.faq?.length ? `<section><h2>${escapeHtml(t("faq"))}</h2>${page.faq.map((item) => `<h3>${escapeHtml(item.q)}</h3><p>${escapeHtml(item.a)}</p>`).join("")}</section>` : "";
  const links = toolsData.map((tool) => `<li><a href="${localePath(tool.route, lang)}">${escapeHtml(local(tool.title))}</a></li>`).join("");
  const languages = LANGS.filter((code) => code !== lang).map((code) => `<a href="${localePath(page.route, code)}" hreflang="${code}" lang="${code}">${LANGUAGE_NAMES[code]}</a>`).join(" · ");
  return `<main class="page-main prerendered"><div class="page-intro container">
      <h1>${escapeHtml(page.h1)}</h1>
      <p>${escapeHtml(page.description)}</p>
      <p>${escapeHtml(t("clientPrivacyNotice"))}</p>
      ${steps}${faq}
      <nav aria-label="${escapeHtml(t("toolsHub"))}"><ul>${links}</ul></nav>
      <p>${languages}</p>
    </div></main>`;
}

function setMeta(html, attr, key, value) {
  const pattern = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`);
  const safe = escapeHtml(value);
  return pattern.test(html) ? html.replace(pattern, (_, start, end) => start + safe + end) : html.replace("</head>", `  <meta ${attr}="${key}" content="${safe}" />\n  </head>`);
}

export async function prerender(dist, siteUrl) {
  const template = await fs.readFile(path.join(dist, "index.html"), "utf8");
  if (!template.includes('<div id="app"></div>')) throw new Error("prerender: #app placeholder not found in dist/index.html");
  if (!/<meta\s+name="description"\s+content="/.test(template)) throw new Error("prerender: description meta not found");
  const htmlTag = /<html\s+lang="[^"]*"\s+dir="[^"]*">/;
  if (!htmlTag.test(template)) throw new Error("prerender: <html lang dir> not found");
  const written = [];
  for (const lang of LANGS) {
    for (const page of pages(siteUrl, lang)) {
      const fullTitle = `${page.title} — ${SITE_NAME}`;
      let html = template.replace(htmlTag, `<html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}">`);
      html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(fullTitle)}</title>`);
      html = setMeta(html, "name", "description", page.description);
      html = setMeta(html, "property", "og:title", fullTitle);
      html = setMeta(html, "property", "og:description", page.description);
      html = setMeta(html, "property", "og:url", page.url);
      html = setMeta(html, "property", "og:locale", OG_LOCALE[lang]);
      html = setMeta(html, "name", "twitter:title", fullTitle);
      html = setMeta(html, "name", "twitter:description", page.description);
      const alternates = alternateLinks(page.route, siteUrl).map(({ hreflang, href }) => `<link rel="alternate" hreflang="${hreflang}" href="${escapeHtml(href)}" />`).join("\n    ");
      html = html.replace("</head>", `  <link rel="canonical" href="${escapeHtml(page.url)}" />\n    ${alternates}\n    ${structuredData(page, siteUrl)}\n  </head>`);
      html = html.replace('<div id="app"></div>', `<div id="app">${staticBody(page)}</div>`);
      const file = outputFile(page.route, lang);
      await fs.mkdir(path.dirname(path.join(dist, file)), { recursive: true });
      await fs.writeFile(path.join(dist, file), html);
      written.push(file);
    }
  }
  await fs.writeFile(path.join(dist, "sitemap.xml"), sitemapXml(siteUrl));
  return written;
}

// Static copy of what sitemap.php serves, for hosts that do not run PHP.
export function sitemapXml(siteUrl) {
  const urls = ROUTES.flatMap((route) => LANGS.map((lang) => {
    const alternates = alternateLinks(route, siteUrl).map(({ hreflang, href }) => `\n    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${escapeHtml(href)}"/>`).join("");
    return `  <url>\n    <loc>${escapeHtml(siteUrl + localePath(route, lang))}</loc>${alternates}\n  </url>`;
  }));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
}

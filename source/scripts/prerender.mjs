// Writes one HTML file per route into dist/ so every page has its own
// title, description, canonical URL, social tags, structured data and a
// readable text body before JavaScript runs. The app replaces the body on boot.
import fs from "node:fs/promises";
import path from "node:path";
import translations from "../src/translations.json" with { type: "json" };
import { toolsData } from "../src/toolsData.ts";
import { toolContent } from "../src/toolContent.js";

const LANG = "ar";
const SITE_NAME = "PDF Studio";
const t = (key) => translations[LANG]?.[key] ?? translations.en[key] ?? key;
const local = (value) => value?.[LANG] ?? value?.en;

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
// JSON inside <script> must not be able to close the tag.
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
const routePath = (route) => (route === "home" ? "/" : `/${route}`);

function pages(siteUrl) {
  const list = [
    { route: "home", h1: t("allToolsTitle"), title: t("allToolsTitle"), description: t("heroCopy") },
    { route: "tools", h1: t("allToolsTitle"), title: t("toolsHub"), description: t("allToolsCopy") },
    { route: "privacy", h1: t("privacyTitle"), title: t("privacy"), description: t("privacyLead") },
    { route: "contact", h1: t("contactTitle"), title: t("contact"), description: t("contactCopy") },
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
  return list.map((page) => ({ ...page, url: siteUrl + routePath(page.route) }));
}

function structuredData(page, siteUrl) {
  const blocks = [];
  if (page.route === "home") {
    blocks.push({ "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: siteUrl + "/", inLanguage: ["ar", "en", "de"] });
  }
  if (page.tool) {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: `${page.title} — ${SITE_NAME}`,
      url: page.url,
      description: page.description,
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
        { "@type": "ListItem", position: 1, name: t("home"), item: siteUrl + "/" },
        { "@type": "ListItem", position: 2, name: t("toolsHub"), item: siteUrl + "/tools" },
        { "@type": "ListItem", position: 3, name: page.title, item: page.url },
      ],
    });
  }
  if (page.faq?.length) {
    blocks.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: page.faq.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
    });
  }
  return blocks.map(jsonLd).join("\n    ");
}

function staticBody(page) {
  const steps = page.steps?.length ? `<section><h2>${escapeHtml(t("howToolWorks"))}</h2><ol>${page.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol></section>` : "";
  const faq = page.faq?.length ? `<section><h2>${escapeHtml(t("faq"))}</h2>${page.faq.map((item) => `<h3>${escapeHtml(item.q)}</h3><p>${escapeHtml(item.a)}</p>`).join("")}</section>` : "";
  const links = toolsData.map((tool) => `<li><a href="${routePath(tool.route)}">${escapeHtml(local(tool.title))}</a></li>`).join("");
  return `<main class="page-main prerendered"><div class="page-intro container">
      <h1>${escapeHtml(page.h1)}</h1>
      <p>${escapeHtml(page.description)}</p>
      <p>${escapeHtml(t("clientPrivacyNotice"))}</p>
      ${steps}${faq}
      <nav aria-label="${escapeHtml(t("toolsHub"))}"><ul>${links}</ul></nav>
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
  const written = [];
  for (const page of pages(siteUrl)) {
    const fullTitle = `${page.title} — ${SITE_NAME}`;
    let html = template.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(fullTitle)}</title>`);
    html = setMeta(html, "name", "description", page.description);
    html = setMeta(html, "property", "og:title", fullTitle);
    html = setMeta(html, "property", "og:description", page.description);
    html = setMeta(html, "property", "og:url", page.url);
    html = setMeta(html, "property", "og:locale", "ar_AR");
    html = setMeta(html, "name", "twitter:title", fullTitle);
    html = setMeta(html, "name", "twitter:description", page.description);
    html = html.replace("</head>", `  <link rel="canonical" href="${escapeHtml(page.url)}" />\n    ${structuredData(page, siteUrl)}\n  </head>`);
    html = html.replace('<div id="app"></div>', `<div id="app">${staticBody(page)}</div>`);
    const file = page.route === "home" ? "index.html" : `${page.route}.html`;
    await fs.writeFile(path.join(dist, file), html);
    written.push(file);
  }
  return written;
}

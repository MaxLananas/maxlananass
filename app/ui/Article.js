import { el, escapeHTML, richText } from "./dom.js";
import { MUSEUM_ARTICLE } from "../lib/content.js";

export function renderArticle(lang) {
  const article = MUSEUM_ARTICLE[lang];
  const image = MUSEUM_ARTICLE.image;
  const section = el("section", "section section-article");
  section.dataset.station = "editorial";
  section.innerHTML = `
    <div class="article-grid">
      <aside class="article-aside">
        <p class="eyebrow"><span>03 — Editorial / object</span><span class="eyebrow-index">${lang === "fr" ? "Note de projet" : lang === "es" ? "Nota de proyecto" : "Project note"}</span></p>
        <h1 class="article-title">${escapeHTML(article.heading)}</h1>
        <p class="article-deck">${escapeHTML(article.description)}</p>
        <dl class="article-meta">
          <div><dt class="mono">Source</dt><dd>${escapeHTML(article.sourceLabel)}</dd></div>
          <div><dt class="mono">Credit</dt><dd>${escapeHTML(image.creator)}</dd></div>
          <div><dt class="mono">Object</dt><dd>${lang === "fr" ? "Minecraft / photographie" : lang === "es" ? "Minecraft / fotografía" : "Minecraft / photography"}</dd></div>
        </dl>
        <a class="button button-solid" href="${escapeHTML(article.sourceLabelUrl || "https://museum.toulouse-metropole.fr/")}" target="_blank" rel="noopener">${escapeHTML(article.sourceLabel)} <span aria-hidden="true">↗</span></a>
      </aside>
      <div class="article-main">
        <figure class="article-figure">
          <img src="${escapeHTML(image.src)}" alt="${escapeHTML(image.title[lang] || image.title.en)}" width="${image.width}" height="${image.height}" decoding="async">
          <figcaption>${escapeHTML(image.caption[lang] || image.caption.en)}</figcaption>
        </figure>
        <div class="article-body">
          ${article.sections.map((entry, index) => `
            <section class="article-section">
              <p class="article-number mono">${String(index + 1).padStart(2, "0")}</p>
              <h2>${escapeHTML(entry.title)}</h2>
              ${entry.paragraphs.map((paragraph) => `<p>${escapeHTML(paragraph)}</p>`).join("")}
            </section>
          `).join("")}
        </div>
      </div>
    </div>
    <footer class="article-foot">
      <p>${escapeHTML(image.copyrightNotice)}</p>
      <p>${richText(image.rightsLabel || "")}</p>
    </footer>
  `;
  return section;
}

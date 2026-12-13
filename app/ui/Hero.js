import { el, richText } from "./dom.js";
import { COPY, FILES, PROJECTS, LANGS, projectLeadImage, projectBySlug } from "../lib/content.js";

const SPECIMEN = "colorflow";

export function renderHero(lang) {
  const copy = COPY[lang]["/"];
  const project = projectBySlug(SPECIMEN);
  const lead = projectLeadImage(lang, project);
  const section = el("section", "section section-home");
  section.dataset.station = "home";
  section.innerHTML = `
    <div class="home-grid">
      <div class="home-copy">
        <p class="eyebrow eyebrow-line"><span>Portfolio</span><span class="eyebrow-index">01 / 06</span></p>
        <h1 class="hero-title" aria-label="MaxLananas">
          <span class="hero-line hero-line-top">MAX</span>
          <span class="hero-line hero-line-bottom"><span>LANA</span><span class="hero-line-accent">NAS</span></span>
        </h1>
        <div class="hero-rule" aria-hidden="true"></div>
        <p class="hero-role">${escapeHTML(copy.identity)}</p>
        <p class="hero-intro">${richText(copy.intro)}</p>
        <div class="hero-actions">
          <a class="button button-solid" href="/architecture/">${escapeHTML(copy.galleryHeading)} <span aria-hidden="true">↘</span></a>
          <a class="button" href="/software/">${escapeHTML(copy.projectsEyebrow)}</a>
        </div>
      </div>
      <aside class="hero-specimen" aria-label="Featured project: ${escapeHTML(project.name)}">
        <div class="specimen-plate">
          ${lead ? `<img src="${escapeHTML(lead.src)}" width="${lead.width}" height="${lead.height}" alt="${escapeHTML(project.name + " — " + copy.projectsEyebrow)}" fetchpriority="high" decoding="async">` : ""}
          <span class="specimen-corner specimen-corner-a"></span>
          <span class="specimen-corner specimen-corner-b"></span>
        </div>
        <div class="specimen-caption">
          <span class="mono">${escapeHTML(project.category)}</span>
          <a href="/project/${project.slug}/">${escapeHTML(project.name)} <span aria-hidden="true">↗</span></a>
        </div>
      </aside>
    </div>
    <div class="home-foot">
      <div class="home-counts">
        <span><strong>${FILES.length}</strong><span>${lang === "fr" ? "captures" : lang === "es" ? "capturas" : "captures"}</span></span>
        <span><strong>${PROJECTS.length}</strong><span>${lang === "fr" ? "projets" : lang === "es" ? "proyectos" : "projects"}</span></span>
        <span><strong>${LANGS.length}</strong><span>${lang === "fr" ? "langues" : lang === "es" ? "idiomas" : "languages"}</span></span>
      </div>
      <p class="scroll-hint"><span class="scroll-line" aria-hidden="true"></span>${lang === "fr" ? "Déplacer" : lang === "es" ? "Desplazar" : "Move"} / ${lang === "fr" ? "scroll" : lang === "es" ? "deslizar" : "scroll"}</p>
    </div>
  `;
  return section;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
}

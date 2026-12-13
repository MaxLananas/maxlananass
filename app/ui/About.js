import { el, escapeHTML, richText } from "./dom.js";
import { COPY, SITE } from "../lib/content.js";

export function renderAbout(lang) {
  const copy = COPY[lang]["/about/"];
  const home = COPY[lang]["/"];
  const section = el("section", "section section-about");
  section.dataset.station = "about";
  section.innerHTML = `
    <header class="about-head">
      <p class="eyebrow"><span>04 — About / practice</span><span class="eyebrow-index">${lang === "fr" ? "Profil" : lang === "es" ? "Perfil" : "Profile"}</span></p>
      <h1 class="about-title">${escapeHTML(copy.p1.split(".")[0] || copy.p1)}</h1>
      <p class="about-lead">${richText(copy.p2)}</p>
    </header>
    <div class="about-grid">
      <div class="about-columns">
        <section class="about-block"><p class="mono">01</p><h2>${escapeHTML(copy.s1Title)}</h2><p>${richText(copy.s1)}</p></section>
        <section class="about-block"><p class="mono">02</p><h2>${escapeHTML(copy.s2Title)}</h2><p>${richText(copy.s2a)}</p><p>${richText(copy.s2b)}</p><p>${richText(copy.s2c)}</p></section>
        <section class="about-block"><p class="mono">03</p><h2>${escapeHTML(copy.s3Title)}</h2><ul class="profile-list">${copy.s3Items.map((item) => `<li><span>${escapeHTML(item.label)}</span><small>${escapeHTML(item.text)}</small></li>`).join("")}</ul><p>${richText(copy.s3Note)}</p></section>
        <section class="about-block about-block-last"><p class="mono">04</p><h2>${escapeHTML(copy.s4Title)}</h2><p>${escapeHTML(copy.s4)}</p><p class="image-rights">${escapeHTML(copy.imageRights)}</p></section>
      </div>
      <aside class="about-side">
        <div class="about-card">
          <p class="mono">Practice</p>
          <ul class="practice-list">
            <li><span>01</span>Minecraft architecture</li>
            <li><span>02</span>Software development</li>
            <li><span>03</span>Interfaces & tools</li>
          </ul>
        </div>
        <div class="about-card">
          <p class="mono">${lang === "fr" ? "Méthode" : lang === "es" ? "Método" : "Process"}</p>
          <ol class="process-list">${home.process.map((step) => `<li><span class="mono">${String(home.process.indexOf(step) + 1).padStart(2, "0")}</span><div><strong>${escapeHTML(step.title)}</strong><p>${escapeHTML(step.text)}</p></div></li>`).join("")}</ol>
        </div>
        <div class="about-card about-card-links">
          <p class="mono">${lang === "fr" ? "Profils" : lang === "es" ? "Perfiles" : "Profiles"}</p>
          <a href="${SITE.github}" target="_blank" rel="noopener">GitHub ↗</a>
          <a href="${SITE.modrinth}" target="_blank" rel="noopener">Modrinth ↗</a>
          <a href="${SITE.instagram}" target="_blank" rel="noopener">Instagram ↗</a>
          <a href="${SITE.discord}" target="_blank" rel="noopener">Discord ↗</a>
        </div>
      </aside>
    </div>
  `;
  return section;
}

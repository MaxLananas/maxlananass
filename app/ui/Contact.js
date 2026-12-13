import { el, escapeHTML } from "./dom.js";
import { COPY, SITE } from "../lib/content.js";

export function renderContact(lang) {
  const copy = COPY[lang]["/"];
  const section = el("section", "section section-contact");
  section.dataset.station = "contact";
  section.innerHTML = `
    <div class="contact-grid">
      <div class="contact-copy">
        <p class="eyebrow"><span>05 — Contact</span><span class="eyebrow-index">${lang === "fr" ? "Nouveau projet" : lang === "es" ? "Nuevo proyecto" : "New project"}</span></p>
        <h1 class="contact-title">${escapeHTML(copy.contactHeading)}</h1>
        <p class="contact-intro">${escapeHTML(copy.contactIntro)}</p>
        <div class="contact-actions">
          <a class="button button-solid" href="${SITE.discord}" target="_blank" rel="noopener">${escapeHTML(copy.contactCta)} <span aria-hidden="true">↗</span></a>
          <a class="button" href="${SITE.github}" target="_blank" rel="noopener">GitHub ↗</a>
          <a class="button" href="${SITE.modrinth}" target="_blank" rel="noopener">Modrinth ↗</a>
          <a class="button" href="${SITE.instagram}" target="_blank" rel="noopener">Instagram ↗</a>
        </div>
        <p class="contact-note">${escapeHTML(copy.contactNote)}</p>
      </div>
      <aside class="contact-side">
        <div class="contact-card">
          <p class="mono">${lang === "fr" ? "Périmètre" : lang === "es" ? "Alcance" : "Scope"}</p>
          <ul class="service-list">${copy.services.map((service) => `<li><span>${escapeHTML(service.title)}</span><small>${escapeHTML(service.text)}</small></li>`).join("")}</ul>
        </div>
        <div class="contact-card">
          <p class="mono">${lang === "fr" ? "Pour un devis" : lang === "es" ? "Para un presupuesto" : "For a quote"}</p>
          <ol class="brief-list">
            <li>${lang === "fr" ? "Le lieu ou le thème" : lang === "es" ? "El lugar o el tema" : "The place or theme"}</li>
            <li>${lang === "fr" ? "L’échelle et l’usage" : lang === "es" ? "La escala y el uso" : "Scale and intended use"}</li>
            <li>${lang === "fr" ? "Le format de livraison" : lang === "es" ? "El formato de entrega" : "The delivery format"}</li>
          </ol>
        </div>
      </aside>
    </div>
    <footer class="contact-foot">
      <p>${lang === "fr" ? "Portfolio personnel indépendant. Les créations présentées restent la propriété de leurs auteurs respectifs." : lang === "es" ? "Portfolio personal independiente. Las creaciones presentadas siguen siendo propiedad de sus respectivos autores." : "Independent personal portfolio. All creations remain the property of their respective owners."}</p>
    </footer>
  `;
  return section;
}

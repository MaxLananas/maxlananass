import { $, $$, escapeHTML } from "./dom.js";
import { openModal } from "./Modal.js";
import {
  projectBySlug, projectText, projectMediaFor, projectLeadImage, projectImageVariants,
  projectGalleryItems, galleryOriginal, creditFor, localizedPath, PROJECTS, projectBySlug as lookup, assetUrl,
} from "../lib/content.js";

export function openProject(slug, lang = "en") {
  const project = lookup(slug);
  if (!project) return;
  const text = projectText(lang, project);
  const media = projectMediaFor(lang, project);
  const lead = projectLeadImage(lang, project);
  const mediaMarkup = mediaMarkupFor(project, media, lead, lang);
  const related = text.related.map((relatedSlug) => {
    const item = lookup(relatedSlug);
    return item ? `<a class="related-chip" href="${escapeHTML(localizedPath(lang, `/project/${item.slug}/`))}" data-related="${item.slug}">${escapeHTML(item.name)} <span aria-hidden="true">↗</span></a>` : "";
  }).join("");
  const sourceLinks = [
    text.launch ? `<a class="button button-solid" href="${escapeHTML(text.launch.url)}" target="_blank" rel="noopener">${escapeHTML(text.launch.label)} <span aria-hidden="true">↗</span></a>` : "",
    text.repo ? `<a class="button" href="${escapeHTML(text.repo)}" target="_blank" rel="noopener">Public repository <span aria-hidden="true">↗</span></a>` : "",
    text.source?.url ? `<a class="button" href="${escapeHTML(text.source.url)}" target="_blank" rel="noopener">${escapeHTML(text.source.label)} <span aria-hidden="true">↗</span></a>` : "",
  ].filter(Boolean).join("");
  const bteNote = project.bte ? `<p class="project-note project-note-bte"><span class="mono">Attribution</span> Work made within BuildTheEarth France. This page documents a contribution and does not claim sole authorship of the wider world.</p>` : "";
  const html = `
    <button class="modal-close" data-close aria-label="Close project">×</button>
    <header class="project-head">
      <p class="mono project-kicker">${escapeHTML(text.kind)} / ${escapeHTML(text.category)}</p>
      <p class="mono project-index">${escapeHTML(text.collection)} — ${String(PROJECTS.indexOf(project) + 1).padStart(2, "0")}</p>
    </header>
    <div class="project-body">
      <div class="project-visual">
        ${mediaMarkup}
        ${project.video ? `<div class="project-video"><video controls preload="metadata" poster="${escapeHTML(assetUrl("assets/video/iprof-poster-fe96dccdb19c24ab.jpg"))}" src="${escapeHTML(assetUrl("assets/video/iprof-d88d16fa821d2b01.mp4"))}"></video><p class="mono">${escapeHTML(lang === "fr" ? "Chargement à la demande" : lang === "es" ? "Carga bajo demanda" : "Loaded on request")}</p></div>` : ""}
      </div>
      <div class="project-content">
        <h1>${escapeHTML(text.name)}</h1>
        <p class="project-summary">${escapeHTML(text.summary)}</p>
        <div class="project-section"><h2 class="mono">${lang === "fr" ? "Présentation" : lang === "es" ? "Descripción" : "Overview"}</h2><div class="prose">${text.intro.map((paragraph) => `<p>${escapeHTML(paragraph)}</p>`).join("")}</div></div>
        <div class="project-section"><h2 class="mono">${lang === "fr" ? "Ce que fait le projet" : lang === "es" ? "Qué hace el proyecto" : "What it does"}</h2><ol class="feature-list">${text.features.map((feature) => `<li>${escapeHTML(feature)}</li>`).join("")}</ol></div>
        ${text.requirements ? `<div class="project-section"><h2 class="mono">${lang === "fr" ? "Environnement" : lang === "es" ? "Requisitos" : "Environment"}</h2><p>${escapeHTML(text.requirements)}</p></div>` : ""}
        ${text.usage ? `<div class="project-section"><h2 class="mono">${lang === "fr" ? "Usage" : lang === "es" ? "Uso" : "Usage"}</h2><p>${escapeHTML(text.usage)}</p></div>` : ""}
        ${text.limits ? `<div class="project-section project-limits"><h2 class="mono">${lang === "fr" ? "Limites" : lang === "es" ? "Límites" : "Limits"}</h2><p>${escapeHTML(text.limits)}</p></div>` : ""}
        ${bteNote}
        <div class="project-sources"><h2 class="mono">${lang === "fr" ? "Sources" : lang === "es" ? "Fuentes" : "Sources"}</h2><div class="source-links">${sourceLinks || `<p>${lang === "fr" ? "Aucune source externe documentée." : lang === "es" ? "No hay fuente externa documentada." : "No external source documented."}</p>`}</div></div>
        ${related ? `<div class="project-related"><h2 class="mono">${lang === "fr" ? "Travaux liés" : lang === "es" ? "Trabajos relacionados" : "Related work"}</h2><div class="related-list">${related}</div></div>` : ""}
      </div>
    </div>
  `;
  openModal({ html, className: "project-modal", label: text.name, focusSelector: ".modal-close" });
  const modal = $(".project-modal");
  modal?.addEventListener("click", (event) => {
    const related = event.target.closest("[data-related]");
    if (related) { openProject(related.dataset.related, lang); return; }
    const close = event.target.closest("[data-close]");
    if (close) closeModal();
  });
  const mediaRoot = $(".project-visual", modal);
  mediaRoot?.addEventListener("click", (event) => {
    const thumb = event.target.closest("[data-media]");
    if (!thumb) return;
    const key = thumb.dataset.media;
    const entry = media.find((item) => item.key === key);
    const manifest = entry?.manifest;
    const variant = manifest?.variants.find((item) => item.format === "webp" && item.width >= 1280) || manifest?.variants.at(-1);
    const image = $(".project-main-image", mediaRoot);
    if (image && variant) {
      image.src = assetUrl(variant.path);
      image.alt = entry.alt || text.name;
      const caption = $(".project-image-caption", mediaRoot);
      if (caption) caption.textContent = entry.title || key;
      $$(".project-thumb", mediaRoot).forEach((node) => node.classList.toggle("is-active", node === thumb));
    }
  });
  if (project.video) {
    const video = $("video", modal);
    if (video) video.addEventListener("click", (event) => event.stopPropagation());
  }
  history.replaceState({ path: localizedPath(lang, `/project/${project.slug}/`) }, "", localizedPath(lang, `/project/${project.slug}/`));
}

function mediaMarkupFor(project, media, lead, lang) {
  if (lead && lead.src) {
    const variants = projectImageVariants(lead.key);
    const image = variants ? `<picture><source type="image/avif" srcset="${escapeHTML(variants.avif)}"><img class="project-main-image" src="${escapeHTML(lead.src)}" srcset="${escapeHTML(variants.webp)}" sizes="100vw" alt="${escapeHTML(project.name + " — " + (lead.key === "iprof-overview" ? "Presentation" : lead.key))}" width="${lead.width}" height="${lead.height}" fetchpriority="high" decoding="async"></picture>` : `<img class="project-main-image" src="${escapeHTML(lead.src)}" alt="${escapeHTML(project.name)}" width="${lead.width}" height="${lead.height}" decoding="async">`;
    const thumbs = media.length > 1 ? `<div class="project-strip">${media.map((entry, index) => {
      const variant = entry.manifest?.variants.find((item) => item.format === "webp" && item.width >= 640) || entry.manifest?.variants.find((item) => item.format === "avif" && item.width >= 640) || entry.manifest?.variants.at(-1);
      return variant ? `<button type="button" class="project-thumb${index === 0 ? " is-active" : ""}" data-media="${entry.key}" aria-label="${escapeHTML(entry.title || entry.key)}"><img src="${escapeHTML(assetUrl(variant.path))}" alt="" loading="lazy" decoding="async"></button>` : "";
    }).join("")}</div>` : "";
    return `<div class="project-media">${image}${thumbs}${media.length > 1 ? `<p class="project-image-caption mono"></p>` : ""}</div>`;
  }
  if (project.images?.length) {
    const galleryItems = projectGalleryItems(project);
  return `<div class="project-media project-gallery">${project.images.map((name, index) => {
      const item = galleryItems[index];
      const credit = item ? creditFor(item, lang) : null;
      return `<figure class="project-figure"><img src="${escapeHTML(galleryOriginal(item || { name }))}" alt="${escapeHTML(name)}" loading="lazy" decoding="async"><figcaption class="mono">${escapeHTML(credit ? `${credit.text} ${credit.linkText}` : name)}</figcaption></figure>`;
    }).join("")}</div>`;
  }
  return specimenMarkup(project);
}

function specimenMarkup(project) {
  const initials = project.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase();
  const language = project.language || "—";
  const application = project.application || project.kind || "—";
  return `<div class="specimen">
    <div class="specimen-head"><span class="mono">Specimen</span><span class="mono">${escapeHTML(project.kind)}</span></div>
    <div class="specimen-grid">
      <div class="specimen-mark">${escapeHTML(initials)}</div>
      <div class="specimen-meta">
        <p class="mono">${escapeHTML(project.category)}</p>
        <p class="mono">${escapeHTML(language)}</p>
        <p class="mono">${escapeHTML(application)}</p>
      </div>
    </div>
    <div class="specimen-lines" aria-hidden="true"><span></span><span></span><span></span></div>
  `;
}


import { $, $$, el, escapeHTML, richText } from "./dom.js";
import {
  COPY, FILES, galleryPages, filterGallery, galleryItemLabel, galleryDate, creditFor,
  galleryOriginal, assetUrl,
} from "../lib/content.js";

const PAGE_SIZE = 16;
let lightboxCleanup = null;
let lightboxPreviousUrl = "";

export function renderGallery(lang, params = {}) {
  const copy = COPY[lang]["/builds/"];
  const heading = copy.galleryHeading || COPY[lang]["/"].galleryHeading || "The archive";
  const section = el("section", "section section-gallery");
  section.dataset.station = "architecture";
  section.innerHTML = `
    <header class="section-head gallery-head">
      <p class="eyebrow"><span>01 — Minecraft architecture</span><span class="eyebrow-index">${lang === "fr" ? "Archives" : lang === "es" ? "Archivo" : "Archive"}</span></p>
      <h1 class="section-title">${escapeHTML(heading)}</h1>
      <div class="section-intro">
        <p>${escapeHTML(copy.intro1.replace("{first}", "001").replace("{last}", String(FILES.length).padStart(3, "0")).replace("{total}", String(FILES.length)))}</p>
        <p>${richText(copy.intro2)}</p>
      </div>
    </header>
    <div class="gallery-toolbar" data-no-nav>
      <div class="tabs" role="group" aria-label="${lang === "fr" ? "Filtrer les captures" : lang === "es" ? "Filtrar capturas" : "Filter captures"}">
        <button type="button" class="tab is-active" data-filter="all" aria-pressed="true">${lang === "fr" ? "Toutes" : lang === "es" ? "Todas" : "All"}</button>
        <button type="button" class="tab" data-filter="original" aria-pressed="false">${lang === "fr" ? "Originales" : lang === "es" ? "Originales" : "Originals"}</button>
        <button type="button" class="tab" data-filter="collab" aria-pressed="false">${lang === "fr" ? "Collaborations" : lang === "es" ? "Colaboraciones" : "Collaborations"}</button>
      </div>
      <label class="search-field">
        <span class="mono">${lang === "fr" ? "Rechercher" : lang === "es" ? "Buscar" : "Search"}</span>
        <input type="search" value="${escapeHTML(params.query || "")}" placeholder="${lang === "fr" ? "tag, lieu, fichier…" : lang === "es" ? "etiqueta, lugar, archivo…" : "tag, place, file…"}" autocomplete="off" aria-label="${lang === "fr" ? "Rechercher les captures" : lang === "es" ? "Buscar capturas" : "Search captures"}">
      </label>
      <p class="gallery-count mono" aria-live="polite"></p>
    </div>
    <div class="gallery-grid" id="gallery-grid" data-no-nav></div>
    <footer class="gallery-foot">
      <div class="credits-note">
        <h2 class="mono">${escapeHTML(copy.creditsTitle)}</h2>
        <p>${escapeHTML(copy.credits1)}</p>
        <p>${richText(copy.credits2)}</p>
      </div>
      <div class="pagination" role="group" aria-label="${lang === "fr" ? "Pages de la galerie" : lang === "es" ? "Páginas de la galería" : "Gallery pages"}">
        <button type="button" class="button" data-page="-1">${lang === "fr" ? "Précédent" : lang === "es" ? "Anterior" : "Previous"}</button>
        <p class="pagination-label mono"></p>
        <button type="button" class="button" data-page="1">${lang === "fr" ? "Suivant" : lang === "es" ? "Suivante" : "Next"}</button>
      </div>
    </footer>
  `;
  const state = { lang, query: params.query || "", filter: params.filter || "all", page: params.page || 1, timer: null, result: null };
  const grid = $(".gallery-grid", section);
  const count = $(".gallery-count", section);
  const paginationLabel = $(".pagination-label", section);
  const tabs = $$(".tab", section);
  const search = $("input[type=search]", section);

  function renderGrid() {
    const result = filterGallery({ lang, query: state.query, filter: state.filter, page: state.page });
    state.result = result;
    if (!result.items.length) {
      grid.innerHTML = `<p class="gallery-empty">${escapeHTML(COPY[lang]["/"].empty || copy.empty)}</p>`;
    } else {
      grid.innerHTML = result.items.map((item) => plateMarkup(item)).join("");
      $$(".plate", grid).forEach((plate) => plate.setAttribute("tabindex", "0"));
    }
    count.textContent = `${result.start}–${result.end} / ${result.total}`;
    paginationLabel.textContent = `${result.page} / ${result.pages}`;
    $$("[data-page]", section).forEach((button) => {
      const direction = Number(button.dataset.page);
      button.disabled = direction < 0 ? result.page <= 1 : result.page >= result.pages;
    });
    tabs.forEach((tab) => {
      const active = tab.dataset.filter === state.filter;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", String(active));
    });
  }

  function plateMarkup(item) {
    const credit = creditFor(item, lang);
    const label = galleryItemLabel(lang, item);
    const date = galleryDate(lang, item);
    const creditMarkup = credit ? `
      <a class="plate-credit" href="${escapeHTML(credit.linkUrl || "#")}" ${credit.linkUrl ? 'target="_blank" rel="noopener"' : ""}>
        ${credit.logo ? `<img src="${escapeHTML(assetUrl(credit.logo))}" alt="" width="18" height="18">` : ""}
        <span>${escapeHTML(credit.text)} ${escapeHTML(credit.linkText)}${credit.linkUrl ? " ↗" : ""}</span>
      </a>` : "";
    return `
      <article class="plate" data-index="${item.index}">
        <div class="plate-media">
          <img src="${escapeHTML(galleryOriginal(item))}" alt="${escapeHTML(label)}" loading="lazy" decoding="async" width="1200" height="800">
          <span class="plate-number mono">${String(item.index + 1).padStart(3, "0")}</span>
          ${creditMarkup}
        </div>
        <div class="plate-meta">
          <h3>${escapeHTML(label)}</h3>
          <p class="mono">${escapeHTML(date || item.name)}${date ? " · " : ""}${escapeHTML(item.name)}</p>
        </div>
      </article>
    `;
  }

  tabs.forEach((tab) => tab.addEventListener("click", () => {
    state.filter = tab.dataset.filter;
    state.page = 1;
    renderGrid();
    updateUrl();
  }));
  search.addEventListener("input", () => {
    clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      state.query = search.value.trim();
      state.page = 1;
      renderGrid();
      updateUrl();
    }, 180);
  });
  $$("[data-page]", section).forEach((button) => button.addEventListener("click", () => {
    const pages = state.result?.pages || 1;
    state.page = Math.max(1, Math.min(pages, state.page + Number(button.dataset.page)));
    renderGrid();
    updateUrl();
  }));
  grid.addEventListener("click", (event) => {
    const plate = event.target.closest(".plate");
    if (plate) openLightbox(Number(plate.dataset.index), lang);
  });
  grid.addEventListener("keydown", (event) => {
    const plate = event.target.closest(".plate");
    if (!plate) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openLightbox(Number(plate.dataset.index), lang);
    }
  });

  renderGrid();
  updateUrl();

  function updateUrl() {
    const params = new URLSearchParams();
    if (state.page > 1) params.set("page", String(state.page));
    if (state.filter !== "all") params.set("filter", state.filter);
    if (state.query) params.set("q", state.query);
    const query = params.toString();
    history.replaceState({ path: `${location.pathname}${query ? `?${query}` : ""}` }, "", `${location.pathname}${query ? `?${query}` : ""}`);
  }

  if (params.index != null) {
    const index = Math.min(FILES.length - 1, Math.max(0, Number(params.index) || 0));
    setTimeout(() => openLightbox(index, lang), 140);
  }
  section._update = (next = {}) => {
    if (next.query !== undefined) state.query = next.query;
    if (next.filter !== undefined) state.filter = next.filter;
    if (next.page !== undefined) state.page = next.page;
    if (next.index !== undefined && next.index !== null) {
      setTimeout(() => openLightbox(Number(next.index), lang), 80);
    }
    if (search.value !== state.query) search.value = state.query;
    renderGrid();
  };
  return section;
}

export function openLightbox(index, lang = "en") {
  const modalRoot = $("#modal-root");
  if (!modalRoot) return;
  const item = FILES[index];
  if (!item) return;
  closeLightbox({ restoreUrl: false });
  if (!lightboxPreviousUrl) lightboxPreviousUrl = `${location.pathname}${location.search}`;
  const credit = creditFor(item, lang);
  const label = galleryItemLabel(lang, item);
  const date = galleryDate(lang, item);
  modalRoot.innerHTML = `
    <div class="modal lightbox" data-modal-open data-no-nav role="dialog" aria-modal="true" aria-label="${escapeHTML(label)}">
      <button class="modal-close" data-close aria-label="${lang === "fr" ? "Fermer" : lang === "es" ? "Cerrar" : "Close"}">×</button>
      <div class="lightbox-stage">
        <img src="${escapeHTML(galleryOriginal(item))}" alt="${escapeHTML(label)}" decoding="async">
      </div>
      <div class="lightbox-meta">
        <div>
          <p class="mono lightbox-index">${String(index + 1).padStart(3, "0")} / ${String(FILES.length).padStart(3, "0")}</p>
          <h2>${escapeHTML(label)}</h2>
          <p class="mono">${escapeHTML(date || item.name)} · ${escapeHTML(item.name)}</p>
        </div>
        <div class="lightbox-actions">
          ${credit ? `<p class="mono">${escapeHTML(credit.text)} ${escapeHTML(credit.linkText)}${credit.linkUrl ? " ↗" : ""}</p>` : ""}
          <a class="button" href="${escapeHTML(galleryOriginal(item))}" target="_blank" rel="noopener">${lang === "fr" ? "Original" : lang === "es" ? "Original" : "Original"} ↗</a>
        </div>
      </div>
      <div class="lightbox-nav">
        <button class="button" data-lightbox="-1">${lang === "fr" ? "Précédente" : lang === "es" ? "Anterior" : "Previous"}</button>
        <button class="button" data-lightbox="1">${lang === "fr" ? "Suivante" : lang === "es" ? "Suivante" : "Next"}</button>
      </div>
    </div>
  `;
  document.body.classList.add("modal-open");
  const modal = $(".modal", modalRoot);
  const focusable = () => $$('button, a[href], [tabindex]:not([tabindex="-1"])', modal).filter((node) => !node.disabled);
  const close = () => closeLightbox();
  const onKeyDown = (event) => {
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    if (event.key === "ArrowLeft") { event.preventDefault(); const next = index - 1; if (next >= 0) openLightbox(next, lang); return; }
    if (event.key === "ArrowRight") { event.preventDefault(); const next = index + 1; if (next < FILES.length) openLightbox(next, lang); return; }
    if (event.key === "Tab") {
      const nodes = focusable();
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  };
  document.addEventListener("keydown", onKeyDown);
  lightboxCleanup = () => {
    document.removeEventListener("keydown", onKeyDown);
    document.body.classList.remove("modal-open");
  };
  modal.addEventListener("click", (event) => {
    if (event.target === modal || event.target.closest("[data-close]")) { close(); return; }
    const nav = event.target.closest("[data-lightbox]");
    if (nav) {
      const next = index + Number(nav.dataset.lightbox);
      if (next >= 0 && next < FILES.length) openLightbox(next, lang);
    }
  });
  modal.querySelector(".modal-close")?.focus();
  history.replaceState({ path: `${location.pathname}?index=${index}` }, "", `${location.pathname}?index=${index}`);
}

export function closeLightbox({ restoreUrl = true } = {}) {
  const modalRoot = $("#modal-root");
  lightboxCleanup?.();
  lightboxCleanup = null;
  if (modalRoot) modalRoot.innerHTML = "";
  document.body.classList.remove("modal-open");
  if (restoreUrl && lightboxPreviousUrl) {
    history.replaceState({ path: lightboxPreviousUrl }, "", lightboxPreviousUrl);
    lightboxPreviousUrl = "";
  }
}

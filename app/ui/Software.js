import { $, $$, el, escapeHTML } from "./dom.js";
import { openProject } from "./ProjectModal.js";
import {
  COPY, PROJECTS, projectText, projectLeadImage, projectBySlug,
  galleryOriginal, creditFor,
} from "../lib/content.js";

const FEATURED = new Set(["iprof-redesign", "sentinel", "maxos"]);

export function renderSoftware(lang, params = {}) {
  const copy = COPY[lang]["/projects/"];
  const homeCopy = COPY[lang]["/"];
  const section = el("section", "section section-software");
  section.dataset.station = "software";
  section.innerHTML = `
    <header class="section-head software-head">
      <p class="eyebrow"><span>02 — Software / interfaces</span><span class="eyebrow-index">${lang === "fr" ? "Laboratoire" : lang === "es" ? "Laboratorio" : "Lab"}</span></p>
      <h1 class="section-title">${escapeHTML(homeCopy.projectsHeading)}</h1>
      <div class="section-intro"><p>${escapeHTML(copy.intro)}</p></div>
    </header>
    <div class="software-toolbar" data-no-nav>
      <div class="tabs" role="group" aria-label="Project filters">
        <button type="button" class="tab is-active" data-filter="all" aria-pressed="true">All</button>
        <button type="button" class="tab" data-filter="release" aria-pressed="false">Published</button>
        <button type="button" class="tab" data-filter="lab" aria-pressed="false">Lab</button>
        <button type="button" class="tab" data-filter="bte" aria-pressed="false">BuildTheEarth</button>
        <button type="button" class="tab" data-filter="design" aria-pressed="false">${lang === "fr" ? "Interface" : lang === "es" ? "Interfaz" : "Design"}</button>
      </div>
      <label class="search-field">
        <span class="mono">${lang === "fr" ? "Rechercher" : lang === "es" ? "Buscar" : "Search"}</span>
        <input type="search" value="${escapeHTML(params.query || "")}" placeholder="${lang === "fr" ? "projet, langage, plateforme…" : lang === "es" ? "proyecto, lenguaje, plataforma…" : "project, language, platform…"}" autocomplete="off" aria-label="Search projects">
      </label>
      <p class="software-count mono" aria-live="polite"></p>
    </div>
    <div class="software-grid" id="software-grid" data-no-nav></div>
    <footer class="software-foot">
      <p>${escapeHTML(copy.labTitle)}</p>
      <p>${escapeHTML(copy.refsTitle)}</p>
      <a class="button" href="https://modrinth.com/user/maxlananass" target="_blank" rel="noopener">${lang === "fr" ? "Toutes mes versions sur Modrinth" : lang === "es" ? "Todos mis lanzamientos en Modrinth" : "All releases on Modrinth"} <span aria-hidden="true">↗</span></a>
    </footer>
  `;
  const state = { lang, query: params.query || "", filter: "all", result: [] };
  const grid = $("#software-grid", section);
  const count = $(".software-count", section);
  const tabs = $$(".tab", section);
  const search = $("input[type=search]", section);

  function filtered() {
    const term = state.query.trim().toLowerCase();
    return PROJECTS.map((project) => ({ project, text: projectText(lang, project) })).filter(({ project, text }) => {
      if (state.filter === "release" && project.collection !== "release") return false;
      if (state.filter === "lab" && project.collection !== "lab") return false;
      if (state.filter === "bte" && !project.bte) return false;
      if (state.filter === "design" && project.kind !== "design") return false;
      if (!term) return true;
      return `${project.name} ${text.summary} ${text.category} ${text.language} ${project.application || ""}`.toLowerCase().includes(term);
    });
  }

  function render() {
    state.result = filtered();
    grid.innerHTML = state.result.map(({ project, text }, index) => cardMarkup(project, text, index)).join("");
    count.textContent = `${state.result.length} ${lang === "fr" ? "projets" : lang === "es" ? "proyectos" : "projects"}`;
    tabs.forEach((tab) => {
      const active = tab.dataset.filter === state.filter;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", String(active));
    });
    $$(".project-card", grid).forEach((card) => card.setAttribute("tabindex", "0"));
  }

  function cardMarkup(project, text, index) {
    const lead = projectLeadImage(lang, project);
    const featured = FEATURED.has(project.slug);
    const media = lead ? `<img src="${escapeHTML(lead.src)}" alt="${escapeHTML(project.name)}" loading="lazy" decoding="async" width="${lead.width}" height="${lead.height}">` : project.images?.length ? `<img src="${escapeHTML(galleryOriginal({ name: project.images[0] }))}" alt="${escapeHTML(project.name)}" loading="lazy" decoding="async">` : patternMarkup(project, index);
    const tags = [project.language, project.platform, project.application].filter(Boolean).slice(0, 2);
    return `
      <article class="project-card${featured ? " is-featured" : ""}" data-slug="${project.slug}">
        <div class="project-card-top"><span class="mono">${String(PROJECTS.indexOf(project) + 1).padStart(2, "0")}</span><span class="mono">${escapeHTML(project.collection || project.kind)}</span></div>
        <div class="project-card-media">${media}${featured ? `<span class="featured-flag mono">Featured</span>` : ""}</div>
        <div class="project-card-body">
          <p class="mono project-card-category">${escapeHTML(text.category)}</p>
          <h3>${escapeHTML(text.name)}</h3>
          <p>${escapeHTML(text.summary)}</p>
          <div class="project-card-tags">${tags.map((tag) => `<span class="mono">${escapeHTML(tag)}</span>`).join("")}</div>
        </div>
        <span class="card-open mono">Open <span aria-hidden="true">↗</span></span>
      </article>
    `;
  }

  tabs.forEach((tab) => tab.addEventListener("click", () => {
    state.filter = tab.dataset.filter;
    render();
  }));
  search.addEventListener("input", () => {
    clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      state.query = search.value.trim();
      render();
      updateUrl();
    }, 160);
  });
  grid.addEventListener("click", (event) => {
    const card = event.target.closest(".project-card");
    if (card) openProject(card.dataset.slug, lang);
  });
  grid.addEventListener("keydown", (event) => {
    const card = event.target.closest(".project-card");
    if (card && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openProject(card.dataset.slug, lang);
    }
  });
  render();
  updateUrl();
  section._update = (next = {}) => {
    if (next.query !== undefined) {
      state.query = next.query;
      if (search.value !== state.query) search.value = state.query;
      render();
    }
  };

  function updateUrl() {
    const query = state.query ? `?q=${encodeURIComponent(state.query)}` : "";
    history.replaceState({ path: `${location.pathname}${query}` }, "", `${location.pathname}${query}`);
  }
  return section;
}

function patternMarkup(project, index) {
  const initials = project.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase();
  const hue = (index * 47 + 210) % 360;
  return `<div class="project-pattern" style="--hue:${hue}" aria-hidden="true">
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice">
      <defs><pattern id="grid-${index}" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(255,255,255,.10)"/></pattern></defs>
      <rect width="400" height="260" fill="#0b0c10"/>
      <rect width="400" height="260" fill="url(#grid-${index})"/>
      <circle cx="300" cy="80" r="74" fill="none" stroke="hsl(${hue} 70% 62%)" stroke-width="1" opacity=".55"/>
      <path d="M44 216 L356 44" stroke="hsl(${hue} 70% 62%)" stroke-width="1" opacity=".22"/>
      <text x="44" y="176" fill="#f2efe8" font-family="IBM Plex Mono, monospace" font-size="42" letter-spacing="4">${escapeHTML(initials)}</text>
      <text x="44" y="200" fill="rgba(242,239,232,.5)" font-family="IBM Plex Mono, monospace" font-size="10" letter-spacing="3">${escapeHTML((project.application || project.kind || "").toUpperCase())}</text>
    </svg>
  </div>`;
}

import { renderHero } from "./Hero.js";
import { renderGallery } from "./Gallery.js";
import { renderSoftware } from "./Software.js";
import { renderArticle } from "./Article.js";
import { renderAbout } from "./About.js";
import { escapeHTML } from "./dom.js";
import { renderContact } from "./Contact.js";
import { renderReels } from "./Reels.js";

const RENDERERS = {
  home: renderHero,
  architecture: renderGallery,
  software: renderSoftware,
  editorial: renderArticle,
  about: renderAbout,
  contact: renderContact,
};

const STATION_BY_ROUTE = {
  home: "home",
  architecture: "architecture",
  software: "software",
  article: "editorial",
  about: "about",
  contact: "contact",
};

export class SectionHost {
  constructor(root) {
    this.root = root;
    this.sections = new Map();
    this.active = null;
    this.lang = "en";
    this.pendingRemoval = null;
  }

  routeStation(route) {
    return STATION_BY_ROUTE[route.route] || "home";
  }

  async render(route, lang = "en", params = route.params) {
    const station = this.routeStation(route);
    this.lang = lang;
    if (route.route === "project") {
      this.prepare(station, lang);
      return;
    }
    if (route.route === "notFound") {
      this.renderNotFound(route.path);
      return;
    }
    this.prepare(station, lang, params);
    this.activate(station, { instant: true });
  }

  renderReels(lang = this.lang, params = {}) {
    this.active?.classList.remove("is-active");
    this.active = renderReels(lang, params);
    this.active.classList.add("is-active");
    this.sections.set("reels", this.active);
    this.root.appendChild(this.active);
    this.active.focus?.({ preventScroll: true });
  }

  prepare(station, lang = this.lang, params = {}) {
    if (this.sections.has(station)) {
      const section = this.sections.get(station);
      if (section._update) section._update(params);
      return section;
    }
    const renderer = RENDERERS[station];
    if (!renderer) return null;
    const section = renderer(lang, params) || document.createElement("section");
    section.dataset.station = station;
    section.className = `section section-${station}`;
    this.root.appendChild(section);
    this.sections.set(station, section);
    if (section._update) section._update = section._update.bind(section);
    return section;
  }

  activate(station, { instant = false } = {}) {
    const next = this.sections.get(station);
    if (!next) return;
    if (this.active && this.active !== next) {
      this.active.classList.remove("is-active");
      this.active.classList.add("is-leaving");
      const previous = this.active;
      clearTimeout(this.pendingRemoval);
      this.pendingRemoval = setTimeout(() => {
        previous.classList.remove("is-leaving");
        if (previous !== this.active && previous.parentNode === this.root) previous.remove();
      }, instant ? 0 : 900);
    }
    next.classList.remove("is-leaving");
    next.classList.toggle("is-active", true);
    this.active = next;
    document.body.dataset.section = station;
  }

  updateState(state) {
    const station = state.station;
    if (state.moving && state.toIndex !== state.index) {
      const target = this.sections.get(STATION_ORDER[state.toIndex]);
      if (target) target.classList.add("is-entering");
      const current = this.sections.get(STATION_ORDER[state.index]);
      if (current) current.classList.add("is-leaving");
    }
    if (!state.moving && !state.dragging) {
      this.sections.forEach((section) => section.classList.remove("is-entering"));
    }
  }

  remove(station) {
    const section = this.sections.get(station);
    if (section) {
      section.remove();
      this.sections.delete(station);
    }
  }

  renderNotFound(path) {
    if (this.sections.has("notFound")) return;
    const section = document.createElement("section");
    section.className = "section section-notfound";
    section.dataset.station = "notFound";
    section.innerHTML = `<div class="notfound-inner"><p class="eyebrow">404 / ${escapeHTML(path || "/")}</p><h1>This build was never placed.</h1><p>${escapeHTML("La page que vous cherchez n’existe pas dans ce bâtiment.")}</p><div><a class="button button-solid" href="/">Return to the entrance</a><a class="button" href="/architecture/">Open the archive</a></div></div>`;
    this.root.appendChild(section);
    this.sections.set("notFound", section);
    section.classList.add("is-active");
    this.active = section;
    document.body.dataset.section = "notFound";
  }
}

const STATION_ORDER = ["home", "architecture", "software", "editorial", "about", "contact"];

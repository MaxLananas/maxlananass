import * as THREE from "three";
import { Scene, STATIONS } from "./world/Scene.js";
import { NavEngine } from "./nav/NavEngine.js";
import { parseRoute, navigate, listenNavigation } from "./lib/router.js";
import { SectionHost } from "./ui/SectionHost.js";
import { openProject } from "./ui/ProjectModal.js";
import { closeLightbox } from "./ui/Gallery.js";
import { closeModal } from "./ui/Modal.js";
import { projectBySlug } from "./lib/content.js";
import { $, $$ } from "./ui/dom.js";

const stage = $("#stage");
const main = $("#main");
const folioList = $("#folio-list");
const sectionLabel = $("#section-label");
const progressFill = $("#progress-fill");
const cursor = $("#cursor");
const menuToggle = $(".menu-toggle");

let scene = null;
let nav = null;
let host = null;
let currentLang = "fr";
let bootToken = 0;

const STATION_INDEX = new Map(STATIONS.map((station, index) => [station.id, index]));

function webglAvailable() {
  if (typeof window.WebGLRenderingContext !== "function") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch (error) {
    return false;
  }
}

function updateChrome(stationId = "home") {
  const index = STATION_INDEX.get(stationId);
  if (folioList) {
    $$("#folio-list li", folioList).forEach((item) => {
      const active = Number(item.dataset.station) === index || item.dataset.station === stationId;
      item.classList.toggle("is-active", active);
    });
  }
  const label = STATIONS[index]?.label || "Introduction";
  if (sectionLabel) sectionLabel.textContent = label;
  $$(".primary-nav a").forEach((link) => {
    const href = link.getAttribute("href");
    const normalized = href.replace(/^\/(?:fr|es)/, "");
    const active = normalized === STATIONS[index]?.path;
    link.classList.toggle("is-active", active);
  });
  if (progressFill) {
    const progress = nav ? nav.state().progress : index;
    const ratio = STATIONS.length > 1 ? progress / (STATIONS.length - 1) : 0;
    progressFill.style.width = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
  }
}

function updateProgress(progress) {
  if (!progressFill) return;
  const ratio = STATIONS.length > 1 ? progress / (STATIONS.length - 1) : 0;
  progressFill.style.width = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
}

function onNavChange(state) {
  if (!host) return;
  if (state.moving) {
    const targetId = STATIONS[state.toIndex]?.id;
    const currentId = STATIONS[state.fromIndex]?.id;
    const target = targetId ? host.prepare(targetId, currentLang, {}) : null;
    if (target) target.classList.add("is-entering");
    const current = currentId ? host.sections.get(currentId) : null;
    if (current) current.classList.add("is-leaving");
  } else if (!state.dragging) {
    host.activate(state.station, { instant: false });
  }
  updateChrome(state.station);
  updateProgress(state.progress);
}

function onArrive(index) {
  if (!host) return;
  const stationId = STATIONS[index]?.id;
  if (stationId) host.activate(stationId, { instant: false });
  updateChrome(stationId);
  updateProgress(index);
}

async function applyRoute(route, { initial = false } = {}) {
  currentLang = route.lang;
  if (!host) return;
  if (route.route !== "reels") nav?.enable();

  if (route.route === "reels") {
    closeModal({ restore: false });
    closeLightbox({ restoreUrl: false });
    nav?.disable();
    host.renderReels(route.lang, route.params);
    document.body.dataset.section = "reels";
    updateChrome("home");
    return;
  }

  if (route.route === "project") {
    closeLightbox({ restoreUrl: false });
    closeModal({ restore: false });
    const project = projectBySlug(route.params.slug);
    if (project) openProject(route.params.slug, route.lang);
    updateChrome(STATIONS[nav?.index ?? 0]?.id || "home");
    return;
  }

  closeModal({ restore: false });
  closeLightbox({ restoreUrl: false });

  if (route.route === "notFound") {
    host.renderNotFound(route.path);
    document.body.dataset.section = "notFound";
    updateChrome("home");
    return;
  }

  const stationId = host.routeStation(route);
  const stationIndex = STATION_INDEX.get(stationId);
  host.prepare(stationId, route.lang, route.params);

  if (initial) {
    nav?.setIndex(stationIndex, { instant: true });
  } else if (nav && stationIndex !== nav.index && !nav.moving) {
    nav.goTo(stationIndex);
  }

  updateChrome(stationId);
}

function setupChrome() {
  if (menuToggle) {
    menuToggle.addEventListener("click", () => {
      const navEl = $(".primary-nav");
      const open = navEl?.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(Boolean(open)));
    });
    $$(".primary-nav a").forEach((link) => {
      link.addEventListener("click", () => {
        $(".primary-nav")?.classList.remove("is-open");
        menuToggle?.setAttribute("aria-expanded", "false");
      });
    });
  }

  document.addEventListener("click", (event) => {
    if (!nav) return;
    const link = event.target.closest?.("a[data-route]");
    if (link) {
      event.preventDefault();
      navigate(link.getAttribute("href"));
      return;
    }
    const skip = event.target.closest?.('a[href="#main"]');
    if (skip) {
      event.preventDefault();
      nav?.goTo(0);
      window.setTimeout(() => main.focus?.({ preventScroll: true }), 400);
    }
  });

  if (cursor) {
    const setCursor = (event) => {
      cursor.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    };
    window.addEventListener("pointermove", setCursor, { passive: true });
    document.addEventListener("pointerover", (event) => {
      const interactive = event.target.closest?.("a, button, [data-cursor]");
      cursor.classList.toggle("is-hot", Boolean(interactive));
    });
    document.addEventListener("pointerout", (event) => {
      if (!event.relatedTarget) cursor.classList.remove("is-hot");
    });
  }

  window.addEventListener("resize", () => {
    scene?.resize();
  }, { passive: true });

}

function registerParallax() {
  if (!scene || !host) return;
  scene.onFrame((currentScene) => {
    if (!nav || !host) return;
    const state = nav.state();
    const from = STATIONS[state.fromIndex] || STATIONS[0];
    const to = STATIONS[state.toIndex] || from;
    const eased = state.t * state.t * (3 - 2 * state.t);
    const baseX = THREE.MathUtils.lerp(from.camera[0], to.camera[0], eased);
    const baseY = THREE.MathUtils.lerp(from.camera[1], to.camera[1], eased);
    const baseZ = THREE.MathUtils.lerp(from.camera[2], to.camera[2], eased);
    const depth = currentScene.camera.position.z - baseZ;
    const dx = (currentScene.camera.position.x - baseX) * 0.018 + depth * 0.012;
    const dy = (currentScene.camera.position.y - baseY) * 0.014;
    const section = host.sections.get(state.station) || host.active;
    if (!section) return;
    section.style.setProperty("--px", `${dx.toFixed(2)}px`);
    section.style.setProperty("--py", `${dy.toFixed(2)}px`);
    section.style.setProperty("--pz", `${(depth * 0.03).toFixed(2)}`);
  });
}

function bindLinks() {
  window.addEventListener("portfolio:navigate", (event) => {
    applyRoute(parseRoute(event.detail?.path || location.pathname + location.search));
  });
  listenNavigation((route) => applyRoute(route));
}

async function fallback(route) {
  document.body.classList.remove("spatial");
  document.body.classList.add("no-webgl");
  document.documentElement.classList.add("no-webgl");
  if (stage) stage.style.display = "none";
  if (cursor) cursor.remove();
  if (main) main.replaceChildren();
  host = new SectionHost(main);
  const lang = route.lang;
  for (const station of STATIONS) {
    host.prepare(station.id, lang, {});
  }
  if (route.route === "reels") {
    host.renderReels(lang, route.params);
    document.body.dataset.section = "reels";
    return;
  }
  const current = host.routeStation(route);
  if (current && host.sections.has(current)) {
    host.sections.get(current).classList.add("is-active");
    if (route.params && Object.keys(route.params).length) host.sections.get(current)._update?.(route.params);
  }
  document.body.dataset.section = current || "home";
  updateChrome(current || "home");
  if (route.route === "project") {
    const project = projectBySlug(route.params.slug);
    if (project) openProject(route.params.slug, route.lang);
  }
  if (route.route === "notFound") host.renderNotFound(route.path);
}

async function boot() {
  const route = parseRoute(`${location.pathname}${location.search}`);
  const token = ++bootToken;
  setupChrome();

  if (!webglAvailable()) {
    await fallback(route);
    return;
  }

  document.body.classList.add("spatial");
  scene = new Scene(stage);
  try {
    await scene.init();
  } catch (error) {
    console.warn("WebGL initialisation failed; falling back to the DOM layout.", error);
    if (token !== bootToken) return;
    await fallback(route);
    return;
  }
  if (token !== bootToken) {
    scene.dispose();
    return;
  }

  host = new SectionHost(main);
  nav = new NavEngine(scene, { onChange: onNavChange, onArrive });
  registerParallax();
  bindLinks();
  await applyRoute(route, { initial: true });
  updateChrome(nav.state().station);
  updateProgress(nav.state().progress);
}

boot().catch(async (error) => {
  console.error("Experience boot failed.", error);
  document.body.classList.add("no-webgl");
  document.documentElement.classList.add("no-webgl");
  try {
    await fallback(parseRoute(`${location.pathname}${location.search}`));
  } catch (fallbackError) {
    console.error("DOM fallback failed.", fallbackError);
  }
});

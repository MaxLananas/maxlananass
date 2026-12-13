import { $, $$, el, escapeHTML } from "./dom.js";
import videoMeta from "../../content/iprof-video.json" with { type: "json" };
import { COPY, PROJECTS, projectLeadImage, projectText, projectMediaFor, assetUrl } from "../lib/content.js";

const FRAME_LIMIT = 10;

function videoProject() {
  return PROJECTS.find((project) => project.slug === "iprof-redesign");
}

function pickProjects() {
  const picked = [];
  for (const project of PROJECTS) {
    if (picked.length >= FRAME_LIMIT) break;
    if (!projectLeadImage("fr", project)) continue;
    if (picked.includes(project)) continue;
    picked.push(project);
  }
  return picked;
}

function coverMarkup(copy) {
  return `
    <div class="reel-frame reel-cover">
      <div class="reel-media reel-media--cover" aria-hidden="true"></div>
      <div class="reel-caption">
        <p class="eyebrow">${escapeHTML(copy.identity)}</p>
        <h1 class="reel-title">MAX<br><em>LANANAS</em></h1>
        <p class="reel-lead">${escapeHTML(copy.intro)}</p>
        <div class="reel-actions">
          <a class="button button--solid" href="/architecture/" data-route>Catalogue de builds <span aria-hidden="true">↘</span></a>
          <a class="button" href="/software/" data-route>Projets logiciels</a>
        </div>
      </div>
    </div>`;
}

function projectMarkup(project, lang) {
  const text = projectText(lang, project);
  const lead = projectLeadImage(lang, project);
  const media = projectMediaFor(lang, project);
  const main = media.find((entry) => entry.key === lead?.key) || media[0];
  const src = main?.manifest?.variants.find((item) => item.format === "webp" && item.width >= 1280)?.path || lead?.src;
  return `
    <figure class="reel-frame" aria-label="${escapeHTML(text.name)}">
      <img class="reel-image" src="${escapeHTML(assetUrl(src))}" alt="${escapeHTML(text.name)}" width="1600" height="1000" loading="lazy" decoding="async">
      <span class="reel-index mono" aria-hidden="true"></span>
      <figcaption class="reel-caption">
        <p class="reel-kicker mono">${escapeHTML(text.kind)} · ${escapeHTML(text.category)}</p>
        <h2 class="reel-heading">${escapeHTML(text.name)}</h2>
        <p class="reel-body">${escapeHTML(text.summary)}</p>
        <a class="reel-link" href="/project/${project.slug}/" data-route>Étude de cas <span aria-hidden="true">↗</span></a>
      </figcaption>
    </figure>`;
}

function videoMarkup(project, lang) {
  const text = projectText(lang, project);
  const poster = project.video?.poster;
  return `
    <figure class="reel-frame" aria-label="${escapeHTML(text.name)} — vidéo">
      <video class="reel-image" src="${escapeHTML(assetUrl(videoMeta.file))}" poster="${escapeHTML(assetUrl(videoMeta.poster))}" controls playsinline preload="metadata"></video>
      <span class="reel-index mono" aria-hidden="true"></span>
      <figcaption class="reel-caption">
        <p class="reel-kicker mono">${escapeHTML(text.kind)} · vidéo</p>
        <h2 class="reel-heading">${escapeHTML(text.name)}</h2>
        <p class="reel-body">${escapeHTML(text.summary)}</p>
        <a class="reel-link" href="/project/${project.slug}/" data-route>Voir l'étude de cas <span aria-hidden="true">↗</span></a>
      </figcaption>
    </figure>`;
}

function closingMarkup(copy) {
  return `
    <div class="reel-frame reel-closing">
      <div class="reel-media reel-media--closing" aria-hidden="true"></div>
      <div class="reel-caption">
        <p class="eyebrow">${escapeHTML(copy.contactEyebrow || "Contact")}</p>
        <h2 class="reel-title reel-title--closing">Parlons<br><em>build.</em></h2>
        <p class="reel-lead">${escapeHTML(copy.contactIntro || "")}</p>
        <a class="button button--solid" href="/contact/" data-route>Ouvrir le formulaire <span aria-hidden="true">↗</span></a>
      </div>
    </div>`;
}

export function renderReels(lang, params = {}) {
  const copy = COPY[lang] || COPY.fr;
  const projects = pickProjects();
  const video = videoProject();
  const frames = [coverMarkup(copy)];
  if (video) frames.push(videoMarkup(video, lang));
  for (const project of projects) frames.push(projectMarkup(project, lang));
  frames.push(closingMarkup(copy));

  const section = el("section", "section section-reels");
  section.tabIndex = -1;
  section.dataset.station = "reels";
  section.innerHTML = `
    <div class="reel-track" id="reel-track" aria-live="polite"></div>
    <div class="reel-hud">
      <div class="reel-progress" aria-hidden="true"><span id="reel-progress-fill"></span></div>
      <p class="reel-counter mono" id="reel-counter"></p>
      <div class="reel-controls">
        <button type="button" class="reel-nav" data-reel="-1" aria-label="Image précédente">↑</button>
        <button type="button" class="reel-nav" data-reel="1" aria-label="Image suivante">↓</button>
      </div>
    </div>`;
  const track = $("#reel-track", section);
  track.innerHTML = frames.join("");
  $$(".reel-index", track).forEach((node, index) => {
    node.textContent = `${String(index + 1).padStart(2, "0")} / ${String(frames.length).padStart(2, "0")}`;
  });

  const counter = $("#reel-counter", section);
  const progressFill = $("#reel-progress-fill", section);
  const state = { index: 0, total: frames.length, dragging: false, startY: 0, delta: 0, lastWheel: 0 };
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

  function clamp(index) {
    return Math.min(frames.length - 1, Math.max(0, index));
  }

  function apply(index, { updateUrl = true } = {}) {
    state.index = clamp(index);
    track.style.transform = `translate3d(0, ${-state.index * 100}vh, 0)`;
    $$(".reel-frame", track).forEach((frame, frameIndex) => {
      frame.classList.toggle("is-current", frameIndex === state.index);
      frame.classList.toggle("is-past", frameIndex < state.index);
    });
    counter.textContent = `${String(state.index + 1).padStart(2, "0")} / ${String(state.total).padStart(2, "0")}`;
    progressFill.style.transform = `scaleY(${(state.index + 1) / state.total})`;
    if (updateUrl) {
      const query = new URLSearchParams();
      if (state.index > 0) query.set("index", String(state.index));
      const suffix = query.toString();
      history.replaceState({ path: `${location.pathname}${suffix ? `?${suffix}` : ""}` }, "", `${location.pathname}${suffix ? `?${suffix}` : ""}`);
    }
  }

  function step(delta) {
    if (state.dragging) return;
    const next = clamp(state.index + delta);
    if (next !== state.index) apply(next);
  }

  const initial = Number(params.index);
  apply(Number.isFinite(initial) && initial > 0 ? initial : 0, { updateUrl: false });

  track.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    state.dragging = true;
    state.startY = event.clientY;
    state.delta = 0;
    track.setPointerCapture?.(event.pointerId);
  });
  track.addEventListener("pointermove", (event) => {
    if (!state.dragging) return;
    state.delta = event.clientY - state.startY;
    track.style.transform = `translate3d(0, calc(${-state.index * 100}vh + ${state.delta}px), 0)`;
  });
  function release() {
    if (!state.dragging) return;
    state.dragging = false;
    const threshold = Math.max(80, window.innerHeight * 0.14);
    if (state.delta < -threshold) step(1);
    else if (state.delta > threshold) step(-1);
    else apply(state.index);
  }
  track.addEventListener("pointerup", release);
  track.addEventListener("pointercancel", release);
  track.addEventListener("wheel", (event) => {
    event.preventDefault();
    const now = Date.now();
    if (now - state.lastWheel < 90) return;
    state.lastWheel = now;
    if (Math.abs(event.deltaY) < 8) return;
    step(event.deltaY > 0 ? -1 : 1);
  }, { passive: false });
  track.addEventListener("keydown", (event) => {
    const keys = { ArrowDown: 1, PageDown: 1, Space: 1, ArrowUp: -1, PageUp: -1 };
    if (event.key === "Home") { event.preventDefault(); apply(0); return; }
    if (event.key === "End") { event.preventDefault(); apply(state.total - 1); return; }
    const delta = keys[event.key];
    if (delta) { event.preventDefault(); step(delta); }
  });

  $$("[data-reel]", section).forEach((button) => {
    button.addEventListener("click", () => step(Number(button.dataset.reel)));
  });

  return section;
}

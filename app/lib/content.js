import { PROJECTS } from "../../content/projects.js";
import { FILES, CREDITS, RELEASE_BASE } from "../../gallery-data.js";
import { MUSEUM_ARTICLE, MUSEUM_ARTICLE_PATH } from "../../content/museum-article.js";
import { COPY, LANGS } from "../../content/i18n.js";
import { PROJECT_COPY, hasProjectCopy, projectCopy } from "../../content/projects-i18n.js";
import { imageLabel } from "../../image-labels.js";
import { genericLabel, captureDate, CREDITS_COPY } from "../../media-i18n.js";
import projectMedia from "../../content/project-media.json" with { type: "json" };
export { SITE } from "../../content/site.js";

const PROJECT_BY_SLUG = new Map(PROJECTS.map((project) => [project.slug, project]));
const GALLERY_PAGE_SIZE = 16;

export function assetUrl(path) {
  if (!path) return "";
  if (/^(?:[a-z]+:|\/\/|#|data:)/i.test(path)) return path;
  const base = typeof document !== "undefined" ? String(document.documentElement?.dataset?.base || "/") : "/";
  return `${base.replace(/\/+$/, "")}/${String(path).replace(/^\/+/, "")}`;
}

export { PROJECTS, FILES, CREDITS, RELEASE_BASE, MUSEUM_ARTICLE, MUSEUM_ARTICLE_PATH, COPY, LANGS, PROJECTS as ALL_PROJECTS };

export const projectBySlug = (slug) => PROJECT_BY_SLUG.get(slug) || null;

export function projectText(lang, project) {
  const translated = lang === "en" ? null : PROJECT_COPY[lang]?.[project.slug] || null;
  const base = (field) => project[field];
  const text = (field) => {
    if (translated && translated[field] !== undefined) return translated[field];
    const value = base(field);
    if (Array.isArray(value)) return value;
    return value || "";
  };
  return {
    slug: project.slug,
    name: translated?.name || project.name,
    kind: project.kind,
    category: translated?.category || project.category,
    bte: project.bte,
    collection: project.collection || (project.bte ? "reference" : "lab"),
    summary: text("summary"),
    intro: text("intro"),
    features: text("features"),
    usage: text("usage"),
    limits: text("limits"),
    faq: text("faq"),
    requirements: text("requirements"),
    language: project.language,
    platform: project.platform,
    application: project.application,
    web: project.web,
    launch: project.launch || null,
    modrinth: project.modrinth || null,
    repo: project.repo || null,
    revision: project.revision || null,
    evidenceFile: project.evidenceFile || null,
    upstream: project.upstream || null,
    source: project.source || null,
    related: project.related || [],
    media: project.media || [],
    video: project.video || null,
    images: project.images || [],
    icon: project.icon || null,
    cover: project.cover || null,
    leadMedia: project.leadMedia || null,
  };
}

export function galleryPages() {
  return Math.max(1, Math.ceil(FILES.length / GALLERY_PAGE_SIZE));
}

function normalized(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function filterGallery({ lang = "en", query = "", filter = "all", page = 1 } = {}) {
  const term = normalized(query.trim());
  let items = FILES.map((item, index) => ({ ...item, index }));
  if (filter === "original") items = items.filter((item) => !item.credit);
  if (filter === "collab") items = items.filter((item) => item.credit);
  if (term) {
    items = items.filter((item) => {
      const label = imageLabel(item, item.index) || genericLabel(lang, item, item.index);
      return normalized(`${item.name} ${item.tags?.join(" ") || ""} ${label}`).includes(term);
    });
  }
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / GALLERY_PAGE_SIZE));
  const current = Math.min(Math.max(1, Number(page) || 1), pages);
  const start = (current - 1) * GALLERY_PAGE_SIZE;
  return {
    items: items.slice(start, start + GALLERY_PAGE_SIZE),
    total,
    page: current,
    pages,
    start: total ? start + 1 : 0,
    end: Math.min(start + GALLERY_PAGE_SIZE, total),
    query: query.trim(),
    filter,
  };
}

export function galleryItemLabel(lang, item) {
  const index = Number.isInteger(item.index)
    ? item.index
    : Math.max(0, FILES.findIndex((file) => file.name === item.name));
  return imageLabel(item, index) || genericLabel(lang, item, index);
}

export function galleryDate(lang, item) {
  return captureDate(item.name, lang);
}

export function creditFor(item, lang) {
  if (!item.credit) return null;
  const base = CREDITS[item.credit];
  const copy = CREDITS_COPY[lang]?.[item.credit] || CREDITS_COPY.en[item.credit];
  return { ...base, ...copy, key: item.credit };
}

export function galleryOriginal(item) {
  return `${RELEASE_BASE}${encodeURIComponent(item.name)}`;
}

export function projectMediaFor(lang, project) {
  const text = projectText(lang, project);
  return text.media.map((entry) => {
    const manifest = projectMedia[entry.key];
    const copy = manifest ? (entry.title || entry.titleKey ? true : false) : false;
    const ui = entry.titleKey ? null : null;
    return {
      key: entry.key,
      title: entry.title || (entry.titleKey ? entry.titleKey : entry.key),
      alt: entry.alt || (entry.altKey ? entry.altKey : `${project.name} — ${entry.key}`),
      manifest,
      captionKey: entry.captionKey || null,
    };
  });
}

export function projectLeadImage(lang, project) {
  const key = project.leadMedia || project.cover || (project.media?.[0]?.key);
  if (!key) return null;
  const manifest = projectMedia[key];
  if (!manifest) return null;
  const variant = manifest.variants.find((item) => item.width >= 1280) || manifest.variants.at(-1);
  return { key, src: variant?.path, width: manifest.width, height: manifest.height, manifest };
}

export function projectImageVariants(key) {
  const manifest = projectMedia[key];
  if (!manifest) return null;
  return {
    avif: manifest.variants.filter((item) => item.format === "avif").map((item) => `${item.path} ${item.width}w`).join(", "),
    webp: manifest.variants.filter((item) => item.format === "webp").map((item) => `${item.path} ${item.width}w`).join(", "),
    widths: manifest.variants.map((item) => item.width),
    width: manifest.width,
    height: manifest.height,
  };
}

export function projectGalleryItems(project) {
  return (project.images || []).map((name) => {
    const index = FILES.findIndex((item) => item.name === name);
    return index >= 0 ? { ...FILES[index], index } : { name, tags: [], credit: null };
  });
}

export function languageLabel(lang) {
  return { en: "English", fr: "Français", es: "Español" }[lang] || "English";
}

export function localizedPath(lang, path) {
  if (lang === "en") return path;
  return `/${lang}${path === "/" ? "/" : path}`;
}

export function stripLanguage(path) {
  return String(path).replace(/^\/(fr|es)(?=\/)/, "") || "/";
}

export function languageFromPath(path) {
  return /^\/fr(?=\/)/.test(path) ? "fr" : /^\/es(?=\/)/.test(path) ? "es" : "en";
}

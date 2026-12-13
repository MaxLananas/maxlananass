import { MUSEUM_ARTICLE_PATH, languageFromPath, stripLanguage } from "./content.js";

export const ROUTES = {
  home: "/",
  architecture: "/architecture/",
  software: "/software/",
  article: MUSEUM_ARTICLE_PATH,
  about: "/about/",
  contact: "/contact/",
  reels: "/reels/",
};

const ALIASES = new Map([
  ["/builds/", "/architecture/"],
  ["/buildtheearth/", "/architecture/"],
  ["/development/", "/software/"],
  ["/projects/", "/software/"],
  ["/search/", "/architecture/"],
  ["/projets/", "/software/"],
  ["/developpement/", "/software/"],
  ["/constructions/", "/architecture/"],
  ["/obra/", "/software/"],
  ["/galeria/", "/architecture/"],
]);

const PROJECT_PATTERN = /^\/project\/([^/]+)\/?$/;
const PROJECT_ALIAS_PATTERN = /^\/(projects|projets|proyectos)\/([^/]+)\/?$/;
const GALLERY_PAGE_PATTERN = /^\/builds\/page\/(\d+)\/?$/;

export function parseRoute(input) {
  const [rawPath, rawQuery = ""] = String(input).split("?");
  const lang = languageFromPath(rawPath);
  let path = stripLanguage(rawPath);
  const query = new URLSearchParams(rawQuery);
  let route = null;
  let params = {};
  const alias = ALIASES.get(path);
  if (alias) path = alias;
  const projectAlias = path.match(PROJECT_ALIAS_PATTERN);
  if (projectAlias) {
    params.slug = decodeURIComponent(projectAlias[2]);
    path = `/project/${params.slug}/`;
  }
  const galleryPage = path.match(GALLERY_PAGE_PATTERN);
  if (galleryPage) {
    path = ROUTES.architecture;
    params.page = Math.max(1, Number(galleryPage[1]) || 1);
  }
  if (path === ROUTES.home) route = "home";
  else if (path === ROUTES.architecture) route = "architecture";
  else if (path === ROUTES.software) route = "software";
  else if (path === ROUTES.article) route = "article";
  else if (path === ROUTES.about) route = "about";
  else if (path === ROUTES.contact) route = "contact";
  else if (path === ROUTES.reels) route = "reels";
  else {
    const match = path.match(PROJECT_PATTERN);
    if (match) {
      route = "project";
      params.slug = decodeURIComponent(match[1]);
    }
  }
  if (!route) {
    route = "notFound";
    params.path = path;
  }
  if (route === "architecture") {
    params.page = Math.max(1, Number(params.page) || Number(query.get("page")) || 1);
    params.filter = ["all", "original", "collab"].includes(query.get("filter")) ? query.get("filter") : "all";
    params.query = query.get("q") || "";
    params.index = query.get("index") ? Math.max(0, Number(query.get("index")) || 0) : null;
  }
  if (route === "software") {
    params.query = query.get("q") || "";
  }
  if (route === "reels") {
    params.index = query.get("index") ? Math.max(0, Number(query.get("index")) || 0) : null;
  }
  return { lang, path, route, params, query };
}

export function routePath(route, params = {}, lang = "fr") {
  const path = (() => {
    switch (route) {
      case "home": return ROUTES.home;
      case "architecture": return ROUTES.architecture;
      case "software": return ROUTES.software;
      case "article": return ROUTES.article;
      case "about": return ROUTES.about;
      case "contact": return ROUTES.contact;
      case "reels": return ROUTES.reels;
      case "project": return `/project/${params.slug || ""}/`;
      default: return ROUTES.home;
    }
  })();
  const suffix = new URLSearchParams();
  if (route === "architecture") {
    if (params.page && params.page > 1) suffix.set("page", String(params.page));
    if (params.filter && params.filter !== "all") suffix.set("filter", params.filter);
    if (params.query) suffix.set("q", params.query);
    if (params.index != null) suffix.set("index", String(params.index));
  }
  if (route === "software" && params.query) suffix.set("q", params.query);
  const qs = suffix.toString();
  return `${path}${qs ? `?${qs}` : ""}`.replace(/\/$/, "") + (path.endsWith("/") ? "/" : "");
}

export function localizedRoute(route, params, lang) {
  const path = routePath(route, params, lang);
  if (lang === "en") return path;
  return path === "/" ? `/${lang}/` : `/${lang}${path}`;
}

export function navigate(path, { replace = false } = {}) {
  const current = `${location.pathname}${location.search}`;
  if (path === current) return;
  if (replace) history.replaceState({ path }, "", path);
  else history.pushState({ path }, "", path);
  window.dispatchEvent(new CustomEvent("portfolio:navigate", { detail: { path } }));
}

export function listenNavigation(handler) {
  const onPop = () => handler(parseRoute(`${location.pathname}${location.search}`));
  window.addEventListener("popstate", onPop);
  return () => window.removeEventListener("popstate", onPop);
}

export { PROJECT_PATTERN, PROJECT_ALIAS_PATTERN, GALLERY_PAGE_PATTERN };

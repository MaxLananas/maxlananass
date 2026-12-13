import { build } from "esbuild";
import { mkdir, writeFile, readFile, rm, copyFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { PROJECTS } from "../content/projects.js";
import { FILES } from "../gallery-data.js";
import { MUSEUM_ARTICLE, MUSEUM_ARTICLE_PATH } from "../content/museum-article.js";
import { META } from "../content/projects-i18n.js";
import { SITE } from "../content/site.js";
import { pathFor } from "../content/i18n.js";
import { projectText, localizedPath } from "../app/lib/content.js";

const root = resolve(import.meta.dirname, "..");

export async function buildApp({ outDir = root, base = "/" } = {}) {
  const out = resolve(outDir);
const BASE = SITE.url.replace(/\/+$/, "");
const LANG_PATHS = { en: "", fr: "/fr", es: "/es" };

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
}

function jsonLD(value) {
  return `<script type="application/ld+json">${JSON.stringify(value).replace(/</g, "\\u003c")}</script>`;
}

function head({ title, description, canonical, lang, alternates, json = null }) {
  const extra = Array.isArray(json) ? json : json && Array.isArray(json["@graph"]) ? json["@graph"] : json ? [json] : [];
  const alternateLinks = alternates.map(({ lang: tag, href }) => `<link rel="alternate" hreflang="${tag}" href="${escapeHTML(href)}">`).join("");
  return `
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${escapeHTML(title)}</title>
  <meta name="description" content="${escapeHTML(description)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-video-preview:-1">
  <link rel="canonical" href="${escapeHTML(canonical)}">
  <meta name="author" content="MaxLananas">
  <meta name="theme-color" content="#07080b">
  <meta name="color-scheme" content="dark">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${escapeHTML(canonical)}">
  <meta property="og:site_name" content="MaxLananas">
  <meta property="og:title" content="${escapeHTML(title)}">
  <meta property="og:description" content="${escapeHTML(description)}">
  <meta property="og:locale" content="${lang === "fr" ? "fr_FR" : lang === "es" ? "es_ES" : "en_US"}">
  <meta property="og:locale:alternate" content="en_US">
  <meta property="og:locale:alternate" content="fr_FR">
  <meta property="og:locale:alternate" content="es_ES">
  <meta property="og:image" content="${BASE}/assets/social/portfolio.png">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="MaxLananas — Minecraft builds and developer projects">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHTML(title)}">
  <meta name="twitter:description" content="${escapeHTML(description)}">
  <meta name="twitter:image" content="${BASE}/assets/social/portfolio.png">
  ${alternateLinks}
  <link rel="alternate" hreflang="x-default" href="https://maxlananas.is-a.dev/">
  <meta name="google-site-verification" content="l9cboevgfOesdqe5S5lO7BqU_MB6XB1UIwmlr8EDCr0">
  <link rel="icon" href="${base}favicon.ico" sizes="any">
  <link rel="icon" href="${base}assets/icons/favicon-96.png" type="image/png" sizes="96x96">
  <link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
  <link rel="manifest" href="${base}manifest.json">
  <link rel="preload" href="${base}assets/fonts/archivo-latin-900-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${base}assets/fonts/ibm-plex-mono-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${base}styles.css">
  ${jsonLD({
    "@context": "https://schema.org",
    "@graph": [
      ...extra,
      { "@type": "Person", "@id": `${BASE}/#person`, name: "MaxLananas", url: SITE.url, description: "Minecraft builder and developer of client mods, server plugins, building tools and software interfaces.", sameAs: [SITE.github, SITE.instagram, SITE.modrinth] },
      { "@type": "WebSite", "@id": `${BASE}/#website`, url: SITE.url, name: "MaxLananas", inLanguage: ["en", "fr", "es"] },
    ],
  })}
  </head>`;
}

const CHROME = `
<div id="stage" class="stage" aria-hidden="true"></div>
<div id="grain" class="grain" aria-hidden="true"></div>
<div id="vignette" class="vignette" aria-hidden="true"></div>
<a class="skip-link" href="#main">Skip to content</a>
<header class="chrome-header">
  <a class="brand" href="/" data-route aria-label="MaxLananas home">
    <svg class="brand-mark" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 27V5l8 8 8-8v22"/><path d="M4 27h24"/><path d="M12 30v-7M20 30v-7"/></svg>
    <span class="brand-name">MaxLananas</span><span class="brand-meta mono">Portfolio / 2026</span>
  </a>
  <nav class="primary-nav" aria-label="Primary">
    <a href="/architecture/" data-route><span class="nav-num">01</span>Architecture</a>
    <a href="/software/" data-route><span class="nav-num">02</span>Software</a>
    <a href="/article/toulouse-pont-neuf-minecraft/" data-route><span class="nav-num">03</span>Editorial</a>
    <a href="/about/" data-route><span class="nav-num">04</span>About</a>
    <a href="/contact/" data-route><span class="nav-num">05</span>Contact</a>
  </nav>
  <div class="header-right">
    <div class="lang-switch" role="group" aria-label="Language">
      <a href="/" data-lang="en" class="is-active" lang="en">EN</a><a href="/fr/" data-lang="fr" lang="fr">FR</a><a href="/es/" data-lang="es" lang="es">ES</a>
    </div>
    <a class="header-cta" href="/contact/" data-route>Start a project</a>
    <button class="menu-toggle" type="button" aria-label="Open menu" aria-expanded="false"><span></span><span></span></button>
  </div>
</header>
<aside class="folio" aria-label="Portfolio sections">
  <ol id="folio-list">
    <li data-station="home"><a href="/"><span>01</span><em>Introduction</em></a></li>
    <li data-station="architecture"><a href="/architecture/"><span>02</span><em>Architecture</em></a></li>
    <li data-station="software"><a href="/software/"><span>03</span><em>Software</em></a></li>
    <li data-station="editorial"><a href="/article/toulouse-pont-neuf-minecraft/"><span>04</span><em>Editorial</em></a></li>
    <li data-station="about"><a href="/about/"><span>05</span><em>About</em></a></li>
    <li data-station="contact"><a href="/contact/"><span>06</span><em>Contact</em></a></li>
  </ol>
</aside>
<div id="modal-root"></div>
<div id="toast" role="status" aria-live="polite"></div>
<div id="cursor" aria-hidden="true"><span></span></div>
<footer class="chrome-footer">
  <div class="progress-track" aria-hidden="true"><span id="progress-fill"></span></div>
  <div class="footer-row"><span class="section-label" id="section-label">Introduction</span><span class="footer-meta mono" id="footer-meta">101 captures · 20 projects · 3 languages</span><span class="footer-hint mono">Wheel / drag / ← →</span></div>
</footer>`;

function chromeFor(base, lang = "en") {
  const prefix = lang === "en" ? "" : `/${lang}`;
  return CHROME
    .replace(/href="(\/(?:architecture|software|article|about|contact)\/)"/g, (match, path) => `href="${prefix}${path}"`)
    .replace(/href="\/" data-route/g, (match) => `href="${prefix}/" data-route`)
    .replace(/href="(\/[^"]*)"/g, (match, path) => `href="${base.replace(/\/+$/, "")}${path}"`)
    .replaceAll("/assets/", `${base}assets/`)
    .replaceAll("/app.js", `${base}app.js`)
    .replaceAll("/styles.css", `${base}styles.css`);
}

function noscript(path, summary) {
  return `<noscript><div class="noscript-panel"><p class="mono">JavaScript is required for the spatial navigation.</p><p>${escapeHTML(summary || SITE.description)}</p><nav><a href="/architecture/">Build gallery</a><a href="/software/">Software projects</a><a href="/article/toulouse-pont-neuf-minecraft/">Editorial</a><a href="/about/">About</a><a href="/contact/">Contact</a></nav></div></noscript>`;
}

function shell({ path, lang, title, description, canonical, alternates, summary, json = null }) {
  return `<!doctype html>
<html lang="${lang}" data-base="${base}">
${head({ title, description, canonical, lang, alternates, json })}
<body>
${chromeFor(base, lang)}
<main id="main" tabindex="-1"></main>
${noscript("/404/", SITE.description)}
<script type="module" src="${base}app.js"></script>
</body>
</html>`;
}

function alternateRoutes(path, lang) {
  const route = path === "/" ? "/" : path;
  const others = ["en", "fr", "es"].filter((tag) => tag !== lang);
  return [
    { lang, href: `${BASE}${path}` },
    ...others.map((tag) => ({ lang: tag, href: `${BASE}${localizedPath(tag, route)}` })),
  ];
}

function projectNodes(project, lang, canonical) {
  const text = projectText(lang, project);
  const nodes = [
    { "@type": "WebPage", "@id": `${canonical}#webpage`, url: canonical, name: text.name, description: text.summary, inLanguage: lang, about: { "@id": `${BASE}/#person` } },
    { "@type": "BreadcrumbList", "@id": `${canonical}#breadcrumb`, itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE.name, item: `${BASE}/` },
      { "@type": "ListItem", position: 2, name: lang === "fr" ? "Développement" : lang === "es" ? "Desarrollo" : "Software", item: `${BASE}${localizedPath(lang, "/software/")}` },
      { "@type": "ListItem", position: 3, name: text.name, item: canonical },
    ] },
  ];
  if (project.application) {
    nodes.push({
      "@type": project.application,
      "@id": `${canonical}#project`,
      name: text.name,
      url: project.launch?.url || canonical,
      applicationCategory: text.category,
      creator: { "@id": `${BASE}/#person` },
      mainEntityOfPage: { "@id": `${canonical}#webpage` },
      featureList: text.features,
      ...(text.web ? { operatingSystem: "Any web browser" } : {}),
    });
  }
  if (Array.isArray(text.faq) && text.faq.length) {
    nodes.push({
      "@type": "FAQPage",
      "@id": `${canonical}#faq`,
      mainEntity: text.faq.map((item, index) => ({
        "@type": "Question",
        "@id": `${canonical}#faq-${index + 1}`,
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
      inLanguage: lang,
    });
  }
  return nodes;
}

function projectRoute(project, lang) {
  const path = `/project/${project.slug}/`;
  const localized = localizedPath(lang, path);
  const meta = META[lang]?.[path];
  const text = projectText(lang, project);
  return {
    path: localized,
    canonical: `${BASE}${localized}`,
    title: meta?.title || `${text.name} — ${text.category} | MaxLananas`,
    description: meta?.description || text.summary,
    summary: `${text.name}. ${text.summary}`,
    alternates: alternateRoutes(path, lang),
    json: projectNodes(project, lang, `${BASE}${localized}`),
  };
}

function articleRoute(lang) {
  const path = MUSEUM_ARTICLE_PATH;
  const localized = localizedPath(lang, path);
  const article = MUSEUM_ARTICLE[lang];
  return {
    path: localized,
    canonical: `${BASE}${localized}`,
    title: article.title,
    description: article.description,
    summary: article.heading,
    alternates: alternateRoutes(path, lang),
  };
}

function mainRoute(lang) {
  const path = lang === "en" ? "/" : `${LANG_PATHS[lang]}/`;
  const meta = META[lang]?.["/"];
  return {
    path,
    canonical: `${BASE}${path}`,
    title: meta?.title || `${SITE.name} — Minecraft builder, developer & projects`,
    description: meta?.description || SITE.description,
    summary: meta?.heading || SITE.description,
    alternates: alternateRoutes("/", lang),
  };
}

function sectionRoute(lang, path, key) {
  const localized = localizedPath(lang, path);
  const meta = META[lang]?.[path];
  return {
    path: localized,
    canonical: `${BASE}${localized}`,
    title: meta?.title || `${SITE.name} — ${key}`,
    description: meta?.description || SITE.description,
    summary: meta?.heading || key,
    alternates: alternateRoutes(path, lang),
  };
}

const routes = [];
for (const lang of ["en", "fr", "es"]) {
  routes.push({ ...mainRoute(lang), lang });
  routes.push({ ...sectionRoute(lang, "/architecture/", "Build gallery"), lang });
  routes.push({ ...sectionRoute(lang, "/software/", "Software projects"), lang });
  routes.push({ ...articleRoute(lang), lang });
  routes.push({ ...sectionRoute(lang, "/about/", "About"), lang });
  routes.push({ ...sectionRoute(lang, "/contact/", "Contact"), lang });
  for (const project of PROJECTS) routes.push({ ...projectRoute(project, lang), lang });
}

const ALIASES = [
  ["/builds/", "/architecture/", "en"],
  ["/buildtheearth/", "/architecture/", "en"],
  ["/development/", "/software/", "en"],
  ["/projects/", "/software/", "en"],
  ["/fr/builds/", "/fr/architecture/", "fr"],
  ["/fr/buildtheearth/", "/fr/architecture/", "fr"],
  ["/fr/developpement/", "/fr/software/", "fr"],
  ["/fr/projets/", "/fr/software/", "fr"],
  ["/fr/a-propos/", "/fr/about/", "fr"],
  ["/fr/articles/pont-neuf-toulouse-minecraft/", "/fr/article/toulouse-pont-neuf-minecraft/", "fr"],
  ["/es/galeria/", "/es/architecture/", "es"],
  ["/es/desarrollo/", "/es/software/", "es"],
  ["/es/proyectos/", "/es/software/", "es"],
  ["/es/sobre/", "/es/about/", "es"],
  ["/es/articulos/pont-neuf-toulouse-minecraft/", "/es/article/toulouse-pont-neuf-minecraft/", "es"],
  ["/search/", "/architecture/", "en"],
  ["/fr/search/", "/fr/architecture/", "fr"],
  ["/es/search/", "/es/architecture/", "es"],
  ["/fr/development/", "/fr/software/", "fr"],
  ["/fr/projects/", "/fr/software/", "fr"],
  ["/fr/builds/", "/fr/architecture/", "fr"],
  ["/fr/buildtheearth/", "/fr/architecture/", "fr"],
  ["/es/builds/", "/es/architecture/", "es"],
  ["/es/buildtheearth/", "/es/architecture/", "es"],
  ["/es/development/", "/es/software/", "es"],
  ["/es/projects/", "/es/software/", "es"],
];

function aliasRoute(alias, canonical, lang, extra = {}) {
  const meta = META[lang]?.[canonical];
  return {
    path: alias,
    canonical: `${BASE}${canonical}`,
    title: meta?.title || `${SITE.name} — ${canonical}`,
    description: meta?.description || SITE.description,
    summary: meta?.heading || SITE.description,
    alternates: alternateRoutes(canonical, lang),
    alias: true,
    ...extra,
  };
}

for (const [alias, canonical, lang] of ALIASES) {
  routes.push({ ...aliasRoute(alias, canonical, lang), lang });
}

for (const lang of ["en", "fr", "es"]) {
  const aliasRoot = lang === "en" ? "/projects" : lang === "fr" ? "/fr/projets" : "/es/proyectos";
  for (const project of PROJECTS) {
    const canonical = `/project/${project.slug}/`;
    const localized = localizedPath(lang, canonical);
    const aliases = new Set([`${aliasRoot}/${project.slug}/`, pathFor(lang, canonical)]);
    if (lang === "fr") aliases.add(`/fr/projects/${project.slug}/`);
    if (lang === "es") aliases.add(`/es/projects/${project.slug}/`);
    if (project.slug === "iprof-redesign" && lang === "fr") aliases.add("/fr/projets/refonte-iprof/");
    if (project.slug === "iprof-redesign" && lang === "es") aliases.add("/es/proyectos/rediseno-iprof/");
    const meta = META[lang]?.[`/projects/${project.slug}/`] || META.en?.[`/projects/${project.slug}/`];
    for (const alias of aliases) {
      if (alias !== localized) {
        routes.push({ ...aliasRoute(alias, localized, lang, { title: meta?.title, description: meta?.description, json: projectNodes(project, lang, `${BASE}${localized}`) }), lang });
      }
    }
  }
  for (let page = 2; page <= Math.ceil(FILES.length / 16); page += 1) {
    const alias = lang === "en" ? `/builds/page/${page}/` : `/${lang}/builds/page/${page}/`;
    const canonical = `${localizedPath(lang, "/architecture/")}?page=${page}`;
    routes.push({ ...aliasRoute(alias, canonical, lang), lang, query: `page=${page}` });
  }
}

await mkdir(out, { recursive: true });
await build({
  absWorkingDir: root,
  entryPoints: { app: "app/main.js" },
  outfile: resolve(out, "app.js"),
  bundle: true,
  format: "esm",
  target: ["es2020"],
  minify: true,
  sourcemap: false,
  legalComments: "none",
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "info",
});

const shellPromises = routes.map(async (route) => {
  const html = shell({ ...route, lang: route.lang });
  const relative = route.path === "/" ? "index.html" : `${route.path.replace(/^\//, "")}index.html`;
  const directory = dirname(resolve(out, relative));
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(out, relative), html);
});
await Promise.all(shellPromises);

const notFoundHtml = `<!doctype html>
<html lang="en">
${head({ title: "404 — Page not found | MaxLananas", description: "The page you requested does not exist in this build.", canonical: `${BASE}404.html`, lang: "en", alternates: [{ lang: "en", href: `${BASE}404.html` }, { lang: "fr", href: `${BASE}fr/404.html` }, { lang: "es", href: `${BASE}es/404.html` }] })}
<body>
${chromeFor(base, "en")}
<main id="main" tabindex="-1"></main>
${noscript("/404/", SITE.description)}
<script type="module" src="${base}app.js"></script>
</body>
</html>`;
await writeFile(resolve(out, "404.html"), notFoundHtml.replace('<meta name="robots" content="index, follow, max-image-preview:large, max-video-preview:-1">', '<meta name="robots" content="noindex, follow">'));

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.filter((route) => !route.alias).map((route) => `<url><loc>${escapeHTML(route.canonical)}</loc></url>`).join("\n")}
</urlset>
`;
await writeFile(resolve(out, "sitemap.xml"), sitemap);
await writeFile(resolve(out, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`);
  await copyFile(resolve(root, "styles.css"), resolve(out, "styles.css"));

console.log(`Generated ${routes.length} route shells, app.js and sitemap.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  buildApp().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

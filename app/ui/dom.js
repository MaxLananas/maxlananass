export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

export function el(tag, className = "", html = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[character]));
}

export function formatNumber(value) {
  return new Intl.NumberFormat("en").format(value);
}

const LINKS = {
  iprof: { label: "iProf redesign", href: "/project/iprof-redesign/" },
  bte: { label: "BuildTheEarth-related work", href: "/architecture/" },
  dev: { label: "development projects", href: "/software/" },
  about: { label: "creator profile", href: "/about/" },
  builds: { label: "screenshot gallery", href: "/architecture/" },
  modrinth: { label: "Modrinth releases", href: "https://modrinth.com/user/maxlananass" },
  homegui: { label: "HomeGUI", href: "/project/homegui/" },
  tracebte: { label: "TraceBTE", href: "/project/tracebte/" },
  railway: { label: "Railway Tools for Axiom", href: "/project/railway-tools-axiom/" },
  pineapple: { label: "PineappleUI", href: "/project/pineappleui/" },
  projects: { label: "project pages", href: "/software/" },
  lemans: { label: "Le Mans collection", href: "/project/le-mans/" },
  guide: { label: "environment guide", href: "/software/" },
  contact: { label: "contact information", href: "/contact/" },
  process: { label: "building process", href: "/" },
  strong: { label: "strong", href: "#" },
  archive: { label: "original image archive", href: "https://github.com/MaxLananas/Asset-Portfolio/releases/tag/images-v1" },
  github: { label: "GitHub", href: "https://github.com/MaxLananas" },
  bu: { label: "BuildersUtilities adaptation", href: "/project/builders-utilities-bt-corsica/" },
  gallery: { label: "gallery", href: "/architecture/" },
};

export function richText(template, links = LINKS) {
  return String(template).replace(/\{(\w+)\}/g, (match, key) => {
    const link = links[key];
    if (!link) return match;
    if (key === "strong") return "<strong>MaxLananas</strong>";
    return `<a href="${escapeHTML(link.href)}">${escapeHTML(link.label)}</a>`;
  });
}

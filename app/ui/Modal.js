import { $, $$, escapeHTML } from "./dom.js";

let cleanup = null;
let previousUrl = "";

export function openModal({ html, className = "", label = "", onKey = null, restoreUrl = true, focusSelector = null }) {
  closeModal({ restore: false });
  previousUrl = restoreUrl ? `${location.pathname}${location.search}` : "";
  const root = $("#modal-root");
  if (!root) return null;
  root.innerHTML = `<div class="modal ${className}" data-modal-open data-no-nav role="dialog" aria-modal="true" aria-label="${escapeHTML(label)}">${html}</div>`;
  document.body.classList.add("modal-open");
  const modal = $(".modal", root);
  const focusable = () => $$('button, a[href], [tabindex]:not([tabindex="-1"])', modal).filter((node) => !node.disabled && node.offsetParent !== null);
  const trap = (event) => {
    if (event.key !== "Tab") return;
    const nodes = focusable();
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  const keyHandler = (event) => {
    if (event.key === "Escape") { event.preventDefault(); closeModal(); return; }
    trap(event);
    if (onKey) onKey(event);
  };
  document.addEventListener("keydown", keyHandler);
  cleanup = () => {
    document.removeEventListener("keydown", keyHandler);
    document.body.classList.remove("modal-open");
  };
  modal.querySelector(focusSelector || ".modal-close")?.focus();
  return modal;
}

export function closeModal({ restore = true } = {}) {
  cleanup?.();
  cleanup = null;
  const root = $("#modal-root");
  if (root) root.innerHTML = "";
  document.body.classList.remove("modal-open");
  if (restore && previousUrl) {
    history.replaceState({ path: previousUrl }, "", previousUrl);
    previousUrl = "";
  }
}

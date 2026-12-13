import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { openProject } from "../../app/ui/ProjectModal.js";
import { closeModal } from "../../app/ui/Modal.js";

function mount() {
  const dom = new JSDOM("<!doctype html><html lang='en'><body><div id='modal-root'></div><div id='root'></div></body></html>", { url: "https://maxlananas.is-a.dev/project/iprof-redesign/" });
  const { window } = dom;
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.location = window.location;
  globalThis.history = window.history;
  const root = document.querySelector("#root");
  openProject("iprof-redesign", "en");
  return { window };
}

test("a project opens as an immersive showcase with working media switching", () => {
  const { window, root } = mount();
  const modal = document.querySelector(".project-modal");
  assert.ok(modal, "the showcase is mounted");
  assert.ok(modal.querySelectorAll(".project-thumb").length >= 10, "every media item has a thumbnail");
  const mainImage = modal.querySelector(".project-main-image");
  const first = mainImage.getAttribute("src");
  assert.ok(first.endsWith(".webp") && /(?:640|1280|1920)/.test(first), "the lead image is the largest available WebP variant");
  const target = modal.querySelectorAll(".project-thumb")[2];
  target.dispatchEvent(new window.Event("click", { bubbles: true }));
  assert.notEqual(mainImage.getAttribute("src"), first);
  assert.ok(modal.querySelector(".project-thumb.is-active"), "the selected thumbnail is marked active");
  assert.ok(modal.querySelector(".project-image-caption").textContent.length > 0);
  closeModal();
  assert.equal(document.querySelector(".project-modal"), null);
});

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { renderGallery } from "../../app/ui/Gallery.js";

function mount() {
  const dom = new JSDOM("<!doctype html><html lang='en'><body><div id='root'></div></body></html>", { url: "https://maxlananas.is-a.dev/architecture/" });
  const { window } = dom;
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.location = window.location;
  globalThis.history = window.history;
  const section = renderGallery("fr", { page: 1 });
  document.querySelector("#root").appendChild(section);
  return { section, window };
}

test("the gallery renders the first page and filters collaborations", () => {
  const { section } = mount();
  assert.equal(section.querySelectorAll(".plate").length, 16);
  assert.match(section.querySelector(".gallery-count").textContent, /1–16 \/ 101/);
  section.querySelector('.tab[data-filter="collab"]').dispatchEvent(new window.Event("click", { bubbles: true }));
  assert.match(section.querySelector(".gallery-count").textContent, /1–16 \/ 41/);
  assert.ok(section.querySelectorAll(".plate").length > 0);
});

test("search tolerates empty tag sets and reports an empty result", async () => {
  const { section, window } = mount();
  const input = section.querySelector("input[type='search']");
  input.value = "zzzz-no-such-capture";
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 240));
  assert.match(section.querySelector(".gallery-count").textContent, /0–0 \/ 0/);
  assert.ok(section.querySelector(".gallery-empty"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { renderReels } from "../../app/ui/Reels.js";

function mount(params = {}) {
  const dom = new JSDOM("<!doctype html><html lang='fr'><body><div id='root'></div></body></html>", { url: "https://maxlananas.is-a.dev/reels/" });
  const { window } = dom;
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.location = window.location;
  globalThis.history = window.history;
  const section = renderReels("fr", params);
  document.querySelector("#root").appendChild(section);
  return { window, section };
}

test("the reel feed renders a cover, project frames and a closing frame", () => {
  const { section } = mount();
  const frames = Array.from(section.querySelectorAll(".reel-frame"));
  assert.ok(frames.length >= 6, "enough frames to read as a feed");
  assert.equal(frames[0].classList.contains("reel-cover"), true);
  assert.equal(frames.at(-1).classList.contains("reel-closing"), true);
  assert.ok(section.querySelectorAll(".reel-image").length >= 5);
  assert.ok(section.querySelector(".reel-video, video.reel-image"), "the iProf walkthrough is part of the feed");
  assert.match(section.querySelector(".reel-counter").textContent, /^01 \/ \d{2}$/);
});

test("swiping, buttons and keys move the feed", () => {
  const { window, section } = mount();
  const track = section.querySelector(".reel-track");
  const counter = section.querySelector(".reel-counter");
  const button = section.querySelector('[data-reel="1"]');
  button.dispatchEvent(new window.Event("click", { bubbles: true }));
  assert.match(counter.textContent, /^02 \//);
  assert.match(track.style.transform, /translate3d\(0, -100vh/);
  section.querySelector(".reel-track").dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  assert.match(counter.textContent, /^03 \//);
});

test("the initial frame can be deep-linked", () => {
  const { section } = mount({ index: 2 });
  assert.match(section.querySelector(".reel-counter").textContent, /^03 \//);
});

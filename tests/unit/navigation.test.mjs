import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { NavEngine } from "../../app/nav/NavEngine.js";

async function settle(window, predicate, timeout = 2000) {
  const started = Date.now();
  while (!predicate() && Date.now() - started < timeout) {
    await new Promise((resolve) => window.setTimeout(resolve, 25));
  }
}

async function harness() {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://maxlananas.is-a.dev/" });
  const { window } = dom;
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.location = window.location;
  globalThis.history = window.history;
  globalThis.getComputedStyle = window.getComputedStyle.bind(window);
  const { gsap } = await import("gsap");
  window.gsap = gsap;
  const scrubbed = [];
  const scene = {
    scrub: (from, to, t) => scrubbed.push([from, to, t]),
    setStation: () => {},
    onFrame: () => {},
    project: () => ({ visible: true }),
  };
  const nav = new NavEngine(scene, {});
  return { nav, scrubbed };
}

test("the navigation engine reports its starting station", async () => {
  const { nav } = await harness();
  const state = nav.state();
  assert.equal(state.index, 0);
  assert.equal(state.station, "home");
  assert.equal(state.moving, false);
});

test("a programmatic jump scrubs the scene and lands on the destination", async () => {
  const { nav, scrubbed } = await harness();
  nav.goTo(2, { duration: 0.05 });
  assert.equal(nav.state().moving, true);
  await settle(window, () => !nav.state().moving);
  assert.equal(nav.state().moving, false);
  assert.equal(nav.state().index, 2);
  assert.equal(nav.state().station, "software");
  assert.ok(scrubbed.length > 1, "the scene is scrubbed between stations");
  assert.ok(scrubbed.some((step) => step[2] > 0 && step[2] < 1), "intermediate scrub values are emitted");
});

test("out-of-range jumps clamp to the existing stations", async () => {
  const { nav } = await harness();
  nav.goTo(99, { duration: 0.05 });
  await settle(window, () => !nav.state().moving);
  assert.equal(nav.state().index, 5);
  nav.goTo(-5, { duration: 0.05 });
  await settle(window, () => !nav.state().moving);
  assert.equal(nav.state().index, 0);
});

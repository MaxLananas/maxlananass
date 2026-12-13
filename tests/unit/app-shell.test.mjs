import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { load } from "cheerio";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("every route shell is a complete document that mounts the spatial runtime", async () => {
  for (const path of ["index.html", "404.html", "architecture/index.html", "software/index.html", "about/index.html", "contact/index.html", "project/iprof-redesign/index.html", "fr/architecture/index.html", "es/software/index.html"]) {
    const html = await read(path);
    const $ = load(html);
    assert.equal($("main#main").length, 1, `${path} has one main landmark`);
    assert.equal($("script[type='module']").attr("src"), "/app.js", `${path} mounts the runtime`);
    assert.ok($("link[rel='stylesheet']").attr("href")?.endsWith("styles.css"), `${path} loads the design system`);
    const robots = $("meta[name=robots]").attr("content") || "";
    if (path.endsWith("404.html")) assert.match(robots, /noindex/);
    else assert.ok(robots.startsWith("index"), `${path} is indexable`);
    assert.ok(!html.includes(">null<"), `${path} has no unresolved values`);
  }
});

test("the generated sitemap publishes canonical routes only", async () => {
  const sitemap = await read("sitemap.xml");
  const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
  assert.equal(locs.length, 78);
  assert.ok(locs.includes("https://maxlananas.is-a.dev/"));
  assert.ok(locs.includes("https://maxlananas.is-a.dev/project/iprof-redesign/"));
  assert.ok(!locs.some((loc) => loc.includes("/builds/page/") || loc.includes("/projects/")));
  assert.ok(!locs.some((loc) => loc.endsWith("/404.html")));
});

test("the runtime bundle is present and wired to the stage", async () => {
  const bundle = await read("app.js");
  assert.ok(bundle.length > 500_000);
  assert.ok(bundle.includes("WebGLRenderingContext"));
  assert.ok(bundle.includes("prefers-reduced-motion"));
});

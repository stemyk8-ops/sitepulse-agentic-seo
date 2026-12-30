import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readSharedTarget, buildShareLink } from "../js/share-link.js";
import { analyzeSite } from "../js/audit-engine.js";
import { buildDisplayPreview } from "../js/preview-tools.js";
import { BEGINNER_DIMENSIONS } from "../js/beginner-guide.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
test("share links encode only the target URL, preserve query in target and reject unsafe schemes", () => {
  const target = "https://demo.example.org/path?q=a&lang=zh#faq";
  const share = buildShareLink("https://seo.xylzy.top/llms-txt/?old=1", target);
  const parsed = new URL(share);
  assert.equal(parsed.pathname, "/");
  assert.equal(parsed.searchParams.get("url"), target);
  assert.equal(parsed.searchParams.has("old"), false);
  assert.equal(readSharedTarget(parsed.search), target);
  for (const bad of ["javascript:alert(1)", "file:///tmp/a", "https://user:secret@demo.example.org/"]) {
    assert.equal(readSharedTarget(`?url=${encodeURIComponent(bad)}`), null);
    assert.equal(buildShareLink("https://seo.xylzy.top/", bad), null);
  }
});

test("preview provides exact Unicode character counts at 60/160 boundaries", () => {
  const title = "月".repeat(60);
  const description = "a".repeat(160);
  const sample = (t, d) => analyzeSite({ url: "https://demo.example.org/", html: `<html><head><title>${t}</title><meta name="description" content="${d}"></head><body><h1>Hi</h1></body></html>` });
  const exact = buildDisplayPreview(sample(title, description));
  assert.equal(exact.titleLength, 60);
  assert.equal(exact.descriptionLength, 160);
  assert.equal(exact.titleLong, false);
  assert.equal(exact.descriptionLong, false);
  const long = buildDisplayPreview(sample(title + "月", description + "b"));
  assert.equal(long.titleLong, true);
  assert.equal(long.descriptionLong, true);
});

test("two standalone landing pages have canonical URLs, workbench links and sitemap entries", () => {
  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  for (const slug of ["llms-txt", "ai-crawler"]) {
    const html = fs.readFileSync(path.join(root, slug, "index.html"), "utf8");
    assert.match(html, new RegExp(`https://seo\\.xylzy\\.top/${slug}/`));
    assert.match(html, /href="\.\.\/"/);
    assert.match(html, /src="\.\.\/js\/entry-page\.js(?:\?v=[^"]+)?"/);
    assert.match(html, /id="entry-form"/);
    assert.ok(sitemap.includes(`<loc>https://seo.xylzy.top/${slug}/</loc>`));
  }
  assert.match(BEGINNER_DIMENSIONS.geo.zh, /大模型能不能搜到并引用你/);
  assert.match(BEGINNER_DIMENSIONS.agentic.zh, /AI 助手能不能直接对接你的网站/);
});

test("entity about page has Person+Organization JSON-LD, sameAs, sitemap, llms.txt, and footer links", () => {
  const html = fs.readFileSync(path.join(root, "about/index.html"), "utf8");
  assert.match(html, /<meta name="author" content="晏柯（月光AI工作室）">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/seo\.xylzy\.top\/about\/">/);
  assert.match(html, /src="\.\.\/js\/about-page\.js(?:\?v=[^"]+)?"/);
  assert.match(html, /class="lang-switch"/);

  const m = html.match(/<script\s+id="entity-jsonld"\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  assert.ok(m, "about/index.html missing entity-jsonld");
  const ld = JSON.parse(m[1]);
  assert.equal(ld["@context"], "https://schema.org");
  assert.ok(Array.isArray(ld["@graph"]) && ld["@graph"].length === 2);

  const person = ld["@graph"].find((n) => n["@type"] === "Person");
  const org = ld["@graph"].find((n) => n["@type"] === "Organization");
  assert.ok(person && org);
  assert.equal(person.name, "晏柯");
  assert.equal(person.alternateName, "Yan Ke");
  assert.equal(person.homeLocation.name, "Xi'an, China");
  assert.equal(person.worksFor["@id"], org["@id"]);
  assert.ok(person.sameAs.includes("https://github.com/stemyk8-ops"));
  assert.equal(org.name, "月光AI工作室");
  assert.equal(org.alternateName, "Moonlight AI Studio");
  assert.equal(org.url, "https://seo.xylzy.top/about/");
  assert.equal(org.founder["@id"], person["@id"]);

  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  assert.ok(sitemap.includes("<loc>https://seo.xylzy.top/about/</loc>"));

  const llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
  assert.ok(llms.includes("https://seo.xylzy.top/about/"));
  assert.ok(llms.includes("晏柯（月光AI工作室），西安 AI 应用/SEO 独立开发者，MoonLens SEO 作者。"));

  for (const rel of ["index.html", "llms-txt/index.html", "ai-crawler/index.html"]) {
    const page = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(page, /href="\/about\/"/, `${rel} footer missing /about/ link`);
  }
});

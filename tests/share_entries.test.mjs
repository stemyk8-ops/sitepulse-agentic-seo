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
    assert.match(html, /src="\.\.\/js\/entry-page\.js"/);
    assert.match(html, /id="entry-form"/);
    assert.ok(sitemap.includes(`<loc>https://seo.xylzy.top/${slug}/</loc>`));
  }
  assert.match(BEGINNER_DIMENSIONS.geo.zh, /大模型能不能搜到并引用你/);
  assert.match(BEGINNER_DIMENSIONS.agentic.zh, /AI 助手能不能直接对接你的网站/);
});

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VALID_BOT_STATES = new Set(["Allow", "Partial", "Default", "Disallow", "Unknown"]);
const BOTS = ["GPTBot", "ClaudeBot", "PerplexityBot", "Bytespider", "OAI-SearchBot"];

test("data/rank-data.json contains valid offline audit data for 30 sites (15 global + 15 cn)", () => {
  const raw = fs.readFileSync(path.join(root, "data/rank-data.json"), "utf8");
  const data = JSON.parse(raw);

  assert.ok(data.generatedAt && !Number.isNaN(Date.parse(data.generatedAt)), "generatedAt must be valid ISO timestamp");
  assert.ok(Array.isArray(data.sites) && data.sites.length === 30, "must cover exactly 30 sites");

  const globalCount = data.sites.filter((s) => s.group === "global").length;
  const cnCount = data.sites.filter((s) => s.group === "cn").length;
  assert.equal(globalCount, 15, "must have 15 global sites");
  assert.equal(cnCount, 15, "must have 15 cn sites");

  for (const site of data.sites) {
    assert.ok(site.domain && typeof site.domain === "string");
    assert.ok(site.score >= 0 && site.score <= 100, `${site.domain} score out of range`);
    assert.ok(site.robotsStatus !== undefined && site.robotsStatus !== null);
    assert.ok(site.llmsStatus !== undefined && site.llmsStatus !== null);
    for (const bot of BOTS) {
      assert.ok(VALID_BOT_STATES.has(site.crawlers?.[bot]), `${site.domain} invalid ${bot} state: ${site.crawlers?.[bot]}`);
    }
  }

  assert.equal(data.summary.totalSites, 30);
  assert.equal(data.summary.llmsAvailableCount, data.sites.filter((s) => s.llmsAvailable).length);
  assert.equal(data.summary.aiBlockedCount, data.sites.filter((s) => s.hasAiBlock).length);
});

test("rank/index.html has bilingual metadata, author 晏柯, Dataset+ItemList JSON-LD, sitemap, llms.txt, and footer links", () => {
  const html = fs.readFileSync(path.join(root, "rank/index.html"), "utf8");
  assert.match(html, /<meta name="author" content="晏柯（月光AI工作室）">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/seo\.xylzy\.top\/rank\/">/);
  assert.match(html, /class="lang-switch"/);
  assert.match(html, /src="\.\.\/js\/rank-page\.js(?:\?v=[^"]+)?"/);
  assert.ok(html.includes("晏柯"), "rank/index.html must include 晏柯");

  const m = html.match(/<script\s+id="rank-jsonld"\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  assert.ok(m, "rank/index.html missing rank-jsonld");
  const ld = JSON.parse(m[1]);
  assert.equal(ld["@context"], "https://schema.org");
  const dataset = ld["@graph"].find((n) => n["@type"] === "Dataset");
  const itemList = ld["@graph"].find((n) => n["@type"] === "ItemList");
  assert.ok(dataset && itemList, "JSON-LD must contain Dataset and ItemList");
  assert.equal(dataset.author.name, "晏柯");
  assert.equal(dataset.author.url, "https://seo.xylzy.top/about/");
  assert.equal(dataset.creator.name, "月光AI工作室");

  const jsSource = fs.readFileSync(path.join(root, "js/rank-page.js"), "utf8");
  assert.match(jsSource, /resolveInitialLanguage/);
  assert.match(jsSource, /\.\.\/data\/rank-data\.json/);
  assert.ok(jsSource.includes("晏柯"), "js/rank-page.js must retain 晏柯");

  const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
  assert.ok(sitemap.includes("<loc>https://seo.xylzy.top/rank/</loc>"));

  const llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8");
  assert.ok(llms.includes("https://seo.xylzy.top/rank/"));

  for (const rel of ["index.html", "llms-txt/index.html", "ai-crawler/index.html", "about/index.html"]) {
    const page = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(page, /href="\/rank\/"/, `${rel} footer missing /rank/ link`);
  }
});

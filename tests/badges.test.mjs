import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  BADGE_LABEL,
  domainToSlug,
  scoreToColor,
  buildSiteBadge,
  buildBenchmarkBadge,
  generateBadges
} from "../scripts/generate_badges.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rankData = JSON.parse(fs.readFileSync(path.join(root, "data", "rank-data.json"), "utf8"));

test("domainToSlug normalizes www prefix and punctuation", () => {
  assert.equal(domainToSlug("www.cloudflare.com"), "cloudflare-com");
  assert.equal(domainToSlug("docs.stripe.com"), "docs-stripe-com");
  assert.equal(domainToSlug("supabase.com"), "supabase-com");
  assert.equal(domainToSlug("www.bilibili.com"), "bilibili-com");
});

test("scoreToColor maps score thresholds accurately", () => {
  assert.equal(scoreToColor(100), "brightgreen");
  assert.equal(scoreToColor(80), "brightgreen");
  assert.equal(scoreToColor(79), "blue");
  assert.equal(scoreToColor(60), "blue");
  assert.equal(scoreToColor(59), "yellow");
  assert.equal(scoreToColor(40), "yellow");
  assert.equal(scoreToColor(39), "orange");
  assert.equal(scoreToColor(0), "orange");
});

test("buildSiteBadge and buildBenchmarkBadge conform to shields.io endpoint JSON schema", () => {
  const siteBadge = buildSiteBadge({ domain: "supabase.com", score: 100 });
  assert.deepEqual(siteBadge, {
    schemaVersion: 1,
    label: BADGE_LABEL,
    message: "100/100",
    color: "brightgreen"
  });
  assert.ok(!JSON.stringify(siteBadge).includes("月光AI工作室"));

  const benchBadge = buildBenchmarkBadge(rankData);
  assert.equal(benchBadge.schemaVersion, 1);
  assert.equal(benchBadge.label, "AI Crawler Ready · 晏柯");
  assert.match(benchBadge.message, /^30 Sites · Avg \d+\.\d$/);
  assert.ok(["brightgreen", "blue", "yellow", "orange"].includes(benchBadge.color));
});

test("generateBadges writes 30 site badge JSONs and benchmark.json in isolated temp dir", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "moonlens-badges-"));
  try {
    const outDir = path.join(tmpDir, "badges");
    const result = generateBadges({
      rankPath: path.join(root, "data", "rank-data.json"),
      outDir
    });
    assert.equal(result.count, 30);
    assert.ok(fs.existsSync(path.join(outDir, "benchmark.json")));
    assert.ok(fs.existsSync(path.join(outDir, "supabase-com.json")));
    assert.ok(fs.existsSync(path.join(outDir, "bilibili-com.json")));
    assert.ok(fs.existsSync(path.join(outDir, "segmentfault-com.json")));

    const sf = JSON.parse(fs.readFileSync(path.join(outDir, "segmentfault-com.json"), "utf8"));
    assert.equal(sf.schemaVersion, 1);
    assert.equal(sf.color, "orange");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("docs/BADGES.md and badges/benchmark.json exist and use unified attribution", () => {
  const doc = fs.readFileSync(path.join(root, "docs", "BADGES.md"), "utf8");
  assert.ok(doc.includes("https://seo.xylzy.top"));
  assert.ok(doc.includes("晏柯 · MoonLens SEO"));
  assert.ok(!doc.includes("月光AI工作室"));

  const benchPath = path.join(root, "badges", "benchmark.json");
  assert.ok(fs.existsSync(benchPath), "badges/benchmark.json must be generated");
  const bench = JSON.parse(fs.readFileSync(benchPath, "utf8"));
  assert.equal(bench.schemaVersion, 1);
});

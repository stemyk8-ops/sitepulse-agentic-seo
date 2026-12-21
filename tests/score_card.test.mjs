import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeSite } from "../js/audit-engine.js";
import { SAMPLES } from "../js/samples.js";
import {
  SCORE_CARD_WIDTH,
  SCORE_CARD_HEIGHT,
  SCORE_CARD_WATERMARKS,
  sanitizeDomainForFilename,
  buildScoreCardFilename,
  buildScoreCardData,
  truncateText
} from "../js/score-card.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("score card filename sanitizes domains, clamps scores, and handles edge URLs", () => {
  assert.equal(SCORE_CARD_WIDTH, 1200);
  assert.equal(SCORE_CARD_HEIGHT, 630);
  assert.equal(sanitizeDomainForFilename("https://SEO.Xylzy.Top/path?a=1#hash"), "seo.xylzy.top");
  assert.equal(sanitizeDomainForFilename("example.com/sub"), "example.com");
  assert.equal(sanitizeDomainForFilename("https://my_bad host!!/x"), "my-bad-host");
  assert.equal(sanitizeDomainForFilename(""), "site");

  assert.equal(
    buildScoreCardFilename({ url: "https://xylzy.top/tools/", overall: 92.4 }),
    "moonlens-seo-xylzy.top-92.png"
  );
  assert.equal(
    buildScoreCardFilename({ url: "https://example.org", overall: 150 }),
    "moonlens-seo-example.org-100.png"
  );
  assert.equal(
    buildScoreCardFilename({ url: "", overall: -5 }),
    "moonlens-seo-site-0.png"
  );
});

test("buildScoreCardData formats real audit results and preserves real-name watermark in ZH and EN", () => {
  const report = analyzeSite(SAMPLES.xylzy);

  for (const lang of ["zh", "en"]) {
    const data = buildScoreCardData(report, lang);
    assert.ok(data, `expected score card data for ${lang}`);
    assert.equal(data.overall, report.overall);
    assert.equal(data.domain, "xylzy.top");
    assert.match(data.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(data.metrics.length, 4);
    assert.ok(data.topIssues.length >= 1 && data.topIssues.length <= 3);
    assert.equal(data.filename, `moonlens-seo-xylzy.top-${report.overall}.png`);

    // Watermark must be fixed and retain 晏柯 in both ZH and EN
    assert.equal(data.watermark, SCORE_CARD_WATERMARKS[lang]);
    assert.ok(data.watermark.includes("晏柯"), `${lang} watermark must include 晏柯`);
    assert.ok(data.watermark.includes("seo.xylzy.top"), `${lang} watermark must include seo.xylzy.top`);
  }

  assert.ok(SCORE_CARD_WATERMARKS.zh.includes("月光AI工作室"));
  assert.ok(SCORE_CARD_WATERMARKS.en.includes("Yan Ke"));
  assert.ok(SCORE_CARD_WATERMARKS.en.includes("Moonlight AI Studio"));
});

test("buildScoreCardData handles empty report, zero-issue report, and long text truncation", () => {
  assert.equal(buildScoreCardData(null, "zh"), null);
  assert.equal(buildScoreCardData({}, "en"), null);

  const perfectReport = {
    url: "https://very-long-subdomain-name-for-testing-truncation-behavior.example.com/page",
    analyzedAt: "2026-12-21T08:00:00.000Z",
    overall: 100,
    counts: { pass: 12, warn: 0, fail: 0 },
    robots: { present: true },
    hasLlmsTxt: true,
    findings: [
      { id: "seo.title", status: "pass", weight: 15, earned: 15, titleZh: "标题正常", titleEn: "Title OK" }
    ]
  };

  const zhCard = buildScoreCardData(perfectReport, "zh");
  assert.equal(zhCard.topIssues.length, 0);
  assert.equal(zhCard.emptyIssuesText, "当前未发现高优先级问题");
  assert.ok(zhCard.domain.endsWith("…"));

  const enCard = buildScoreCardData(perfectReport, "en");
  assert.equal(enCard.topIssues.length, 0);
  assert.equal(enCard.emptyIssuesText, "No high-priority issues found");

  assert.equal(truncateText("abcdef", 4), "abc…");
  assert.equal(truncateText("abc", 4), "abc");
});

test("app.js wires Save Score Card button without native alert", () => {
  const appSource = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  assert.match(appSource, /import\s+\{\s*exportScoreCardPng\s*\}\s+from\s+"\.\/score-card\.js"/);
  assert.match(appSource, /export-score-card-btn/);
  assert.match(appSource, /score-card-status/);
  assert.doesNotMatch(appSource, /\balert\(/);
});

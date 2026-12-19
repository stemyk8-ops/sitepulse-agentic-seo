import test from "node:test";
import assert from "node:assert/strict";
import { analyzeSite, parseRobotsTxt, extractDocumentData } from "../js/audit-engine.js";
import { SAMPLES } from "../js/samples.js";
import { generateFixBundle, buildMarkdownReport } from "../js/fix-generator.js";
import { answerLocally } from "../js/local-agent.js";
import { BEGINNER_FINDINGS, getTopQuickWins, buildAiFixPrompt } from "../js/beginner-guide.js";

test("xylzy.top live snapshot produces expected grounded scores and gaps", () => {
  const report = analyzeSite(SAMPLES.xylzy);
  assert.ok(report.scores.seo >= 55 && report.scores.seo <= 95, `SEO score: ${report.scores.seo}`);
  assert.ok(report.scores.geo >= 80, `GEO score should be high for xylzy.top: ${report.scores.geo}`);
  assert.equal(report.hasLlmsTxt, true);
  assert.equal(report.hasSitemap, true);
  assert.equal(report.robots.wellKnownBlocked, true);
  assert.equal(report.extracted.jsonLdValidCount, 0);
  const ogFinding = report.findings.find((f) => f.id === "seo.og");
  assert.equal(ogFinding.status, "fail");
});

test("export_b2b sample detects blocked AI crawlers and missing llms.txt", () => {
  const report = analyzeSite(SAMPLES.export_b2b);
  assert.ok(report.scores.seo >= 85, `Expected strong SEO: ${report.scores.seo}`);
  assert.ok(report.scores.structured >= 85, `Expected strong JSON-LD: ${report.scores.structured}`);
  const blocked = report.robots.crawlers.filter((c) => c.status === "blocked").map((c) => c.name);
  assert.deepEqual(blocked.sort(), ["Bytespider", "ClaudeBot", "GPTBot"]);
  assert.equal(report.hasLlmsTxt, false);
});

test("missing_seo sample scores low across all four dimensions", () => {
  const report = analyzeSite(SAMPLES.missing_seo);
  assert.ok(report.overall < 40, `Expected low overall score: ${report.overall}`);
  assert.equal(report.extracted.h1s.length, 2);
  assert.equal(report.extracted.imgsMissingAlt, 4);
  assert.ok(report.robots.crawlers.every((c) => c.status === "blocked"));
});

test("robots.txt parser handles Allow/Disallow precedence accurately", () => {
  const parsed = parseRobotsTxt(`
User-agent: *
Disallow: /

User-agent: Googlebot
Allow: /

User-agent: GPTBot
Allow: /
`);
  const byName = Object.fromEntries(parsed.crawlers.map((c) => [c.name, c.status]));
  assert.equal(byName.Googlebot, "allowed");
  assert.equal(byName.GPTBot, "allowed");
  assert.equal(byName.ClaudeBot, "blocked");
  assert.equal(byName.PerplexityBot, "blocked");
  assert.equal(byName["OAI-SearchBot"], "blocked");
});

test("extractDocumentData parses JSON-LD types and agent-manifest link", () => {
  const doc = extractDocumentData(`
    <html lang="en"><head>
      <title>Demo Agentic Site</title>
      <link rel="agent-manifest" href="./agent-manifest.json">
      <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebSite"},{"@type":"FAQPage"}]}</script>
    </head><body><header></header><nav></nav><main><h1>Hello</h1></main><footer></footer></body></html>
  `);
  assert.equal(doc.agentManifestLink, "./agent-manifest.json");
  assert.deepEqual(doc.jsonLdTypes.sort(), ["FAQPage", "WebSite"]);
  assert.equal(doc.landmarks.length, 4);
});

test("fix generator builds valid JSON-LD, AI-friendly robots.txt, llms.txt, and Markdown report", () => {
  const report = analyzeSite(SAMPLES.missing_seo);
  const fixes = generateFixBundle(report);
  assert.match(fixes.headTags, /rel="agent-manifest"/);
  assert.match(fixes.robotsTxt, /User-agent: GPTBot/);
  assert.match(fixes.robotsTxt, /Allow: \/\.well-known\//);
  assert.match(fixes.llmsTxt, /^#\s+/m);
  const jsonText = fixes.jsonLd.replace(/^<script[^>]*>\s*/i, "").replace(/\s*<\/script>$/i, "");
  const parsed = JSON.parse(jsonText);
  assert.equal(parsed["@context"], "https://schema.org");

  const mdZh = buildMarkdownReport(report, fixes, "zh");
  const mdEn = buildMarkdownReport(report, fixes, "en");
  assert.match(mdZh, /小月亮 SEO 体检（MoonLens SEO）诊断报告/);
  assert.match(mdEn, /MoonLens SEO Diagnostic Report/);
});

test("local zero-key agent answers rewrite, llms.txt, crawler, and priority queries", () => {
  const report = analyzeSite(SAMPLES.export_b2b);
  const fixes = generateFixBundle(report);
  const rTitle = answerLocally("帮我重写更适合谷歌 SEO 的标题和描述", report, fixes, "zh");
  assert.match(rTitle, /推荐 Title/);
  const rLlms = answerLocally("Generate llms.txt", report, fixes, "en");
  assert.match(rLlms, /```markdown/);
  const rBots = answerLocally("哪些 AI 爬虫被拦截了？", report, fixes, "zh");
  assert.match(rBots, /GPTBot/);
  assert.match(rBots, /ClaudeBot/);
  const rDefault = answerLocally("Give me priority fixes", report, fixes, "en");
  assert.match(rDefault, /overall health score/i);
});

test("beginner guide translates every finding ID and ranks Top 3 quick wins", () => {
  const report = analyzeSite(SAMPLES.xylzy);
  for (const finding of report.findings) {
    const meta = BEGINNER_FINDINGS[finding.id];
    assert.ok(meta, `missing beginner translation for ${finding.id}`);
    assert.ok(meta.nameZh && meta.metaphorZh && meta.impactZh);
    assert.ok(meta.nameEn && meta.metaphorEn && meta.impactEn);
  }

  const top3 = getTopQuickWins(report, 3);
  assert.equal(top3.length, 3);
  assert.ok(top3[0].overallGain >= top3[1].overallGain);
  assert.ok(top3[1].overallGain >= top3[2].overallGain);

  const missingReport = analyzeSite(SAMPLES.missing_seo);
  const missingTop3 = getTopQuickWins(missingReport, 3);
  assert.equal(missingTop3.length, 3);
  assert.ok(missingTop3[0].overallGain >= 6);
});

test("AI coding assistant fix prompt generates bilingual copy-ready instructions", () => {
  const report = analyzeSite(SAMPLES.export_b2b);
  const fixes = generateFixBundle(report);

  const zhPrompt = buildAiFixPrompt(report, fixes, "zh");
  assert.match(zhPrompt, /GPTBot/);
  assert.match(zhPrompt, /llms\.txt/);
  assert.match(zhPrompt, /robots\.txt/);
  assert.match(zhPrompt, /JSON-LD/);
  assert.match(zhPrompt, /大白话/);

  const enPrompt = buildAiFixPrompt(report, fixes, "en");
  assert.match(enPrompt, /GPTBot/);
  assert.match(enPrompt, /llms\.txt/);
  assert.match(enPrompt, /robots\.txt/);
  assert.match(enPrompt, /JSON-LD/);
  assert.match(enPrompt, /plain English/i);
});

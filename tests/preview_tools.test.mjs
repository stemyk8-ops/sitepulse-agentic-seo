import test from "node:test";
import assert from "node:assert/strict";
import { analyzeSite, parseRobotsTxt } from "../js/audit-engine.js";
import { buildDisplayPreview, generateDownloadFiles } from "../js/preview-tools.js";

const url = "https://example.org/tools/pdf";
const html = `<html lang="zh-CN"><head><title>${"标题".repeat(31)}</title>
<meta name="description" content="${"描述".repeat(81)}">
<meta property="og:title" content="社交标题"><meta property="og:description" content="转发介绍">
<meta property="og:image" content="/cover.png">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"示例"}</script>
</head><body><nav><a href="/guide">使用说明</a><a href="javascript:alert(1)">坏链接</a></nav>
<main><h1>工具</h1><h2>操作步骤</h2><p>先选择文件，再开始处理。</p></main></body></html>`;

test("preview uses fetched metadata, headings, first paragraph and schema without inventing a citation", () => {
  const preview = buildDisplayPreview(analyzeSite({ url, html }));
  assert.equal(preview.titleLong, true);
  assert.equal(preview.descriptionLong, true);
  assert.equal(preview.ogTitle, "社交标题");
  assert.match(preview.excerpt, /工具 · 操作步骤 · 先选择文件/);
  assert.match(preview.excerpt, /示例$/);
  assert.deepEqual(preview.schema, ["WebSite"]);
});

test("seven crawler decisions distinguish explicit allow, block, default and missing file", () => {
  const text = `User-agent: *\nDisallow: /private\n\nUser-agent: Googlebot\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /tools\n\nUser-agent: OAI-SearchBot\nAllow: /tools/`;
  const bots = Object.fromEntries(parseRobotsTxt(text, url).crawlers.map((c) => [c.name, c.status]));
  assert.equal(Object.keys(bots).length, 7);
  assert.equal(bots.Googlebot, "allowed");
  assert.equal(bots.GPTBot, "blocked");
  assert.equal(bots["OAI-SearchBot"], "allowed");
  assert.equal(bots.ClaudeBot, "default");
  assert.equal(parseRobotsTxt("", url).crawlers[0].status, "unknown");
  assert.equal(parseRobotsTxt("User-agent: *\nDisallow: /private", "https://example.org/private").crawlers[0].status, "blocked");
});

test("download files use audited URL and nav, preserve existing robots, and produce WebSite only", () => {
  const robotsTxt = "User-agent: *\nDisallow: /private\n";
  const files = generateDownloadFiles(analyzeSite({ url, html, robotsTxt }));
  assert.equal(files.robotsTxt, robotsTxt);
  assert.match(files.llmsTxt, /\[使用说明\]\(https:\/\/example.org\/guide\)/);
  assert.doesNotMatch(files.llmsTxt, /javascript:/);
  assert.doesNotMatch(files.llmsTxt, /example\.com/);
  const json = JSON.parse(files.jsonLd.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]);
  assert.equal(json["@type"], "WebSite");
  assert.equal(json.url, url);
  assert.equal(json.description.length, 162);
  assert.equal(generateDownloadFiles(analyzeSite({ url: "not a url", html })), null);
});

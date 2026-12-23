import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  computeDiff,
  buildReleaseNotes,
  buildShortArticleZh,
  buildSpokenScriptZh,
  buildWeeklyContentPack,
  generateWeeklyDiff
} from "../scripts/generate_weekly_diff.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const realRankData = JSON.parse(fs.readFileSync(path.join(root, "data", "rank-data.json"), "utf8"));

function cloneData(data) {
  return JSON.parse(JSON.stringify(data));
}

test("computeDiff detects score, llms.txt, hasAiBlock, and robots.txt changes", () => {
  const prev = cloneData(realRankData);
  const curr = cloneData(realRankData);
  prev.generatedAt = "2026-12-14T10:00:00.000Z";
  curr.generatedAt = "2026-12-21T10:40:27.745Z";

  // 1. DeepSeek adds llms.txt (+30 score)
  const deepseek = curr.sites.find((s) => s.domain === "www.deepseek.com");
  deepseek.llmsStatus = 200;
  deepseek.llmsAvailable = true;
  deepseek.llmsBytes = 4200;
  deepseek.score = 100;

  // 2. GitHub loses llms.txt (-30 score) and unblocks Bytespider (+6 score)
  const github = curr.sites.find((s) => s.domain === "github.com");
  github.llmsStatus = 404;
  github.llmsAvailable = false;
  github.llmsBytes = 0;
  github.crawlers.Bytespider = "Partial";
  github.hasAiBlock = false;
  github.score = 50;

  // 3. SegmentFault robots.txt recovers (404 -> 200)
  const sf = curr.sites.find((s) => s.domain === "segmentfault.com");
  sf.robotsStatus = 200;
  sf.robotsReadable = true;
  sf.score = 20;

  const diff = computeDiff(prev, curr);
  assert.equal(diff.isFirstRun, false);
  assert.equal(diff.hasChanges, true);
  assert.equal(diff.changes.length, 3);

  const dsChange = diff.changes.find((c) => c.domain === "www.deepseek.com");
  assert.equal(dsChange.llmsChangeType, "added");
  assert.equal(dsChange.scoreDelta, 30);

  const ghChange = diff.changes.find((c) => c.domain === "github.com");
  assert.equal(ghChange.llmsChangeType, "lost");
  assert.equal(ghChange.aiBlockChangeType, "unblocked");
  assert.equal(ghChange.scoreDelta, -24);

  const sfChange = diff.changes.find((c) => c.domain === "segmentfault.com");
  assert.equal(sfChange.robotsChangeType, "recovered");
  assert.equal(sfChange.scoreDelta, 20);

  const releaseNotes = buildReleaseNotes(diff);
  assert.ok(releaseNotes.includes("DeepSeek"));
  assert.ok(releaseNotes.includes("新增上线"));
  assert.ok(releaseNotes.includes("GitHub"));
  assert.ok(releaseNotes.includes("解除封禁"));
  assert.ok(releaseNotes.includes("恢复可读"));
  assert.ok(releaseNotes.includes("https://seo.xylzy.top"));
  assert.ok(releaseNotes.includes("晏柯 · MoonLens SEO"));
  assert.ok(releaseNotes.includes("Yan Ke · MoonLens SEO"));
  assert.ok(!releaseNotes.includes("月光AI工作室"));

  const article = buildShortArticleZh(diff);
  const articleChars = article.replace(/\s+/g, "").length;
  assert.ok(articleChars >= 300 && articleChars <= 500, `Short article char count ${articleChars} out of 300-500 range`);
  assert.ok(article.includes("晏柯 · MoonLens SEO"));
  assert.ok(!article.includes("月光AI工作室"));

  const spoken = buildSpokenScriptZh(diff);
  assert.ok(spoken.length <= 150, `Spoken script length ${spoken.length} exceeds 150`);
  assert.ok(spoken.includes("晏柯 · MoonLens SEO"));
  assert.ok(!spoken.includes("月光AI工作室"));
});

test("computeDiff gracefully degrades when no changes or first run without history", () => {
  const curr = cloneData(realRankData);

  // Scenario A: first run (prevData = null)
  const firstRunDiff = computeDiff(null, curr);
  assert.equal(firstRunDiff.isFirstRun, true);
  assert.equal(firstRunDiff.hasChanges, false);
  assert.equal(firstRunDiff.changes.length, 0);

  const firstRelease = buildReleaseNotes(firstRunDiff);
  assert.ok(firstRelease.includes("首次建立对比基准"));
  assert.ok(firstRelease.includes("Initial Baseline"));
  assert.ok(firstRelease.includes("晏柯 · MoonLens SEO"));
  assert.ok(firstRelease.includes("Yan Ke · MoonLens SEO"));
  assert.ok(!firstRelease.includes("月光AI工作室"));

  // Scenario B: identical previous snapshot (no changes)
  const prev = cloneData(realRankData);
  prev.generatedAt = "2026-12-14T10:00:00.000Z";
  const noChangeDiff = computeDiff(prev, curr);
  assert.equal(noChangeDiff.isFirstRun, false);
  assert.equal(noChangeDiff.hasChanges, false);
  assert.equal(noChangeDiff.changes.length, 0);

  const noChangeRelease = buildReleaseNotes(noChangeDiff);
  assert.ok(noChangeRelease.includes("本周无字段变动"));
  assert.ok(noChangeRelease.includes("No Site Changes This Week"));
  assert.ok(!noChangeRelease.includes("月光AI工作室"));

  const pack = buildWeeklyContentPack(noChangeDiff);
  assert.ok(pack.includes("掘金 / 知乎 / 头条短稿"));
  assert.ok(pack.includes("30 秒口播 / 录屏脚本"));
  assert.ok(pack.includes("晏柯 · MoonLens SEO"));
  assert.ok(!pack.includes("月光AI工作室"));

  const article = buildShortArticleZh(noChangeDiff);
  const articleChars = article.replace(/\s+/g, "").length;
  assert.ok(articleChars >= 300 && articleChars <= 500, `No-change article char count ${articleChars} out of 300-500 range`);

  const spoken = buildSpokenScriptZh(noChangeDiff);
  assert.ok(spoken.length <= 150, `No-change spoken script length ${spoken.length} exceeds 150`);
});

test("generateWeeklyDiff writes both report files in temp directory", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "moonlens-weekly-diff-"));
  try {
    const outDir = path.join(tmpDir, "reports");
    const res = generateWeeklyDiff({
      prevPath: path.join(tmpDir, "non-existent.json"),
      currPath: path.join(root, "data", "rank-data.json"),
      outDir,
      useGit: false
    });
    assert.equal(res.diff.isFirstRun, true);
    assert.ok(fs.existsSync(res.releaseNotesPath));
    assert.ok(fs.existsSync(res.contentPackPath));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

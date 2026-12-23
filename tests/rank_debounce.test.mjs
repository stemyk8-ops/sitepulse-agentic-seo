import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  applyStaleFallback,
  fetchResourceWithRetry,
  isTransientBlockStatus
} from "../scripts/generate_rank_data.mjs";
import {
  computeDiff,
  buildReleaseNotes,
  buildShortArticleZh,
  buildSpokenScriptZh
} from "../scripts/generate_weekly_diff.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const realRankData = JSON.parse(fs.readFileSync(path.join(root, "data", "rank-data.json"), "utf8"));

test("isTransientBlockStatus flags timeout, 403, and error but not 404 or 200", () => {
  assert.equal(isTransientBlockStatus("timeout"), true);
  assert.equal(isTransientBlockStatus(403), true);
  assert.equal(isTransientBlockStatus("error"), true);
  assert.equal(isTransientBlockStatus(404), false);
  assert.equal(isTransientBlockStatus(200), false);
});

test("fetchResourceWithRetry retries once on 403 or timeout and succeeds if retry returns 200", async () => {
  let calls = 0;
  const mockFetch = async () => {
    calls += 1;
    if (calls === 1) {
      return {
        status: 403,
        headers: new Headers({ "content-type": "text/html" }),
        text: async () => "Forbidden"
      };
    }
    return {
      status: 200,
      headers: new Headers({ "content-type": "text/plain" }),
      text: async () => "User-agent: *\nAllow: /\n"
    };
  };

  const res = await fetchResourceWithRetry("https://example.com/robots.txt", {
    fetchImpl: mockFetch,
    retryDelayMs: 0
  });
  assert.equal(calls, 2);
  assert.equal(res.status, 200);
  assert.equal(res.ok, true);
});

test("applyStaleFallback preserves previous valid snapshot on WAF 403 or timeout and marks stale", () => {
  const prevSubstack = {
    domain: "substack.com",
    nameZh: "Substack",
    nameEn: "Substack",
    group: "global",
    robotsStatus: 200,
    robotsReadable: true,
    llmsStatus: 200,
    llmsAvailable: true,
    llmsBytes: 21281,
    crawlers: {
      GPTBot: "Partial",
      ClaudeBot: "Partial",
      PerplexityBot: "Partial",
      Bytespider: "Partial",
      "OAI-SearchBot": "Partial"
    },
    hasAiBlock: false,
    score: 80
  };

  const blockedFresh = {
    ...prevSubstack,
    robotsStatus: 403,
    robotsReadable: false,
    llmsStatus: 403,
    llmsAvailable: false,
    llmsBytes: 0,
    crawlers: {
      GPTBot: "Unknown",
      ClaudeBot: "Unknown",
      PerplexityBot: "Unknown",
      Bytespider: "Unknown",
      "OAI-SearchBot": "Unknown"
    },
    score: 0
  };

  const recovered = applyStaleFallback(blockedFresh, prevSubstack);
  assert.equal(recovered.score, 80);
  assert.equal(recovered.robotsReadable, true);
  assert.equal(recovered.llmsAvailable, true);
  assert.equal(recovered.stale, true);
  assert.equal(recovered.last_fetch_error, "robots=403, llms=403");

  // Legitimate 404 must NOT trigger stale fallback
  const legit404 = { ...blockedFresh, robotsStatus: 404, llmsStatus: 404 };
  const kept404 = applyStaleFallback(legit404, prevSubstack);
  assert.equal(kept404.score, 0);
  assert.equal(kept404.stale, undefined);

  // Without previous valid snapshot, do not fabricate
  const noPrev = applyStaleFallback(blockedFresh, null);
  assert.equal(noPrev.score, 0);
  assert.equal(noPrev.stale, undefined);
});

test("release-notes and weekly-content-pack transparently report stale fallback sites", () => {
  const curr = JSON.parse(JSON.stringify(realRankData));
  curr.sites[0].stale = true;
  curr.sites[0].last_fetch_error = "robots=403, llms=403";
  curr.sites[1].stale = true;
  curr.sites[1].last_fetch_error = "robots=timeout, llms=timeout";

  const diff = computeDiff(null, curr);
  assert.equal(diff.currStats.staleCount, 2);

  const notes = buildReleaseNotes(diff);
  assert.ok(notes.includes("本期 2 家站点因采集端网络/WAF 暂沿用上期快照"));
  assert.ok(notes.includes("Stale Fallback Notice"));
  assert.ok(!notes.includes("月光AI工作室"));

  const article = buildShortArticleZh(diff);
  const chars = article.replace(/\s+/g, "").length;
  assert.ok(article.includes("本期 2 家站点因采集端网络/WAF 暂沿用上期快照"));
  assert.ok(chars >= 300 && chars <= 500, `Short article with stale notice char count ${chars} out of 300-500 range`);

  const spoken = buildSpokenScriptZh(diff);
  assert.ok(spoken.length <= 150);
});

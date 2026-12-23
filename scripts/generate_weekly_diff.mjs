import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_CURR_PATH = path.join(root, "data", "rank-data.json");
const DEFAULT_OUT_DIR = path.join(root, "reports");
const TOOL_URL = "https://seo.xylzy.top";
const RANK_URL = "https://seo.xylzy.top/rank/";
const AUTHOR_ZH = "晏柯 · MoonLens SEO";
const AUTHOR_EN = "Yan Ke · MoonLens SEO";

function round2(value) {
  return Number(value.toFixed(2));
}

function pct1(part, total) {
  if (!total) return "0.0";
  return ((part / total) * 100).toFixed(1);
}

function formatSigned(delta, decimals = 0) {
  const factor = 10 ** decimals;
  const rounded = Math.round(delta * factor) / factor;
  const text = decimals > 0 ? Math.abs(rounded).toFixed(decimals) : String(Math.abs(rounded));
  if (rounded > 0) return `+${text}`;
  if (rounded < 0) return `-${text}`;
  return decimals > 0 ? (0).toFixed(decimals) : "0";
}

export function computeStats(data) {
  const sites = Array.isArray(data?.sites) ? data.sites : [];
  const globalSites = sites.filter((s) => s.group === "global");
  const cnSites = sites.filter((s) => s.group === "cn");

  const mean = (arr) => (arr.length ? round2(arr.reduce((sum, s) => sum + Number(s.score || 0), 0) / arr.length) : 0);

  const globalLlmsSites = globalSites.filter((s) => Boolean(s.llmsAvailable));
  const cnLlmsSites = cnSites.filter((s) => Boolean(s.llmsAvailable));
  const blockedSites = sites.filter((s) => Boolean(s.hasAiBlock));
  const globalRobotsReadableCount = globalSites.filter((s) => Boolean(s.robotsReadable)).length;
  const cnRobotsReadableCount = cnSites.filter((s) => Boolean(s.robotsReadable)).length;
  const globalAiBlockedCount = globalSites.filter((s) => Boolean(s.hasAiBlock)).length;
  const cnAiBlockedCount = cnSites.filter((s) => Boolean(s.hasAiBlock)).length;
  const robotsReadableCount = globalRobotsReadableCount + cnRobotsReadableCount;
  const llmsAvailableCount = sites.filter((s) => Boolean(s.llmsAvailable)).length;
  const cnHtmlFallbackCount = cnSites.filter((s) => s.llmsStatus === "html-fallback").length;
  const staleSites = sites.filter((s) => Boolean(s.stale));

  const snapshotTime = data?.snapshot_time || data?.generatedAt || "";
  const snapshotDate = snapshotTime ? String(snapshotTime).slice(0, 10) : new Date().toISOString().slice(0, 10);

  return {
    snapshotTime: snapshotTime || `${snapshotDate}T00:00:00.000Z`,
    snapshotDate,
    totalSites: sites.length,
    globalSitesCount: globalSites.length,
    cnSitesCount: cnSites.length,
    avgScore: mean(sites),
    globalAvgScore: mean(globalSites),
    cnAvgScore: mean(cnSites),
    robotsReadableCount,
    globalRobotsReadableCount,
    cnRobotsReadableCount,
    llmsAvailableCount,
    llmsAvailablePct: pct1(llmsAvailableCount, sites.length),
    globalLlmsCount: globalLlmsSites.length,
    globalLlmsPct: pct1(globalLlmsSites.length, globalSites.length),
    cnLlmsCount: cnLlmsSites.length,
    cnLlmsPct: pct1(cnLlmsSites.length, cnSites.length),
    aiBlockedCount: blockedSites.length,
    globalAiBlockedCount,
    cnAiBlockedCount,
    cnHtmlFallbackCount,
    staleCount: staleSites.length,
    staleSites,
    globalLlmsSites,
    cnLlmsSites,
    blockedSites,
    topSites: [...sites].sort((a, b) => (b.score - a.score) || (a.rank - b.rank)).slice(0, 5)
  };
}

function diffCrawlers(prevCrawlers = {}, currCrawlers = {}) {
  const bots = new Set([...Object.keys(prevCrawlers || {}), ...Object.keys(currCrawlers || {})]);
  const changes = [];
  for (const bot of bots) {
    const before = prevCrawlers?.[bot] ?? "Unknown";
    const after = currCrawlers?.[bot] ?? "Unknown";
    if (before !== after) {
      changes.push({ bot, before, after });
    }
  }
  return changes;
}

export function computeDiff(prevData, currData) {
  const currStats = computeStats(currData);
  const hasPrev = Boolean(prevData && Array.isArray(prevData.sites) && prevData.sites.length > 0);
  const prevStats = hasPrev ? computeStats(prevData) : null;

  if (!hasPrev) {
    return {
      isFirstRun: true,
      hasChanges: false,
      prevStats: null,
      currStats,
      avgScoreDelta: 0,
      llmsCountDelta: 0,
      aiBlockedDelta: 0,
      changes: [],
      addedSites: [],
      removedSites: []
    };
  }

  const prevMap = new Map(prevData.sites.map((s) => [s.domain, s]));
  const currMap = new Map((currData.sites || []).map((s) => [s.domain, s]));

  const changes = [];
  const addedSites = [];
  const removedSites = [];

  for (const curr of currData.sites || []) {
    const prev = prevMap.get(curr.domain);
    if (!prev) {
      addedSites.push(curr);
      continue;
    }

    const scoreDelta = Number(curr.score || 0) - Number(prev.score || 0);
    const scoreChanged = scoreDelta !== 0;

    const llmsAvailChanged = Boolean(prev.llmsAvailable) !== Boolean(curr.llmsAvailable);
    const llmsStatusChanged = String(prev.llmsStatus) !== String(curr.llmsStatus);
    let llmsChangeType = "unchanged";
    if (!prev.llmsAvailable && curr.llmsAvailable) llmsChangeType = "added";
    else if (prev.llmsAvailable && !curr.llmsAvailable) llmsChangeType = "lost";
    else if (llmsStatusChanged) llmsChangeType = "status_changed";

    const hasAiBlockChanged = Boolean(prev.hasAiBlock) !== Boolean(curr.hasAiBlock);
    let aiBlockChangeType = "unchanged";
    if (!prev.hasAiBlock && curr.hasAiBlock) aiBlockChangeType = "blocked";
    else if (prev.hasAiBlock && !curr.hasAiBlock) aiBlockChangeType = "unblocked";

    const robotsReadableChanged = Boolean(prev.robotsReadable) !== Boolean(curr.robotsReadable);
    const robotsStatusChanged = String(prev.robotsStatus) !== String(curr.robotsStatus);
    let robotsChangeType = "unchanged";
    if (!prev.robotsReadable && curr.robotsReadable) robotsChangeType = "recovered";
    else if (prev.robotsReadable && !curr.robotsReadable) robotsChangeType = "unreadable";
    else if (robotsStatusChanged) robotsChangeType = "status_changed";

    const crawlerChanges = diffCrawlers(prev.crawlers, curr.crawlers);

    if (
      scoreChanged ||
      llmsAvailChanged ||
      llmsStatusChanged ||
      hasAiBlockChanged ||
      robotsReadableChanged ||
      robotsStatusChanged ||
      crawlerChanges.length > 0
    ) {
      changes.push({
        domain: curr.domain,
        nameZh: curr.nameZh || curr.domain,
        nameEn: curr.nameEn || curr.domain,
        group: curr.group || "unknown",
        prevScore: Number(prev.score || 0),
        currScore: Number(curr.score || 0),
        scoreDelta,
        scoreChanged,
        prevLlmsAvailable: Boolean(prev.llmsAvailable),
        currLlmsAvailable: Boolean(curr.llmsAvailable),
        prevLlmsStatus: prev.llmsStatus,
        currLlmsStatus: curr.llmsStatus,
        llmsChangeType,
        prevHasAiBlock: Boolean(prev.hasAiBlock),
        currHasAiBlock: Boolean(curr.hasAiBlock),
        aiBlockChangeType,
        prevRobotsReadable: Boolean(prev.robotsReadable),
        currRobotsReadable: Boolean(curr.robotsReadable),
        prevRobotsStatus: prev.robotsStatus,
        currRobotsStatus: curr.robotsStatus,
        robotsChangeType,
        crawlerChanges
      });
    }
  }

  for (const prev of prevData.sites || []) {
    if (!currMap.has(prev.domain)) {
      removedSites.push(prev);
    }
  }

  changes.sort((a, b) => {
    const llmsWeight = (c) => (c.llmsChangeType === "added" || c.llmsChangeType === "lost" ? 2 : 0);
    const blockWeight = (c) => (c.aiBlockChangeType !== "unchanged" ? 1 : 0);
    const weightDiff = (llmsWeight(b) + blockWeight(b)) - (llmsWeight(a) + blockWeight(a));
    if (weightDiff !== 0) return weightDiff;
    if (Math.abs(b.scoreDelta) !== Math.abs(a.scoreDelta)) return Math.abs(b.scoreDelta) - Math.abs(a.scoreDelta);
    return a.domain.localeCompare(b.domain);
  });

  return {
    isFirstRun: false,
    hasChanges: changes.length > 0 || addedSites.length > 0 || removedSites.length > 0,
    prevStats,
    currStats,
    avgScoreDelta: round2(currStats.avgScore - prevStats.avgScore),
    llmsCountDelta: currStats.llmsAvailableCount - prevStats.llmsAvailableCount,
    aiBlockedDelta: currStats.aiBlockedCount - prevStats.aiBlockedCount,
    changes,
    addedSites,
    removedSites
  };
}

function formatLlmsCellZh(c) {
  if (c.llmsChangeType === "added") return `新增上线 (${c.prevLlmsStatus} → ${c.currLlmsStatus})`;
  if (c.llmsChangeType === "lost") return `失效 (${c.prevLlmsStatus} → ${c.currLlmsStatus})`;
  if (c.llmsChangeType === "status_changed") return `状态变更 (${c.prevLlmsStatus} → ${c.currLlmsStatus})`;
  return c.currLlmsAvailable ? `有效 (${c.currLlmsStatus})` : `无 (${c.currLlmsStatus})`;
}

function formatLlmsCellEn(c) {
  if (c.llmsChangeType === "added") return `Added (${c.prevLlmsStatus} -> ${c.currLlmsStatus})`;
  if (c.llmsChangeType === "lost") return `Lost (${c.prevLlmsStatus} -> ${c.currLlmsStatus})`;
  if (c.llmsChangeType === "status_changed") return `Status changed (${c.prevLlmsStatus} -> ${c.currLlmsStatus})`;
  return c.currLlmsAvailable ? `Valid (${c.currLlmsStatus})` : `Missing (${c.currLlmsStatus})`;
}

function formatAiBlockCellZh(c) {
  if (c.aiBlockChangeType === "blocked") return "新增封禁 (false → true)";
  if (c.aiBlockChangeType === "unblocked") return "解除封禁 (true → false)";
  if (c.crawlerChanges.length > 0) {
    return c.crawlerChanges.map((b) => `${b.bot}: ${b.before}→${b.after}`).join(", ");
  }
  return c.currHasAiBlock ? "有封禁 (无变化)" : "无封禁 (无变化)";
}

function formatAiBlockCellEn(c) {
  if (c.aiBlockChangeType === "blocked") return "Newly blocked (false -> true)";
  if (c.aiBlockChangeType === "unblocked") return "Unblocked (true -> false)";
  if (c.crawlerChanges.length > 0) {
    return c.crawlerChanges.map((b) => `${b.bot}: ${b.before}->${b.after}`).join(", ");
  }
  return c.currHasAiBlock ? "Blocked (unchanged)" : "No block (unchanged)";
}

function formatRobotsCellZh(c) {
  if (c.robotsChangeType === "recovered") return `恢复可读 (${c.prevRobotsStatus} → ${c.currRobotsStatus})`;
  if (c.robotsChangeType === "unreadable") return `变为不可读 (${c.prevRobotsStatus} → ${c.currRobotsStatus})`;
  if (c.robotsChangeType === "status_changed") return `状态变更 (${c.prevRobotsStatus} → ${c.currRobotsStatus})`;
  return c.currRobotsReadable ? `可读 (${c.currRobotsStatus})` : `不可读 (${c.currRobotsStatus})`;
}

function formatRobotsCellEn(c) {
  if (c.robotsChangeType === "recovered") return `Recovered (${c.prevRobotsStatus} -> ${c.currRobotsStatus})`;
  if (c.robotsChangeType === "unreadable") return `Unreadable (${c.prevRobotsStatus} -> ${c.currRobotsStatus})`;
  if (c.robotsChangeType === "status_changed") return `Status changed (${c.prevRobotsStatus} -> ${c.currRobotsStatus})`;
  return c.currRobotsReadable ? `Readable (${c.currRobotsStatus})` : `Unreadable (${c.currRobotsStatus})`;
}

function summarizeSiteChangeZh(c) {
  const parts = [];
  if (c.llmsChangeType === "added") parts.push("新增上线 llms.txt");
  else if (c.llmsChangeType === "lost") parts.push("llms.txt 失效");
  else if (c.llmsChangeType === "status_changed") parts.push(`llms.txt 状态由 ${c.prevLlmsStatus} 变为 ${c.currLlmsStatus}`);

  if (c.aiBlockChangeType === "blocked") parts.push("新增 AI 爬虫封禁");
  else if (c.aiBlockChangeType === "unblocked") parts.push("解除 AI 爬虫封禁");

  if (c.robotsChangeType === "recovered") parts.push("robots.txt 恢复可读");
  else if (c.robotsChangeType === "unreadable") parts.push("robots.txt 不可读");
  else if (c.robotsChangeType === "status_changed") parts.push(`robots.txt 状态变为 ${c.currRobotsStatus}`);

  if (c.scoreChanged) {
    parts.push(`得分 ${c.prevScore}→${c.currScore}（${formatSigned(c.scoreDelta)}）`);
  }
  return `${c.nameZh}（${parts.join("，")}）`;
}

export function buildReleaseNotes(diff) {
  const { currStats: c, prevStats: p, isFirstRun, hasChanges, changes } = diff;
  const cnLlmsZh = c.cnLlmsSites.length ? c.cnLlmsSites.map((s) => s.nameZh).join("、") : "暂无";
  const cnLlmsEn = c.cnLlmsSites.length ? c.cnLlmsSites.map((s) => s.nameEn).join(", ") : "None";
  const blockedZh = c.blockedSites.length ? c.blockedSites.map((s) => s.nameZh).join("、") : "暂无";
  const blockedEn = c.blockedSites.length ? c.blockedSites.map((s) => s.nameEn).join(", ") : "None";

  const avgDeltaSuffixZh = !isFirstRun ? `（较上期 ${formatSigned(diff.avgScoreDelta, 2)}）` : "";
  const avgDeltaSuffixEn = !isFirstRun ? ` (${formatSigned(diff.avgScoreDelta, 2)} vs previous)` : "";
  const llmsDeltaSuffixZh = !isFirstRun ? `（较上期 ${formatSigned(diff.llmsCountDelta)}）` : "";
  const llmsDeltaSuffixEn = !isFirstRun ? ` (${formatSigned(diff.llmsCountDelta)} vs previous)` : "";

  const zhChangeSection = hasChanges
    ? [
        `### 本周变动站点雷达（共 ${changes.length} 家）`,
        "",
        "| 站点 | 分组 | 分数变化 | llms.txt 变化 | AI 封禁 / 爬虫策略 | robots.txt |",
        "| --- | --- | --- | --- | --- | --- |",
        ...changes.map(
          (item) =>
            `| ${item.nameZh} (\`${item.domain}\`) | ${item.group === "global" ? "海外" : "中文"} | ${item.prevScore} → ${item.currScore} (${formatSigned(item.scoreDelta)}) | ${formatLlmsCellZh(item)} | ${formatAiBlockCellZh(item)} | ${formatRobotsCellZh(item)} |`
        )
      ].join("\n")
    : [
        isFirstRun
          ? "### 本周 30 站大盘概览（首次建立对比基准）"
          : "### 本周 30 站大盘概览（本周无字段变动）",
        "",
        isFirstRun
          ? "当前为首次生成周报对比基准，无历史快照可供逐站对比，以下呈现本期 30 站实测大盘与中外反差核心数据："
          : `对比上一期快照（\`${p.snapshotTime}\`），本期 30 家主流网站的分数、\`llms.txt\`、\`hasAiBlock\` 与 \`robots.txt\` 均保持不变。以下呈现本周大盘与中外反差核心数据：`,
        "",
        "| 维度 | 海外 15 站 | 中文 15 站 | 30 站合计 |",
        "| --- | --- | --- | --- |",
        `| AI 就绪均分 | ${c.globalAvgScore.toFixed(2)} | ${c.cnAvgScore.toFixed(2)} | ${c.avgScore.toFixed(2)} |`,
        `| 有效 \`llms.txt\` | ${c.globalLlmsCount} / ${c.globalSitesCount} (${c.globalLlmsPct}%) | ${c.cnLlmsCount} / ${c.cnSitesCount} (${c.cnLlmsPct}%) | ${c.llmsAvailableCount} / ${c.totalSites} (${c.llmsAvailablePct}%) |`,
        `| \`robots.txt\` 可读 | ${c.globalRobotsReadableCount} / ${c.globalSitesCount} | ${c.cnRobotsReadableCount} / ${c.cnSitesCount} | ${c.robotsReadableCount} / ${c.totalSites} |`,
        `| 封禁 AI 爬虫站点数 | ${c.globalAiBlockedCount} / ${c.globalSitesCount} | ${c.cnAiBlockedCount} / ${c.cnSitesCount} | ${c.aiBlockedCount} / ${c.totalSites}（${blockedZh}） |`
      ].join("\n");

  const enChangeSection = hasChanges
    ? [
        `### Weekly Site Diff Radar (${changes.length} Changed)`,
        "",
        "| Site | Group | Score | llms.txt | AI Block / Crawlers | robots.txt |",
        "| --- | --- | --- | --- | --- | --- |",
        ...changes.map(
          (item) =>
            `| ${item.nameEn} (\`${item.domain}\`) | ${item.group === "global" ? "Global" : "China"} | ${item.prevScore} -> ${item.currScore} (${formatSigned(item.scoreDelta)}) | ${formatLlmsCellEn(item)} | ${formatAiBlockCellEn(item)} | ${formatRobotsCellEn(item)} |`
        )
      ].join("\n")
    : [
        isFirstRun
          ? "### 30-Site Overview (Initial Baseline)"
          : "### 30-Site Overview (No Site Changes This Week)",
        "",
        isFirstRun
          ? "No previous snapshot was available; this release establishes the initial baseline for weekly diff tracking."
          : `Compared with the previous snapshot (\`${p.snapshotTime}\`), no changes were detected in score, \`llms.txt\`, \`hasAiBlock\`, or \`robots.txt\` across all ${c.totalSites} sites.`,
        "",
        "| Metric | Global (15) | China (15) | Total (30) |",
        "| --- | --- | --- | --- |",
        `| Mean Score | ${c.globalAvgScore.toFixed(2)} | ${c.cnAvgScore.toFixed(2)} | ${c.avgScore.toFixed(2)} |`,
        `| Valid \`llms.txt\` | ${c.globalLlmsCount} / ${c.globalSitesCount} (${c.globalLlmsPct}%) | ${c.cnLlmsCount} / ${c.cnSitesCount} (${c.cnLlmsPct}%) | ${c.llmsAvailableCount} / ${c.totalSites} (${c.llmsAvailablePct}%) |`,
        `| Readable \`robots.txt\` | ${c.globalRobotsReadableCount} / ${c.globalSitesCount} | ${c.cnRobotsReadableCount} / ${c.cnSitesCount} | ${c.robotsReadableCount} / ${c.totalSites} |`,
        `| AI Crawler Blocked | ${c.globalAiBlockedCount} / ${c.globalSitesCount} | ${c.cnAiBlockedCount} / ${c.cnSitesCount} | ${c.aiBlockedCount} / ${c.totalSites} (${blockedEn}) |`
      ].join("\n");

  const staleZhList = c.staleSites.map((s) => `${s.nameZh}（${s.last_fetch_error || "WAF/timeout"}）`).join("、");
  const staleEnList = c.staleSites.map((s) => `${s.nameEn} (${s.last_fetch_error || "WAF/timeout"})`).join(", ");
  const staleLineZh =
    c.staleCount > 0
      ? `\n- **采集防抖说明**：本期 ${c.staleCount} 家站点因采集端网络/WAF 暂沿用上期快照（已标记 \`stale: true\`）：${staleZhList}`
      : "";
  const staleLineEn =
    c.staleCount > 0
      ? `\n- **Stale Fallback Notice**: ${c.staleCount} site(s) temporarily retained their previous valid snapshot due to runner network/WAF (\`stale: true\`): ${staleEnList}`
      : "";

  return `# MoonLens SEO 每周 GEO & AI 爬虫监测周报 (${c.snapshotDate})

## 中文摘要

- **数据时间**：\`${c.snapshotTime}\`${!isFirstRun ? `（对比基准：\`${p.snapshotTime}\`）` : ""}
- **30 站均分**：**${c.avgScore.toFixed(2)}**${avgDeltaSuffixZh}（海外 15 站：${c.globalAvgScore.toFixed(2)}，中文 15 站：${c.cnAvgScore.toFixed(2)}）
- **中外 \`llms.txt\` 对比**：全站有效 **${c.llmsAvailableCount}/${c.totalSites}**（${c.llmsAvailablePct}%）${llmsDeltaSuffixZh} — 海外 **${c.globalLlmsCount}/${c.globalSitesCount}**（${c.globalLlmsPct}%） vs 中文 **${c.cnLlmsCount}/${c.cnSitesCount}**（${c.cnLlmsPct}%，已上线：${cnLlmsZh}）
- **\`robots.txt\` 与 AI 封禁**：可读 ${c.robotsReadableCount}/${c.totalSites}；明确封禁至少一家 AI 爬虫 ${c.aiBlockedCount}/${c.totalSites}（${blockedZh}）${staleLineZh}

${zhChangeSection}

- **在线工具与榜单**：${TOOL_URL} ｜ [30 站实时排行榜](${RANK_URL})
- **署名**：${AUTHOR_ZH}

---

## English Summary

- **Snapshot Time**: \`${c.snapshotTime}\`${!isFirstRun ? ` (vs \`${p.snapshotTime}\`)` : ""}
- **30-Site Mean Score**: **${c.avgScore.toFixed(2)}**${avgDeltaSuffixEn} (Global 15: ${c.globalAvgScore.toFixed(2)}, China 15: ${c.cnAvgScore.toFixed(2)})
- **Global vs China \`llms.txt\`**: **${c.llmsAvailableCount}/${c.totalSites}** valid (${c.llmsAvailablePct}%)${llmsDeltaSuffixEn} — Global **${c.globalLlmsCount}/${c.globalSitesCount}** (${c.globalLlmsPct}%) vs China **${c.cnLlmsCount}/${c.cnSitesCount}** (${c.cnLlmsPct}%, live: ${cnLlmsEn})
- **\`robots.txt\` & AI Blocks**: ${c.robotsReadableCount}/${c.totalSites} readable; ${c.aiBlockedCount}/${c.totalSites} blocking at least one AI crawler (${blockedEn})${staleLineEn}

${enChangeSection}

- **Live Tool & Leaderboard**: ${TOOL_URL} | [30-Site Benchmark](${RANK_URL})
- **Author**: ${AUTHOR_EN}
`;
}

export function buildShortArticleZh(diff) {
  const { currStats: c, isFirstRun, hasChanges, changes } = diff;
  const cnLlmsZh = c.cnLlmsSites.length ? c.cnLlmsSites.map((s) => s.nameZh).join("、") : "暂无";
  const blockedZh = c.blockedSites.length ? c.blockedSites.map((s) => s.nameZh).join("、") : "暂无";
  const fallbackNote = c.cnHtmlFallbackCount > 0 ? `，另有 ${c.cnHtmlFallbackCount} 家中文站返回 HTML 兜底页` : "";
  const staleNote = c.staleCount > 0 ? `（注：本期 ${c.staleCount} 家站点因采集端网络/WAF 暂沿用上期快照）` : "";

  if (hasChanges && changes.length > 0) {
    const scoreDeltaText = formatSigned(diff.avgScoreDelta, 2);
    const listed = changes.slice(0, 3).map(summarizeSiteChangeZh).join("；");
    const extra = changes.length > 3 ? `等共 ${changes.length} 家站点` : "";
    return [
      `【${c.snapshotDate} 实测】本周 30 家主流网站 AI 爬虫与 llms.txt 雷达更新（15 家海外 + 15 家中文）。`,
      "",
      `大盘数据：30 站 AI 就绪均分 ${c.avgScore.toFixed(2)} 分（较上期 ${scoreDeltaText}），海外 15 站均分 ${c.globalAvgScore.toFixed(2)}，中文 15 站均分 ${c.cnAvgScore.toFixed(2)}。robots.txt 可读 ${c.robotsReadableCount}/${c.totalSites} 家，明确封禁 AI 爬虫 ${c.aiBlockedCount} 家（${blockedZh}）。`,
      "",
      `中外 llms.txt 反差：海外 15 站有 ${c.globalLlmsCount} 家有效上线（${c.globalLlmsPct}%），中文 15 站仅 ${c.cnLlmsCount} 家（${c.cnLlmsPct}%，为${cnLlmsZh}）。`,
      "",
      `本周监测到 ${changes.length} 家站点变动：${listed}${extra}。${staleNote}`,
      "",
      `所有数字均来自公开文件实测快照，完整榜单与单站体检见 ${TOOL_URL} 。`,
      "",
      `—— ${AUTHOR_ZH}`
    ].join("\n");
  }

  const stabilityNote = isFirstRun
    ? "本期为首次建立周度对比基准"
    : "对比上期快照，本周 30 家站点各项指标保持稳定无变动";

  return [
    `【${c.snapshotDate} 实测】本周 30 家主流网站 AI 爬虫与 llms.txt 体检快照更新（15 家海外 + 15 家中文），${stabilityNote}。`,
    "",
    `大盘核心数据：30 站 AI 就绪均分 ${c.avgScore.toFixed(2)} 分，海外 15 站均分 ${c.globalAvgScore.toFixed(2)} 分，中文 15 站均分 ${c.cnAvgScore.toFixed(2)} 分。全站 robots.txt 可读 ${c.robotsReadableCount}/${c.totalSites} 家，明确封禁 AI 爬虫的站点共 ${c.aiBlockedCount} 家（${blockedZh}）。`,
    "",
    `中外反差焦点在 llms.txt 落地率：海外 15 站已有 ${c.globalLlmsCount} 家提供有效 llms.txt（占比 ${c.globalLlmsPct}%），中文 15 站仅 ${c.cnLlmsCount} 家（占比 ${c.cnLlmsPct}%，目前为${cnLlmsZh}）${fallbackNote}。${staleNote}`,
    "",
    `以上均基于公开文件自动抓取统计，完整 30 站榜单与免费单站检测见 ${TOOL_URL} 。`,
    "",
    `—— ${AUTHOR_ZH}`
  ].join("\n");
}

export function buildSpokenScriptZh(diff) {
  const { currStats: c, hasChanges, changes } = diff;
  if (hasChanges && changes.length > 0) {
    const lead = changes[0];
    let leadAction = `得分变更为${lead.currScore}`;
    if (lead.llmsChangeType === "added") leadAction = "新增上线llms.txt";
    else if (lead.llmsChangeType === "lost") leadAction = "llms.txt失效";
    else if (lead.aiBlockChangeType === "blocked") leadAction = "新增AI爬虫封禁";
    else if (lead.aiBlockChangeType === "unblocked") leadAction = "解除AI爬虫封禁";
    else if (lead.robotsChangeType === "recovered") leadAction = "robots.txt恢复可读";
    else if (lead.robotsChangeType === "unreadable") leadAction = "robots.txt不可读";

    const script = `${c.snapshotDate}实测更新：30站AI友好度均分${c.avgScore.toFixed(1)}，本周${changes.length}家变动，重点是${lead.nameZh}${leadAction}。llms.txt海外15站占${c.globalLlmsCount}家，中文15站仅${c.cnLlmsCount}家。完整榜单见seo.xylzy.top，${AUTHOR_ZH}。`;
    return script.length <= 150 ? script : script.slice(0, 150);
  }

  const script = `${c.snapshotDate}实测快照：30家主流网站AI友好度均分${c.avgScore.toFixed(1)}，本周各站策略稳定无变动。llms.txt海外15站有${c.globalLlmsCount}家，中文15站仅${c.cnLlmsCount}家，${c.aiBlockedCount}家封禁AI爬虫。完整榜单见seo.xylzy.top，${AUTHOR_ZH}。`;
  return script.length <= 150 ? script : script.slice(0, 150);
}

export function buildWeeklyContentPack(diff) {
  const article = buildShortArticleZh(diff);
  const spoken = buildSpokenScriptZh(diff);
  const { currStats: c } = diff;

  return `# 每周 GEO 中文传播弹药包（${c.snapshotDate}）

> 数据来源：\`data/rank-data.json\`（快照时间：\`${c.snapshotTime}\`）｜署名：${AUTHOR_ZH}

---

## ① 掘金 / 知乎 / 头条短稿（可直接复制发布）

${article}

---

## ② 30 秒口播 / 录屏脚本（150 字以内）

${spoken}
`;
}

export function loadPreviousSnapshot({ prevPath, currData, useGit = true, cwd = root } = {}) {
  if (prevPath && fs.existsSync(prevPath)) {
    return JSON.parse(fs.readFileSync(prevPath, "utf8"));
  }
  if (!useGit) return null;

  const tryGitShow = (ref) => {
    try {
      const out = execFileSync("git", ["show", `${ref}:data/rank-data.json`], {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"]
      });
      return JSON.parse(out);
    } catch {
      return null;
    }
  };

  const getSnapTime = (d) => d?.snapshot_time || d?.generatedAt || "";
  const currTime = getSnapTime(currData);

  const headData = tryGitShow("HEAD");
  if (!headData) return null;

  const sameAsHead =
    getSnapTime(headData) === currTime &&
    JSON.stringify({ summary: headData.summary, sites: headData.sites }) ===
      JSON.stringify({ summary: currData?.summary, sites: currData?.sites });

  if (!sameAsHead) return headData;

  try {
    const commits = execFileSync("git", ["log", "-n", "2", "--format=%H", "--", "data/rank-data.json"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    })
      .trim()
      .split(/\r?\n/)
      .filter(Boolean);
    if (commits.length >= 2) {
      return tryGitShow(commits[1]);
    }
  } catch {
    return null;
  }

  return null;
}

export function generateWeeklyDiff({
  prevPath = "",
  currPath = DEFAULT_CURR_PATH,
  outDir = DEFAULT_OUT_DIR,
  useGit = true,
  cwd = root
} = {}) {
  const currData = JSON.parse(fs.readFileSync(currPath, "utf8"));
  const prevData = loadPreviousSnapshot({ prevPath, currData, useGit, cwd });
  const diff = computeDiff(prevData, currData);

  const releaseNotes = buildReleaseNotes(diff);
  const contentPack = buildWeeklyContentPack(diff);

  fs.mkdirSync(outDir, { recursive: true });
  const releaseNotesPath = path.join(outDir, "release-notes.md");
  const contentPackPath = path.join(outDir, "weekly-content-pack.md");

  fs.writeFileSync(releaseNotesPath, releaseNotes, "utf8");
  fs.writeFileSync(contentPackPath, contentPack, "utf8");

  return {
    diff,
    releaseNotes,
    contentPack,
    releaseNotesPath,
    contentPackPath
  };
}

function parseCliArgs(argv) {
  const opts = { prevPath: "", currPath: DEFAULT_CURR_PATH, outDir: DEFAULT_OUT_DIR, useGit: true };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--prev" && argv[i + 1]) {
      opts.prevPath = argv[++i];
    } else if (arg === "--curr" && argv[i + 1]) {
      opts.currPath = argv[++i];
    } else if (arg === "--out-dir" && argv[i + 1]) {
      opts.outDir = argv[++i];
    } else if (arg === "--no-git") {
      opts.useGit = false;
    }
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseCliArgs(process.argv.slice(2));
  const result = generateWeeklyDiff(opts);
  console.log(
    `Weekly diff generated: isFirstRun=${result.diff.isFirstRun}, hasChanges=${result.diff.hasChanges}, changedSites=${result.diff.changes.length}`
  );
  console.log(`Written: ${result.releaseNotesPath}`);
  console.log(`Written: ${result.contentPackPath}`);
}

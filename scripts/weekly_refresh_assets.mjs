import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rankJsonPath = path.join(root, "data", "rank-data.json");
const rankCsvPath = path.join(root, "data", "rank-data.csv");
const sitemapPath = path.join(root, "sitemap.xml");
const releaseDir = path.join(root, "dist", "dataset-release");

export const INDEXNOW_KEY = "7c4e9a2b8f1d4063a5c8e2f91b4d7a3e";
export const INDEXNOW_URLS = [
  "https://seo.xylzy.top/",
  "https://seo.xylzy.top/rank/",
  "https://seo.xylzy.top/about/",
  "https://seo.xylzy.top/llms-txt/",
  "https://seo.xylzy.top/ai-crawler/"
];

function csvEscape(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCsv(data) {
  const snapshotTime = data.snapshot_time || data.generatedAt || "";
  const toolVersion = data.tool_version || "moonlens-seo/1.0.0";
  const headers = [
    "rank",
    "domain",
    "name_zh",
    "name_en",
    "group",
    "robots_status",
    "robots_readable",
    "llms_status",
    "llms_available",
    "llms_bytes",
    "gptbot",
    "claudebot",
    "perplexitybot",
    "bytespider",
    "oai_searchbot",
    "has_ai_block",
    "score",
    "snapshot_time",
    "tool_version"
  ];
  const rows = [headers.join(",")];
  for (const s of data.sites || []) {
    const c = s.crawlers || {};
    rows.push(
      [
        s.rank,
        s.domain,
        s.nameZh,
        s.nameEn,
        s.group,
        s.robotsStatus,
        s.robotsReadable,
        s.llmsStatus,
        s.llmsAvailable,
        s.llmsBytes,
        c.GPTBot ?? "",
        c.ClaudeBot ?? "",
        c.PerplexityBot ?? "",
        c.Bytespider ?? "",
        c["OAI-SearchBot"] ?? "",
        s.hasAiBlock,
        s.score,
        snapshotTime,
        toolVersion
      ]
        .map(csvEscape)
        .join(",")
    );
  }
  return `${rows.join("\n")}\n`;
}

export function buildDatasetReadme(data) {
  const sites = data.sites || [];
  const snapshotTime = data.snapshot_time || data.generatedAt || "";
  const toolVersion = data.tool_version || "moonlens-seo/1.0.0";
  const snapshotDate = snapshotTime.slice(0, 10) || new Date().toISOString().slice(0, 10);
  const globalSites = sites.filter((s) => s.group === "global");
  const cnSites = sites.filter((s) => s.group === "cn");
  const avg = (arr) => (arr.length ? (arr.reduce((a, b) => a + b.score, 0) / arr.length).toFixed(2) : "0.00");
  const robotsReadable = sites.filter((s) => s.robotsReadable).length;
  const llmsAvail = sites.filter((s) => s.llmsAvailable).length;
  const globalLlms = globalSites.filter((s) => s.llmsAvailable).length;
  const cnLlms = cnSites.filter((s) => s.llmsAvailable).length;
  const aiBlocked = sites.filter((s) => s.hasAiBlock).length;

  return `---
license: mit
pretty_name: "AI Crawler Readiness & llms.txt Benchmark (2026)"
language:
  - en
  - zh
tags:
  - seo
  - geo
  - llms-txt
  - ai-crawlers
  - benchmark
size_categories:
  - n<1K
---

# AI Crawler Readiness & llms.txt Benchmark (2026)

Weekly automated benchmark measuring how ${sites.length} major websites (${globalSites.length} global, ${cnSites.length} China) configure \`robots.txt\`, \`llms.txt\`, and access policies for five major AI crawlers (\`GPTBot\`, \`ClaudeBot\`, \`PerplexityBot\`, \`Bytespider\`, \`OAI-SearchBot\`).

> **中文简介**：每周自动重跑 ${sites.length} 个主流网站（${globalSites.length} 个海外站点 + ${cnSites.length} 个中文站点）的 \`robots.txt\`、\`llms.txt\` 与五大 AI 爬虫放行策略实测数据。

## Author & Links

- **Author**: Yan Ke (晏柯) · MoonLens SEO / 月光AI工作室
- **Live Leaderboard**: https://seo.xylzy.top/rank/
- **About**: https://seo.xylzy.top/about/
- **GitHub Repository**: https://github.com/stemyk8-ops/sitepulse-agentic-seo

## Latest Snapshot Summary

- **Snapshot Time**: \`${snapshotTime}\`
- **Tool Version**: \`${toolVersion}\`
- **Total Sites**: ${sites.length} (Global: ${globalSites.length}, China: ${cnSites.length})
- **Readable \`robots.txt\`**: ${robotsReadable} / ${sites.length}
- **Valid \`llms.txt\`**: ${llmsAvail} / ${sites.length} (Global: ${globalLlms} / ${globalSites.length}, China: ${cnLlms} / ${cnSites.length})
- **AI Crawler Blocked**: ${aiBlocked} / ${sites.length}
- **Mean Score**: ${avg(sites)} (Global: ${avg(globalSites)}, China: ${avg(cnSites)})

## Changelog

- **${snapshotDate}** (\`${toolVersion}\`): Automated weekly refresh via GitHub Actions — ${sites.length} sites audited, ${llmsAvail} valid \`llms.txt\`, mean score ${avg(sites)}.

## License

MIT License.
`;
}

function cmdExport() {
  const data = JSON.parse(fs.readFileSync(rankJsonPath, "utf8"));
  const csv = buildCsv(data);
  fs.writeFileSync(rankCsvPath, csv, "utf8");

  fs.mkdirSync(releaseDir, { recursive: true });
  fs.copyFileSync(rankJsonPath, path.join(releaseDir, "ai_crawler_readiness_2026.json"));
  fs.writeFileSync(path.join(releaseDir, "ai_crawler_readiness_2026.csv"), csv, "utf8");
  fs.writeFileSync(path.join(releaseDir, "README.md"), buildDatasetReadme(data), "utf8");

  const kaggleMeta = {
    title: "Chinese & Global Websites AI Crawler Readiness & llms.txt Benchmark (2026)",
    id: "xuruode/chinese-websites-ai-crawler-readiness-2026",
    licenses: [{ name: "MIT" }]
  };
  fs.writeFileSync(path.join(releaseDir, "dataset-metadata.json"), `${JSON.stringify(kaggleMeta, null, 2)}\n`, "utf8");

  const csvRows = csv.trimEnd().split("\n").length - 1;
  if (csvRows !== (data.sites || []).length) {
    throw new Error(`CSV row count (${csvRows}) != JSON site count (${(data.sites || []).length})`);
  }
  console.log(`Exported CSV (${csvRows} rows) & release bundle to ${releaseDir}`);
}

function cmdSitemap() {
  const today = new Date().toISOString().slice(0, 10);
  let xml = fs.readFileSync(sitemapPath, "utf8");
  for (const targetUrl of ["https://seo.xylzy.top/", "https://seo.xylzy.top/rank/"]) {
    const escaped = targetUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(<loc>${escaped}<\\/loc>\\s*<lastmod>)([^<]+)(<\\/lastmod>)`);
    if (!re.test(xml)) {
      throw new Error(`Could not find <loc>${targetUrl}</loc> in sitemap.xml`);
    }
    xml = xml.replace(re, `$1${today}$3`);
  }
  fs.writeFileSync(sitemapPath, xml, "utf8");
  console.log(`Updated sitemap.xml lastmod to ${today} for / and /rank/`);
}

async function cmdIndexNow(dryRun = false) {
  const keyFile = path.join(root, `${INDEXNOW_KEY}.txt`);
  if (!fs.existsSync(keyFile) || fs.readFileSync(keyFile, "utf8").trim() !== INDEXNOW_KEY) {
    throw new Error(`IndexNow key file missing or mismatched: ${keyFile}`);
  }
  const payload = {
    host: "seo.xylzy.top",
    key: INDEXNOW_KEY,
    keyLocation: `https://seo.xylzy.top/${INDEXNOW_KEY}.txt`,
    urlList: INDEXNOW_URLS
  };
  if (dryRun) {
    console.log("IndexNow dry-run payload valid:", JSON.stringify(payload));
    return;
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch("https://api.indexnow.org/indexnow", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify(payload)
      });
      if (res.ok || res.status === 202) {
        console.log(`IndexNow submitted successfully (HTTP ${res.status}, attempt ${attempt})`);
        return;
      }
      console.warn(`IndexNow attempt ${attempt} returned HTTP ${res.status}`);
    } catch (err) {
      console.warn(`IndexNow attempt ${attempt} failed:`, err.message);
    }
    if (attempt < 3) await new Promise((r) => setTimeout(r, 3000 * attempt));
  }
  throw new Error("IndexNow submission failed after 3 attempts");
}

const cmd = process.argv[2];
const isDryRun = process.argv.includes("--dry-run");
if (cmd === "export") {
  cmdExport();
} else if (cmd === "sitemap") {
  cmdSitemap();
} else if (cmd === "indexnow") {
  await cmdIndexNow(isDryRun);
} else {
  console.error("Usage: node scripts/weekly_refresh_assets.mjs <export|sitemap|indexnow> [--dry-run]");
  process.exit(1);
}

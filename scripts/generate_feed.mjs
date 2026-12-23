import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_RANK_PATH = path.join(root, "data", "rank-data.json");
const DEFAULT_FEED_PATH = path.join(root, "feed.xml");

export const FEED_URL = "https://seo.xylzy.top/feed.xml";
export const SITE_URL = "https://seo.xylzy.top";
export const REPO_URL = "https://github.com/stemyk8-ops/sitepulse-agentic-seo";
export const FEED_ID = "tag:seo.xylzy.top,2026:weekly-geo-benchmark";
export const AUTHOR_NAME = "晏柯 · MoonLens SEO";
const MAX_ENTRIES = 52;

export function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function unescapeXml(str) {
  return String(str ?? "")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

export function buildEntryFromSnapshot(data) {
  const sites = Array.isArray(data?.sites) ? data.sites : [];
  const globalSites = sites.filter((s) => s.group === "global");
  const cnSites = sites.filter((s) => s.group === "cn");
  const avg = sites.length ? (sites.reduce((sum, s) => sum + Number(s.score || 0), 0) / sites.length).toFixed(2) : "0.00";
  const globalLlms = globalSites.filter((s) => s.llmsAvailable).length;
  const cnLlms = cnSites.filter((s) => s.llmsAvailable).length;
  const llmsTotal = sites.filter((s) => s.llmsAvailable).length;
  const robotsReadable = sites.filter((s) => s.robotsReadable).length;
  const aiBlocked = sites.filter((s) => s.hasAiBlock).length;
  const staleCount = sites.filter((s) => s.stale).length;

  const updated = data?.snapshot_time || data?.generatedAt || new Date().toISOString();
  const snapshotDate = String(updated).slice(0, 10);
  const id = `tag:seo.xylzy.top,${snapshotDate}:weekly-geo-${snapshotDate}`;
  const releaseUrl = `${REPO_URL}/releases/tag/weekly-${snapshotDate}`;
  const staleNote = staleCount > 0 ? `（注：${staleCount} 家站点因采集端网络/WAF 暂沿用上期快照）` : "";

  return {
    id,
    title: `MoonLens SEO 每周 GEO & AI 爬虫监测周报 (${snapshotDate}) — 30 站均分 ${avg}`,
    updated,
    link: releaseUrl,
    summary: `数据时间 ${updated}：30 站 AI 就绪均分 ${avg}（robots.txt 可读 ${robotsReadable}/${sites.length}，有效 llms.txt ${llmsTotal}/${sites.length}：海外 ${globalLlms}/${globalSites.length} vs 中文 ${cnLlms}/${cnSites.length}，封禁 AI 爬虫 ${aiBlocked} 家）${staleNote}。完整榜单与免费单站体检见 ${SITE_URL}。—— ${AUTHOR_NAME}`
  };
}

export function parseExistingEntries(xmlText) {
  if (!xmlText || typeof xmlText !== "string") return [];
  const entries = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let match;
  while ((match = entryRegex.exec(xmlText)) !== null) {
    const block = match[1];
    const readTag = (tag) => {
      const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`));
      return m ? unescapeXml(m[1].trim()) : "";
    };
    const linkMatch = block.match(/<link[^>]*href="([^"]+)"/);
    const id = readTag("id");
    if (!id) continue;
    entries.push({
      id,
      title: readTag("title"),
      updated: readTag("updated"),
      link: linkMatch ? unescapeXml(linkMatch[1]) : SITE_URL,
      summary: readTag("summary")
    });
  }
  return entries;
}

export function mergeFeedEntries(existingEntries, nextEntry) {
  const byId = new Map();
  for (const item of existingEntries || []) {
    if (item?.id) byId.set(item.id, item);
  }
  const prevSameId = byId.get(nextEntry.id);
  if (!prevSameId || prevSameId.updated !== nextEntry.updated || prevSameId.summary !== nextEntry.summary) {
    byId.set(nextEntry.id, nextEntry);
  }
  return [...byId.values()]
    .sort((a, b) => String(b.updated).localeCompare(String(a.updated)) || String(b.id).localeCompare(String(a.id)))
    .slice(0, MAX_ENTRIES);
}

export function renderAtomXml(entries) {
  const feedUpdated = entries[0]?.updated || new Date().toISOString();
  const entryXml = entries
    .map(
      (e) => `  <entry>
    <id>${escapeXml(e.id)}</id>
    <title>${escapeXml(e.title)}</title>
    <updated>${escapeXml(e.updated)}</updated>
    <link href="${escapeXml(e.link)}" rel="alternate" />
    <author>
      <name>${escapeXml(AUTHOR_NAME)}</name>
      <uri>${escapeXml(SITE_URL)}</uri>
    </author>
    <summary type="text">${escapeXml(e.summary)}</summary>
  </entry>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${escapeXml(FEED_ID)}</id>
  <title>MoonLens SEO · 每周 AI 爬虫与 llms.txt 监测订阅源</title>
  <subtitle>30 家中外主流网站 robots.txt、llms.txt 与五大 AI 爬虫策略每周实测更新 — ${escapeXml(AUTHOR_NAME)}</subtitle>
  <updated>${escapeXml(feedUpdated)}</updated>
  <link href="${escapeXml(FEED_URL)}" rel="self" type="application/atom+xml" />
  <link href="${escapeXml(SITE_URL)}" rel="alternate" type="text/html" />
  <author>
    <name>${escapeXml(AUTHOR_NAME)}</name>
    <uri>${escapeXml(SITE_URL)}</uri>
  </author>
${entryXml}
</feed>
`;
}

export function generateFeed({
  rankPath = DEFAULT_RANK_PATH,
  feedPath = DEFAULT_FEED_PATH
} = {}) {
  const data = JSON.parse(fs.readFileSync(rankPath, "utf8"));
  const existingXml = fs.existsSync(feedPath) ? fs.readFileSync(feedPath, "utf8") : "";
  const existingEntries = parseExistingEntries(existingXml);
  const nextEntry = buildEntryFromSnapshot(data);
  const merged = mergeFeedEntries(existingEntries, nextEntry);
  const xml = renderAtomXml(merged);

  fs.writeFileSync(feedPath, xml, "utf8");
  return {
    feedPath,
    entryCount: merged.length,
    latestEntry: merged[0],
    xml
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = generateFeed();
  console.log(`Generated Atom feed: ${res.feedPath} (${res.entryCount} entries, latest=${res.latestEntry.id})`);
}

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outPath = path.join(root, "data", "rank-data.json");

const USER_AGENT = "MoonLensSEO-RankBot/1.0 (+https://seo.xylzy.top/rank/)";
const TIMEOUT_MS = 10000;
const RETRY_TIMEOUT_MS = 15000;
const RETRY_DELAY_MS = 1200;
const CONCURRENCY = 6;

export const AI_BOTS = ["GPTBot", "ClaudeBot", "PerplexityBot", "Bytespider", "OAI-SearchBot"];

export const SITES = [
  // Global 15
  { domain: "openai.com", nameZh: "OpenAI", nameEn: "OpenAI", group: "global" },
  { domain: "www.anthropic.com", nameZh: "Anthropic", nameEn: "Anthropic", group: "global" },
  { domain: "huggingface.co", nameZh: "Hugging Face", nameEn: "Hugging Face", group: "global" },
  { domain: "github.com", nameZh: "GitHub", nameEn: "GitHub", group: "global" },
  { domain: "docs.stripe.com", nameZh: "Stripe Docs", nameEn: "Stripe Docs", group: "global" },
  { domain: "www.cloudflare.com", nameZh: "Cloudflare", nameEn: "Cloudflare", group: "global" },
  { domain: "vercel.com", nameZh: "Vercel", nameEn: "Vercel", group: "global" },
  { domain: "supabase.com", nameZh: "Supabase", nameEn: "Supabase", group: "global" },
  { domain: "developer.mozilla.org", nameZh: "MDN Web Docs", nameEn: "MDN Web Docs", group: "global" },
  { domain: "en.wikipedia.org", nameZh: "Wikipedia", nameEn: "Wikipedia", group: "global" },
  { domain: "www.reddit.com", nameZh: "Reddit", nameEn: "Reddit", group: "global" },
  { domain: "medium.com", nameZh: "Medium", nameEn: "Medium", group: "global" },
  { domain: "substack.com", nameZh: "Substack", nameEn: "Substack", group: "global" },
  { domain: "www.producthunt.com", nameZh: "Product Hunt", nameEn: "Product Hunt", group: "global" },
  { domain: "www.perplexity.ai", nameZh: "Perplexity", nameEn: "Perplexity", group: "global" },
  // CN 15
  { domain: "juejin.cn", nameZh: "掘金", nameEn: "Juejin", group: "cn" },
  { domain: "sspai.com", nameZh: "少数派", nameEn: "sspai", group: "cn" },
  { domain: "segmentfault.com", nameZh: "思否", nameEn: "SegmentFault", group: "cn" },
  { domain: "www.oschina.net", nameZh: "开源中国", nameEn: "OSCHINA", group: "cn" },
  { domain: "www.ruanyifeng.com", nameZh: "阮一峰博客", nameEn: "Ruan Yifeng", group: "cn" },
  { domain: "www.zhihu.com", nameZh: "知乎", nameEn: "Zhihu", group: "cn" },
  { domain: "www.bilibili.com", nameZh: "哔哩哔哩", nameEn: "Bilibili", group: "cn" },
  { domain: "www.douban.com", nameZh: "豆瓣", nameEn: "Douban", group: "cn" },
  { domain: "www.csdn.net", nameZh: "CSDN", nameEn: "CSDN", group: "cn" },
  { domain: "www.cnblogs.com", nameZh: "博客园", nameEn: "CNBlogs", group: "cn" },
  { domain: "www.deepseek.com", nameZh: "DeepSeek", nameEn: "DeepSeek", group: "cn" },
  { domain: "kimi.moonshot.cn", nameZh: "Kimi", nameEn: "Kimi", group: "cn" },
  { domain: "chatglm.cn", nameZh: "智谱清言", nameEn: "ChatGLM", group: "cn" },
  { domain: "tongyi.aliyun.com", nameZh: "通义千问", nameEn: "Tongyi", group: "cn" },
  { domain: "www.doubao.com", nameZh: "豆包", nameEn: "Doubao", group: "cn" }
];

function looksLikeHtml(text, contentType = "") {
  const ct = String(contentType || "").toLowerCase();
  const head = String(text || "").trimStart().slice(0, 256).toLowerCase();
  if (head.startsWith("<!doctype html") || head.startsWith("<html") || head.startsWith("<head") || head.startsWith("<meta")) {
    return true;
  }
  return ct.includes("text/html") && (head.includes("<html") || head.includes("<body") || head.includes("<script"));
}

export function isTransientBlockStatus(status) {
  return status === "timeout" || status === 403 || status === "error";
}

async function fetchResource(url, { timeoutMs = TIMEOUT_MS, fetchImpl = fetch } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        "Accept": "text/plain, text/markdown, */*;q=0.5"
      }
    });
    const text = await res.text();
    const contentType = res.headers.get("content-type") || "";
    const bytes = Buffer.byteLength(text, "utf8");
    return { ok: true, status: res.status, text, contentType, bytes };
  } catch (err) {
    const isTimeout = err?.name === "AbortError" || err?.name === "TimeoutError" || /timeout|abort/i.test(String(err?.message || ""));
    return { ok: false, status: isTimeout ? "timeout" : "error", text: "", contentType: "", bytes: 0 };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchResourceWithRetry(
  url,
  { fetchImpl = fetch, timeoutMs = TIMEOUT_MS, retryTimeoutMs = RETRY_TIMEOUT_MS, retryDelayMs = RETRY_DELAY_MS } = {}
) {
  const first = await fetchResource(url, { timeoutMs, fetchImpl });
  if (!isTransientBlockStatus(first.status)) {
    return first;
  }
  if (retryDelayMs > 0) {
    await new Promise((r) => setTimeout(r, retryDelayMs));
  }
  return fetchResource(url, { timeoutMs: retryTimeoutMs, fetchImpl });
}

export function applyStaleFallback(freshResult, prevValidSite) {
  if (!prevValidSite) return freshResult;

  // Case 1: robots.txt hit timeout / 403 WAF block -> retain previous valid readable snapshot
  if (!freshResult.robotsReadable && isTransientBlockStatus(freshResult.robotsStatus) && prevValidSite.robotsReadable) {
    return {
      ...freshResult,
      robotsStatus: prevValidSite.robotsStatus,
      robotsReadable: prevValidSite.robotsReadable,
      llmsStatus: prevValidSite.llmsStatus,
      llmsAvailable: prevValidSite.llmsAvailable,
      llmsBytes: prevValidSite.llmsBytes,
      crawlers: { ...prevValidSite.crawlers },
      hasAiBlock: prevValidSite.hasAiBlock,
      score: prevValidSite.score,
      stale: true,
      last_fetch_error: `robots=${freshResult.robotsStatus}, llms=${freshResult.llmsStatus}`
    };
  }

  // Case 2: robots.txt succeeded, but previously available llms.txt hit 403/timeout
  if (
    freshResult.robotsReadable &&
    !freshResult.llmsAvailable &&
    isTransientBlockStatus(freshResult.llmsStatus) &&
    prevValidSite.llmsAvailable
  ) {
    const score = calculateScore({
      robotsReadable: freshResult.robotsReadable,
      llmsAvailable: prevValidSite.llmsAvailable,
      crawlers: freshResult.crawlers
    });
    return {
      ...freshResult,
      llmsStatus: prevValidSite.llmsStatus,
      llmsAvailable: prevValidSite.llmsAvailable,
      llmsBytes: prevValidSite.llmsBytes,
      score,
      stale: true,
      last_fetch_error: `llms=${freshResult.llmsStatus}`
    };
  }

  return freshResult;
}

export function loadPreviousValidSites({ prevPath = "", cwd = root } = {}) {
  const validByDomain = new Map();

  const ingest = (data) => {
    if (!data || !Array.isArray(data.sites)) return;
    for (const s of data.sites) {
      if (!s?.domain || validByDomain.has(s.domain)) continue;
      if (s.robotsReadable) {
        validByDomain.set(s.domain, s);
      }
    }
  };

  const tryReadFile = (filePath) => {
    if (!filePath || !fs.existsSync(filePath)) return;
    try {
      ingest(JSON.parse(fs.readFileSync(filePath, "utf8")));
    } catch {}
  };

  tryReadFile(prevPath);
  tryReadFile(outPath);

  if (validByDomain.size < SITES.length) {
    try {
      const commits = execFileSync("git", ["log", "-n", "10", "--format=%H", "--", "data/rank-data.json"], {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"]
      })
        .trim()
        .split(/\r?\n/)
        .filter(Boolean);

      for (const hash of commits) {
        if (validByDomain.size >= SITES.length) break;
        try {
          const raw = execFileSync("git", ["show", `${hash}:data/rank-data.json`], {
            cwd,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"]
          });
          ingest(JSON.parse(raw));
        } catch {}
      }
    } catch {}
  }

  return validByDomain;
}

export function parseRobotsGroups(robotsTxt) {
  const lines = String(robotsTxt || "").split(/\r?\n/);
  const groups = [];
  let currentAgents = [];
  let currentRules = [];
  let sawRule = false;

  const flush = () => {
    if (currentAgents.length) {
      groups.push({ agents: currentAgents, rules: currentRules });
    }
    currentAgents = [];
    currentRules = [];
    sawRule = false;
  };

  for (const originalLine of lines) {
    const line = originalLine.split("#")[0].trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();

    if (key === "user-agent") {
      if (sawRule) flush();
      if (val) currentAgents.push(val.toLowerCase());
      continue;
    }
    if (key === "allow" || key === "disallow") {
      sawRule = true;
      currentRules.push({ type: key, path: val });
    }
  }
  flush();
  return groups;
}

export function evaluateCrawlerStatus(groups, botName) {
  if (!Array.isArray(groups)) return "Unknown";
  const target = botName.toLowerCase();
  const matchingAgents = groups.flatMap((g) => g.agents.filter((a) => a !== "*" && target.startsWith(a)));
  const longestAgent = Math.max(0, ...matchingAgents.map((a) => a.length));
  const exactGroups = longestAgent > 0
    ? groups.filter((g) => g.agents.some((a) => a !== "*" && a.length === longestAgent && target.startsWith(a)))
    : [];
  const starGroups = groups.filter((g) => g.agents.includes("*"));
  const applicable = exactGroups.length ? exactGroups : starGroups;

  if (!applicable.length) return "Default";

  const rules = applicable.flatMap((g) => g.rules);
  if (!rules.length) return "Default";

  const nonEmptyDisallows = rules.filter((r) => r.type === "disallow" && r.path !== "");
  const nonEmptyAllows = rules.filter((r) => r.type === "allow" && r.path !== "");
  const hasEmptyDisallow = rules.some((r) => r.type === "disallow" && r.path === "");

  // Check if root "/" is blocked
  const rootDisallowed = nonEmptyDisallows.some((r) => r.path === "/" || r.path === "/*");
  const rootAllowed = nonEmptyAllows.some((r) => r.path === "/" || r.path === "/*" || r.path === "/$");

  if (rootDisallowed && !rootAllowed) {
    // Disallow: / with some specific Allow: /subpath rules -> Partial; otherwise Disallow
    const hasSubpathAllow = nonEmptyAllows.some((r) => r.path !== "/" && r.path !== "/*");
    return hasSubpathAllow ? "Partial" : "Disallow";
  }

  if (nonEmptyDisallows.length > 0) {
    return "Partial";
  }

  if (rootAllowed || hasEmptyDisallow || nonEmptyAllows.length > 0) {
    return "Allow";
  }

  return "Default";
}

export function calculateScore({ robotsReadable, llmsAvailable, crawlers }) {
  const robotsScore = robotsReadable ? 20 : 0;
  const llmsScore = llmsAvailable ? 30 : 0;
  const botPoints = {
    Allow: 10,
    Default: 8,
    Partial: 6,
    Unknown: 0,
    Disallow: 0
  };
  let crawlerScore = 0;
  for (const bot of AI_BOTS) {
    crawlerScore += botPoints[crawlers[bot]] ?? 0;
  }
  return robotsScore + llmsScore + crawlerScore;
}

async function auditSite(site, prevValidByDomain = new Map()) {
  const base = `https://${site.domain}`;
  const [robotsRes, llmsRes] = await Promise.all([
    fetchResourceWithRetry(`${base}/robots.txt`),
    fetchResourceWithRetry(`${base}/llms.txt`)
  ]);

  let robotsStatus = robotsRes.status;
  let robotsReadable = false;
  let groups = null;
  if (robotsRes.ok && robotsRes.status === 200) {
    if (looksLikeHtml(robotsRes.text, robotsRes.contentType) && !/user-agent\s*:/i.test(robotsRes.text)) {
      robotsStatus = "html-fallback";
    } else {
      robotsReadable = true;
      groups = parseRobotsGroups(robotsRes.text);
    }
  }

  let llmsStatus = llmsRes.status;
  let llmsAvailable = false;
  let llmsBytes = 0;
  if (llmsRes.ok && llmsRes.status === 200) {
    if (looksLikeHtml(llmsRes.text, llmsRes.contentType) || llmsRes.bytes === 0) {
      llmsStatus = llmsRes.bytes === 0 ? "empty" : "html-fallback";
    } else {
      llmsAvailable = true;
      llmsBytes = llmsRes.bytes;
    }
  }

  const crawlers = {};
  for (const bot of AI_BOTS) {
    crawlers[bot] = robotsReadable ? evaluateCrawlerStatus(groups, bot) : "Unknown";
  }

  const score = calculateScore({ robotsReadable, llmsAvailable, crawlers });
  const hasAiBlock = AI_BOTS.some((bot) => crawlers[bot] === "Disallow");

  const fresh = {
    domain: site.domain,
    nameZh: site.nameZh,
    nameEn: site.nameEn,
    group: site.group,
    robotsStatus,
    robotsReadable,
    llmsStatus,
    llmsAvailable,
    llmsBytes,
    crawlers,
    hasAiBlock,
    score
  };

  return applyStaleFallback(fresh, prevValidByDomain.get(site.domain));
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
      const r = results[idx];
      const staleTag = r.stale ? ` [STALE: ${r.last_fetch_error}]` : "";
      console.log(
        `[${String(idx + 1).padStart(2, "0")}/${items.length}] ${r.domain.padEnd(22)} robots=${String(r.robotsStatus).padEnd(13)} llms=${String(r.llmsStatus).padEnd(13)} score=${r.score}${staleTag}`
      );
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
  return results;
}

function parsePrevArg(argv) {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--prev" && argv[i + 1]) return argv[i + 1];
  }
  return "";
}

async function main() {
  const prevPath = parsePrevArg(process.argv.slice(2));
  const prevValidByDomain = loadPreviousValidSites({ prevPath });
  console.log(
    `Auditing ${SITES.length} websites (concurrency=${CONCURRENCY}, timeout=${TIMEOUT_MS}ms, retry=${RETRY_TIMEOUT_MS}ms, cachedValid=${prevValidByDomain.size})...`
  );
  const results = await runPool(SITES, CONCURRENCY, (site) => auditSite(site, prevValidByDomain));

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (Number(b.llmsAvailable) !== Number(a.llmsAvailable)) return Number(b.llmsAvailable) - Number(a.llmsAvailable);
    const blockA = AI_BOTS.filter((bot) => a.crawlers[bot] === "Disallow").length;
    const blockB = AI_BOTS.filter((bot) => b.crawlers[bot] === "Disallow").length;
    if (blockA !== blockB) return blockA - blockB;
    return a.domain.localeCompare(b.domain);
  });

  const ranked = results.map((item, idx) => ({ rank: idx + 1, ...item }));
  const summary = {
    totalSites: ranked.length,
    globalSites: ranked.filter((s) => s.group === "global").length,
    cnSites: ranked.filter((s) => s.group === "cn").length,
    robotsReadableCount: ranked.filter((s) => s.robotsReadable).length,
    llmsAvailableCount: ranked.filter((s) => s.llmsAvailable).length,
    aiBlockedCount: ranked.filter((s) => s.hasAiBlock).length,
    staleCount: ranked.filter((s) => Boolean(s.stale)).length
  };

  const nowIso = new Date().toISOString();
  const toolVersion = "moonlens-seo/1.0.0";
  const payload = {
    generatedAt: nowIso,
    snapshot_time: nowIso,
    tool_version: toolVersion,
    methodology: {
      robotsReadablePoints: 20,
      llmsAvailablePoints: 30,
      crawlerPointsPerBot: { Allow: 10, Default: 8, Partial: 6, Unknown: 0, Disallow: 0 },
      bots: AI_BOTS
    },
    summary,
    sites: ranked
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  console.log("");
  console.log("Summary:", JSON.stringify(summary));
  console.log(`Written: ${outPath}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

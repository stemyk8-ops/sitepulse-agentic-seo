// Pure deterministic 4-dimension SEO, AI GEO, Structured Data, and Agentic Web audit engine.
// Works identically in browsers (DOMParser) and Node.js (lightweight fallback parser) with zero external dependencies.

export const AI_CRAWLERS = [
  { name: "Googlebot", owner: "Google Search / AI Overviews" },
  { name: "Bingbot", owner: "Microsoft Bing / Copilot" },
  { name: "GPTBot", owner: "OpenAI / ChatGPT" },
  { name: "ClaudeBot", owner: "Anthropic / Claude" },
  { name: "PerplexityBot", owner: "Perplexity AI" },
  { name: "Bytespider", owner: "ByteDance / Doubao" },
  { name: "OAI-SearchBot", owner: "OpenAI / ChatGPT Search" }
];

function decodeHtml(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function getAttr(tag, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + "`" + `]+))`, "i");
  const m = tag.match(re);
  if (!m) return null;
  return decodeHtml(m[1] ?? m[2] ?? m[3] ?? "");
}

function hasAttr(tag, name) {
  return new RegExp(`\\b${name}(?:\\s*=|\\s|>|\\/)`, "i").test(tag);
}

function stripTags(html) {
  return decodeHtml(String(html || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "));
}

export function extractDocumentData(rawHtml = "") {
  const html = String(rawHtml || "");
  const htmlOpen = (html.match(/<html\b[^>]*>/i) || [""])[0];
  const lang = getAttr(htmlOpen, "lang") || "";

  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtml(titleMatch[1]) : "";

  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  let description = "";
  let viewport = "";
  let robotsMeta = "";
  const og = {};
  const twitter = {};

  for (const tag of metaTags) {
    const name = (getAttr(tag, "name") || "").toLowerCase();
    const prop = (getAttr(tag, "property") || "").toLowerCase();
    const content = getAttr(tag, "content") || "";
    if (name === "description" && !description) description = content;
    if (name === "viewport" && !viewport) viewport = content;
    if (name === "robots" && !robotsMeta) robotsMeta = content;
    if (prop.startsWith("og:")) og[prop] = content;
    if (name.startsWith("twitter:") || prop.startsWith("twitter:")) {
      twitter[name || prop] = content;
    }
  }

  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  let canonical = "";
  let agentManifestLink = "";
  let webManifest = "";
  for (const tag of linkTags) {
    const rel = (getAttr(tag, "rel") || "").toLowerCase();
    const href = getAttr(tag, "href") || "";
    if (rel.split(/\s+/).includes("canonical") && href) canonical = href;
    if (rel.includes("agent-manifest") && href) agentManifestLink = href;
    if (rel.includes("manifest") && !rel.includes("agent-manifest") && href) webManifest = href;
  }

  const h1Matches = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => stripTags(m[1])).filter(Boolean);
  const headingMatches = [...html.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => ({
    level: Number(m[1][1]),
    text: stripTags(m[2])
  })).filter((h) => h.text);

  const imgTags = html.match(/<img\b[^>]*>/gi) || [];
  let imgsWithAlt = 0;
  let imgsWithAltAttr = 0;
  let imgsMissingAlt = 0;
  for (const tag of imgTags) {
    if (hasAttr(tag, "alt")) {
      imgsWithAltAttr++;
      const altVal = getAttr(tag, "alt");
      if (altVal && altVal.trim().length > 0) imgsWithAlt++;
    } else {
      imgsMissingAlt++;
    }
  }

  const jsonLdScripts = [...html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].trim());
  const jsonLdParsed = [];
  const jsonLdErrors = [];
  for (const raw of jsonLdScripts) {
    try {
      const parsed = JSON.parse(raw);
      jsonLdParsed.push(parsed);
    } catch (err) {
      jsonLdErrors.push(err.message);
    }
  }

  const jsonLdTypes = [];
  const collectTypes = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(collectTypes);
      return;
    }
    if (typeof node["@type"] === "string") jsonLdTypes.push(node["@type"]);
    else if (Array.isArray(node["@type"])) jsonLdTypes.push(...node["@type"].map(String));
    if (Array.isArray(node["@graph"])) node["@graph"].forEach(collectTypes);
  };
  jsonLdParsed.forEach(collectTypes);

  const landmarks = ["header", "nav", "main", "article", "footer"].filter((tag) =>
    new RegExp(`<${tag}\\b`, "i").test(html)
  );
  const ariaCount = (html.match(/\baria-[a-z-]+\s*=/gi) || []).length;
  const roleCount = (html.match(/\brole\s*=/gi) || []).length;
  const hasAgentApp = /id\s*=\s*["']agent-app["']/i.test(html) || /data-ns-slot\s*=/i.test(html);
  const linkCount = (html.match(/<a\b[^>]*href\s*=/gi) || []).length;

  const anchorSamples = [...html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map((m) => ({ href: decodeHtml(m[1]), text: stripTags(m[2]) }))
    .filter((a) => a.href && a.text && !a.href.startsWith("javascript:"))
    .slice(0, 12);
  const navLinks = [...html.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/gi)]
    .flatMap((nav) => [...nav[1].matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)]
      .map((m) => ({ href: getAttr(m[1], "href") || "", text: stripTags(m[2]) })))
    .filter((link) => link.href && link.text);
  const body = (html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i) || ["", html])[1];
  const firstParagraph = [...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => stripTags(m[1])).find(Boolean) || "";

  return {
    lang,
    title,
    description,
    viewport,
    robotsMeta,
    canonical,
    agentManifestLink,
    webManifest,
    og,
    twitter,
    h1s: h1Matches,
    headings: headingMatches,
    imgTotal: imgTags.length,
    imgsWithAlt,
    imgsWithAltAttr,
    imgsMissingAlt,
    jsonLdCount: jsonLdScripts.length,
    jsonLdValidCount: jsonLdParsed.length,
    jsonLdErrors,
    jsonLdTypes: [...new Set(jsonLdTypes)],
    jsonLdData: jsonLdParsed,
    firstParagraph,
    navLinks,
    landmarks,
    ariaCount,
    roleCount,
    hasAgentApp,
    linkCount,
    anchorSamples,
    htmlLength: html.length
  };
}

export function parseRobotsTxt(robotsTxt = "", pageUrl = "/") {
  const raw = String(robotsTxt || "").trim();
  if (!raw) {
    return {
      present: false,
      sitemaps: [],
      wellKnownBlocked: false,
      crawlers: AI_CRAWLERS.map((bot) => ({
        ...bot,
        status: "unknown",
        matchedAgent: null,
        matchedRule: null
      }))
    };
  }

  const lines = raw.split(/\r?\n/);
  const groups = [];
  const sitemaps = [];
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

    if (key === "sitemap") {
      if (val) sitemaps.push(val);
      continue;
    }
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

  const evaluateBot = (botName) => {
    const target = botName.toLowerCase();
    const matchingAgents = groups.flatMap((g) => g.agents.filter((a) => a !== "*" && target.startsWith(a)));
    const longestAgent = Math.max(0, ...matchingAgents.map((a) => a.length));
    const exactGroups = groups.filter((g) => g.agents.some((a) => a !== "*" && a.length === longestAgent && target.startsWith(a)));
    const starGroups = groups.filter((g) => g.agents.includes("*"));
    const applicable = exactGroups.length ? exactGroups : starGroups;
    if (!applicable.length) {
      return { status: "default", matchedAgent: null, matchedRule: null };
    }
    const rules = applicable.flatMap((g) => g.rules);
    const matchedAgent = exactGroups.length ? botName : "*";

    // Evaluate access to the audited page path; this is not a whole-site access guarantee.
    let targetPath = "/";
    try { targetPath = new URL(pageUrl).pathname + new URL(pageUrl).search; } catch { /* use root */ }
    let best = null;
    for (const rule of rules) {
      if (!rule.path) continue;
      const escaped = rule.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$$/, "$");
      if (!new RegExp(`^${escaped}`).test(targetPath)) continue;
      const len = rule.path.replace(/[*$]/g, "").length;
      if (!best || len > best.len || (len === best.len && rule.type === "allow")) best = { ...rule, len };
    }
    if (!best) {
      return { status: "default", matchedAgent: null, matchedRule: null };
    }
    return {
      status: best.type === "disallow" ? "blocked" : "allowed",
      matchedAgent,
      matchedRule: `${best.type === "disallow" ? "Disallow" : "Allow"}: ${best.path}`
    };
  };

  const wellKnownBlocked = groups.some((g) =>
    g.rules.some((r) => r.type === "disallow" && r.path.startsWith("/.well-known"))
  );

  return {
    present: true,
    source: raw,
    sitemaps: [...new Set(sitemaps)],
    wellKnownBlocked,
    crawlers: AI_CRAWLERS.map((bot) => ({
      ...bot,
      ...evaluateBot(bot.name)
    }))
  };
}

function isCJKHeavy(text) {
  const cjk = (String(text).match(/[\u4e00-\u9fff]/g) || []).length;
  return cjk > Math.max(4, String(text).length * 0.25);
}

function checkHeadingHierarchy(headings) {
  if (!headings.length) return { ok: false, skips: ["no headings"] };
  const skips = [];
  for (let i = 1; i < headings.length; i++) {
    const prev = headings[i - 1].level;
    const curr = headings[i].level;
    if (curr > prev + 1) skips.push(`H${prev} -> H${curr}`);
  }
  return { ok: skips.length === 0, skips };
}

function scoreItems(items) {
  const max = items.reduce((acc, it) => acc + it.weight, 0);
  if (max === 0) return 0;
  const got = items.reduce((acc, it) => acc + it.points, 0);
  return Math.max(0, Math.min(100, Math.round((got / max) * 100)));
}

function item(id, dimension, status, weight, ratio, titleZh, titleEn, detailZh, detailEn, evidence = "") {
  return {
    id,
    dimension,
    status,
    weight,
    points: Math.round(weight * ratio),
    titleZh,
    titleEn,
    detailZh,
    detailEn,
    evidence
  };
}

export function analyzeSite(input = {}) {
  const url = String(input.url || "https://example.com/").trim() || "https://example.com/";
  const html = String(input.html || "");
  const robotsTxt = String(input.robotsTxt || "");
  const llmsTxt = String(input.llmsTxt || "");
  const sitemapXml = String(input.sitemapXml || "");
  const agentManifestRaw = String(input.agentManifest || "");

  const doc = extractDocumentData(html);
  const robots = parseRobotsTxt(robotsTxt, url);

  // Dimension 1: Basic SEO (30%)
  const seoItems = [];
  const titleLen = doc.title.length;
  const titleCjk = isCJKHeavy(doc.title);
  if (!titleLen) {
    seoItems.push(item("seo.title", "seo", "fail", 20, 0, "Title 标题", "Title tag", "缺失 <title> 标签，搜索引擎与 AI 难以识别主题。", "Missing <title> tag; search engines and AI cannot identify page topic."));
  } else if ((titleCjk && titleLen >= 10 && titleLen <= 36) || (!titleCjk && titleLen >= 25 && titleLen <= 65)) {
    seoItems.push(item("seo.title", "seo", "pass", 20, 1, "Title 标题", "Title tag", `长度适中（${titleLen} 字符），符合搜索展示习惯。`, `Optimal length (${titleLen} chars) for search snippets.`, doc.title));
  } else {
    seoItems.push(item("seo.title", "seo", "warn", 20, 0.55, "Title 标题", "Title tag", `当前 ${titleLen} 字符，建议中文 12-34 字或英文 30-60 字符。`, `Current length is ${titleLen} chars; aim for 30-60 chars (or 12-34 CJK).`, doc.title));
  }

  const descLen = doc.description.length;
  const descCjk = isCJKHeavy(doc.description);
  if (!descLen) {
    seoItems.push(item("seo.description", "seo", "fail", 20, 0, "Meta Description 描述", "Meta Description", "缺失 meta description，搜索结果摘要会被随机截取。", "Missing meta description; SERP snippets may be poorly generated."));
  } else if ((descCjk && descLen >= 35 && descLen <= 115) || (!descCjk && descLen >= 70 && descLen <= 165)) {
    seoItems.push(item("seo.description", "seo", "pass", 20, 1, "Meta Description 描述", "Meta Description", `描述长度理想（${descLen} 字符），包含清晰价值点。`, `Strong description length (${descLen} chars).`, doc.description));
  } else {
    seoItems.push(item("seo.description", "seo", "warn", 20, 0.6, "Meta Description 描述", "Meta Description", `当前 ${descLen} 字符，建议中文 45-100 字或英文 70-160 字符。`, `Current length is ${descLen} chars; aim for 70-160 chars (or 45-100 CJK).`, doc.description));
  }

  if (doc.h1s.length === 1) {
    seoItems.push(item("seo.h1", "seo", "pass", 15, 1, "H1 唯一性", "Single H1 heading", "页面仅有 1 个主 H1 标题，语义清晰。", "Exactly one H1 heading found.", doc.h1s[0]));
  } else if (doc.h1s.length === 0) {
    seoItems.push(item("seo.h1", "seo", "fail", 15, 0, "H1 唯一性", "Single H1 heading", "缺失 H1 标题，建议补充唯一核心标题。", "No H1 heading found; add one clear primary heading."));
  } else {
    seoItems.push(item("seo.h1", "seo", "warn", 15, 0.45, "H1 唯一性", "Single H1 heading", `检测到 ${doc.h1s.length} 个 H1，建议合并为唯一 H1。`, `Found ${doc.h1s.length} H1 tags; consolidate to one primary H1.`, doc.h1s.join(" | ")));
  }

  if (doc.canonical) {
    seoItems.push(item("seo.canonical", "seo", "pass", 12, 1, "Canonical 规范链接", "Canonical URL", "已配置 rel=canonical，可防止重复页面分散权重。", "Canonical URL present to consolidate indexing signals.", doc.canonical));
  } else {
    seoItems.push(item("seo.canonical", "seo", "fail", 12, 0, "Canonical 规范链接", "Canonical URL", "缺失 <link rel=\"canonical\">，带参数网址易导致权重分散。", "Missing <link rel=\"canonical\"> tag."));
  }

  const ogKeys = ["og:title", "og:description", "og:image", "og:url"].filter((k) => Boolean(doc.og[k]));
  const hasTwitter = Boolean(doc.twitter["twitter:card"]);
  if (ogKeys.length >= 3 && hasTwitter) {
    seoItems.push(item("seo.og", "seo", "pass", 15, 1, "OG 与社交卡片", "Open Graph & Twitter Card", `已覆盖 ${ogKeys.length}/4 个 OG 标签及 Twitter Card。`, `Covers ${ogKeys.length}/4 OG tags plus Twitter Card.`, ogKeys.join(", ")));
  } else if (ogKeys.length >= 1) {
    seoItems.push(item("seo.og", "seo", "warn", 15, 0.5, "OG 与社交卡片", "Open Graph & Twitter Card", `仅检测到 ${ogKeys.length}/4 个 OG 标签，建议补齐 og:image 与 twitter:card。`, `Only ${ogKeys.length}/4 OG tags found; complete og:image and twitter:card.`, ogKeys.join(", ")));
  } else {
    seoItems.push(item("seo.og", "seo", "fail", 15, 0, "OG 与社交卡片", "Open Graph & Twitter Card", "缺失 Open Graph 社交分享卡片标签。", "Missing Open Graph and Twitter Card tags."));
  }

  if (doc.imgTotal === 0) {
    seoItems.push(item("seo.alt", "seo", "pass", 10, 1, "图片 Alt 覆盖率", "Image alt coverage", "页面无图片，无需 Alt 补充。", "No images found on page."));
  } else {
    const pct = Math.round((doc.imgsWithAlt / doc.imgTotal) * 100);
    if (doc.imgsMissingAlt === 0 && pct >= 85) {
      seoItems.push(item("seo.alt", "seo", "pass", 10, 1, "图片 Alt 覆盖率", "Image alt coverage", `非空 Alt 覆盖率 ${pct}%（${doc.imgsWithAlt}/${doc.imgTotal}）。`, `Non-empty alt coverage is ${pct}% (${doc.imgsWithAlt}/${doc.imgTotal}).`));
    } else if (doc.imgsMissingAlt === 0 && doc.imgsWithAltAttr === doc.imgTotal) {
      seoItems.push(item("seo.alt", "seo", "warn", 10, 0.72, "图片 Alt 覆盖率", "Image alt coverage", `所有图片含 alt 属性，但非空 Alt 为 ${pct}%（${doc.imgsWithAlt}/${doc.imgTotal}，空 alt 仅适合纯装饰图）。`, `All images have alt attributes, with ${pct}% non-empty (${doc.imgsWithAlt}/${doc.imgTotal}).`));
    } else if (pct >= 40) {
      seoItems.push(item("seo.alt", "seo", "warn", 10, 0.5, "图片 Alt 覆盖率", "Image alt coverage", `非空 Alt 覆盖率仅 ${pct}%（缺失属性 ${doc.imgsMissingAlt} 张）。`, `Alt coverage is ${pct}% (${doc.imgsMissingAlt} images missing alt attribute).`));
    } else {
      seoItems.push(item("seo.alt", "seo", "fail", 10, 0, "图片 Alt 覆盖率", "Image alt coverage", `图片 Alt 严重缺失（${doc.imgsWithAlt}/${doc.imgTotal} 有描述）。`, `Severe alt coverage gap (${doc.imgsWithAlt}/${doc.imgTotal} described).`));
    }
  }

  const mobileOk = Boolean(doc.viewport && doc.lang);
  if (mobileOk) {
    seoItems.push(item("seo.basics", "seo", "pass", 8, 1, "语言与移动端适配", "Lang & viewport", `已声明 lang="${doc.lang}" 与 viewport。`, `Declares lang="${doc.lang}" and responsive viewport.`));
  } else if (doc.viewport || doc.lang) {
    seoItems.push(item("seo.basics", "seo", "warn", 8, 0.5, "语言与移动端适配", "Lang & viewport", `建议同时声明 <html lang> 与 meta viewport（当前 lang: ${doc.lang || "无"}）。`, `Declare both <html lang> and meta viewport (lang: ${doc.lang || "missing"}).`));
  } else {
    seoItems.push(item("seo.basics", "seo", "fail", 8, 0, "语言与移动端适配", "Lang & viewport", "同时缺失 html lang 与 meta viewport。", "Missing both html lang and meta viewport."));
  }

  // Dimension 2: AI GEO Readiness (30%)
  const geoItems = [];
  const allowedCount = robots.crawlers.filter((c) => c.status === "allowed" || c.status === "default").length;
  const blockedBots = robots.crawlers.filter((c) => c.status === "blocked").map((c) => c.name);

  if (!robots.present) {
    geoItems.push(item("geo.robots", "geo", "fail", 35, 0, "AI 爬虫 robots.txt 策略", "AI crawler robots.txt policy", "未检测到 robots.txt，无法显式引导主流 AI 检索与引用爬虫。", "No robots.txt provided to guide AI search crawlers."));
  } else if (blockedBots.length === 0) {
    geoItems.push(item("geo.robots", "geo", "pass", 35, 1, "AI 爬虫 robots.txt 策略", "AI crawler robots.txt policy", `${AI_CRAWLERS.length} 个爬虫对当前页面未被拦截（${allowedCount}/${AI_CRAWLERS.length}）。`, `All ${AI_CRAWLERS.length} crawlers not blocked on this page (${allowedCount}/${AI_CRAWLERS.length}).`));
  } else if (allowedCount >= 3) {
    geoItems.push(item("geo.robots", "geo", "warn", 35, 0.55, "AI 爬虫 robots.txt 策略", "AI crawler robots.txt policy", `部分 AI 爬虫被拦截：${blockedBots.join(", ")}。`, `Some AI crawlers blocked: ${blockedBots.join(", ")}.`, blockedBots.join(", ")));
  } else {
    geoItems.push(item("geo.robots", "geo", "fail", 35, 0.1, "AI 爬虫 robots.txt 策略", "AI crawler robots.txt policy", `主流 AI 爬虫大多被拦截（${blockedBots.join(", ")}）。`, `Most AI crawlers blocked (${blockedBots.join(", ")}).`, blockedBots.join(", ")));
  }

  const hasSitemap = Boolean(sitemapXml.trim() || robots.sitemaps.length > 0);
  if (hasSitemap) {
    const count = Math.max(robots.sitemaps.length, sitemapXml.split(/\r?\n/).filter((l) => /https?:\/\//i.test(l)).length, 1);
    geoItems.push(item("geo.sitemap", "geo", "pass", 25, 1, "sitemap.xml 站点地图", "sitemap.xml", `检测到站点地图配置（${count} 条记录）。`, `Sitemap configuration found (${count} entries).`, robots.sitemaps[0] || "sitemap.xml"));
  } else {
    geoItems.push(item("geo.sitemap", "geo", "fail", 25, 0, "sitemap.xml 站点地图", "sitemap.xml", "未检测到 sitemap.xml 或 robots.txt 中的 Sitemap 声明。", "No sitemap.xml or Sitemap directive in robots.txt."));
  }

  const llmsTrim = llmsTxt.trim();
  const llmsHasTitle = /^#\s+.+/m.test(llmsTrim);
  const llmsHasLinks = /https?:\/\/\S+/.test(llmsTrim);
  if (llmsTrim && llmsHasTitle && llmsHasLinks && llmsTrim.length >= 120) {
    geoItems.push(item("geo.llms", "geo", "pass", 30, 1, "llms.txt AI 知识索引", "llms.txt", `已提供结构清晰的 llms.txt（${llmsTrim.length} 字符，含标题与链接）。`, `Well-structured llms.txt found (${llmsTrim.length} chars with title and links).`));
  } else if (llmsTrim) {
    geoItems.push(item("geo.llms", "geo", "warn", 30, 0.55, "llms.txt AI 知识索引", "llms.txt", "已提供 llms.txt，但内容偏简短或缺少标题/关键链接。", "llms.txt exists but lacks clear Markdown heading or links."));
  } else {
    geoItems.push(item("geo.llms", "geo", "fail", 30, 0, "llms.txt AI 知识索引", "llms.txt", "缺失 llms.txt，建议补充核心事实与页面索引以提升 AI 引用准确率。", "Missing llms.txt; add a concise Markdown index for AI engines."));
  }

  if (robots.present && !robots.wellKnownBlocked) {
    geoItems.push(item("geo.wellknown", "geo", "pass", 10, 1, ".well-known 开放发现", ".well-known discoverability", "robots.txt 未屏蔽 /.well-known/ 发现目录。", "robots.txt leaves /.well-known/ open for discovery."));
  } else if (robots.wellKnownBlocked) {
    geoItems.push(item("geo.wellknown", "geo", "warn", 10, 0.2, ".well-known 开放发现", ".well-known discoverability", "robots.txt 包含 Disallow: /.well-known/，可能阻碍 Agent 发现文件抓取。", "robots.txt disallows /.well-known/, which can hinder agent discovery.", "Disallow: /.well-known/"));
  } else {
    geoItems.push(item("geo.wellknown", "geo", "warn", 10, 0.6, ".well-known 开放发现", ".well-known discoverability", "建议在 robots.txt 中明确放行 /.well-known/。", "Ensure robots.txt allows /.well-known/ when publishing agent metadata."));
  }

  // Dimension 3: Structured Data & Semantics (20%)
  const structuredItems = [];
  if (doc.jsonLdValidCount > 0 && doc.jsonLdErrors.length === 0) {
    structuredItems.push(item("str.jsonld", "structured", "pass", 50, 1, "JSON-LD 结构化数据", "JSON-LD schema", `检测到 ${doc.jsonLdValidCount} 段有效 JSON-LD（类型：${doc.jsonLdTypes.join(", ") || "未指定"}）。`, `Found ${doc.jsonLdValidCount} valid JSON-LD block(s): ${doc.jsonLdTypes.join(", ") || "unspecified"}.`, doc.jsonLdTypes.join(", ")));
  } else if (doc.jsonLdErrors.length > 0) {
    structuredItems.push(item("str.jsonld", "structured", "warn", 50, 0.35, "JSON-LD 结构化数据", "JSON-LD schema", `JSON-LD 存在语法错误：${doc.jsonLdErrors[0]}`, `JSON-LD parse error: ${doc.jsonLdErrors[0]}`));
  } else {
    structuredItems.push(item("str.jsonld", "structured", "fail", 50, 0, "JSON-LD 结构化数据", "JSON-LD schema", "缺失 JSON-LD 结构化数据，建议补充 WebSite / Organization / FAQPage。", "No JSON-LD structured data found; add WebSite / Organization / FAQPage."));
  }

  if (doc.landmarks.length >= 4) {
    structuredItems.push(item("str.landmarks", "structured", "pass", 25, 1, "HTML 语义地标", "Semantic landmarks", `包含 ${doc.landmarks.length} 个核心语义标签：${doc.landmarks.join(", ")}。`, `Uses ${doc.landmarks.length} semantic landmarks: ${doc.landmarks.join(", ")}.`));
  } else if (doc.landmarks.length >= 2) {
    structuredItems.push(item("str.landmarks", "structured", "warn", 25, 0.6, "HTML 语义地标", "Semantic landmarks", `仅使用 ${doc.landmarks.join(", ")}，建议补齐 header/nav/main/footer。`, `Only uses ${doc.landmarks.join(", ")}; complete header/nav/main/footer.`));
  } else {
    structuredItems.push(item("str.landmarks", "structured", "fail", 25, 0, "HTML 语义地标", "Semantic landmarks", "缺少语义地标标签，过度依赖纯 div 容器。", "Few or no semantic HTML landmarks; avoid div-only layouts."));
  }

  const hierarchy = checkHeadingHierarchy(doc.headings);
  if (hierarchy.ok && doc.headings.length >= 2) {
    structuredItems.push(item("str.headings", "structured", "pass", 25, 1, "标题层级结构", "Heading hierarchy", `共 ${doc.headings.length} 个标题，层级递进规范。`, `${doc.headings.length} headings follow a clean hierarchy.`));
  } else if (doc.headings.length >= 1) {
    structuredItems.push(item("str.headings", "structured", "warn", 25, 0.5, "标题层级结构", "Heading hierarchy", `检测到层级跳级：${hierarchy.skips.join(", ") || "标题过少"}。`, `Heading hierarchy skip detected: ${hierarchy.skips.join(", ") || "too few headings"}.`));
  } else {
    structuredItems.push(item("str.headings", "structured", "fail", 25, 0, "标题层级结构", "Heading hierarchy", "未检测到有效 H1-H6 标题结构。", "No valid H1-H6 heading structure found."));
  }

  // Dimension 4: Agentic Web Conformance (20%)
  const agenticItems = [];
  let parsedManifest = null;
  let manifestError = "";
  if (agentManifestRaw.trim()) {
    try {
      parsedManifest = JSON.parse(agentManifestRaw);
    } catch (err) {
      manifestError = err.message;
    }
  }

  const validManifest = Boolean(
    parsedManifest &&
      Array.isArray(parsedManifest.networks) &&
      parsedManifest.networks.length > 0 &&
      parsedManifest.networks[0].name &&
      parsedManifest.networks[0].front_man &&
      parsedManifest.networks[0].hocon
  );

  if (validManifest) {
    agenticItems.push(item("ag.manifest", "agentic", "pass", 45, 1, "agent-manifest.json 清单", "agent-manifest.json", `已暴露规范网络「${parsedManifest.networks[0].name}」（入口：${parsedManifest.networks[0].front_man}）。`, `Exposes valid network "${parsedManifest.networks[0].name}" (front_man: ${parsedManifest.networks[0].front_man}).`, parsedManifest.networks[0].hocon));
  } else if (manifestError) {
    agenticItems.push(item("ag.manifest", "agentic", "warn", 45, 0.25, "agent-manifest.json 清单", "agent-manifest.json", `agent-manifest.json 解析失败：${manifestError}`, `Invalid agent-manifest.json: ${manifestError}`));
  } else {
    agenticItems.push(item("ag.manifest", "agentic", "fail", 45, 0, "agent-manifest.json 清单", "agent-manifest.json", "未检测到符合 Worldwide Agentic Web 规范的 agent-manifest.json。", "No Worldwide Agentic Web agent-manifest.json detected."));
  }

  if (doc.agentManifestLink) {
    agenticItems.push(item("ag.discovery", "agentic", "pass", 25, 1, "页面 Agent 发现链接", "Agent discovery link", `页面已声明 <link rel="agent-manifest" href="${doc.agentManifestLink}">。`, `Declares <link rel="agent-manifest" href="${doc.agentManifestLink}">.`, doc.agentManifestLink));
  } else if (validManifest) {
    agenticItems.push(item("ag.discovery", "agentic", "warn", 25, 0.65, "页面 Agent 发现链接", "Agent discovery link", "已提供 manifest，建议在 <head> 中再补一行 <link rel=\"agent-manifest\">。", "Manifest found; add <link rel=\"agent-manifest\"> in <head> for faster discovery."));
  } else {
    agenticItems.push(item("ag.discovery", "agentic", "fail", 25, 0, "页面 Agent 发现链接", "Agent discovery link", "缺失 <link rel=\"agent-manifest\">，外部 Agent 无法自动发现站点能力。", "Missing <link rel=\"agent-manifest\"> discovery link in <head>."));
  }

  const interactiveScore = (doc.ariaCount > 0 || doc.roleCount > 0) && doc.hasAgentApp
    ? 1
    : (doc.ariaCount > 0 || doc.roleCount > 0 || doc.hasAgentApp)
      ? 0.55
      : 0;
  if (interactiveScore === 1) {
    agenticItems.push(item("ag.runtime", "agentic", "pass", 30, 1, "浏览器运行时与 ARIA 语义", "Runtime & ARIA semantics", `已挂载 #agent-app 运行时，且包含 ${doc.ariaCount + doc.roleCount} 处 ARIA/role 语义标注。`, `Mounts #agent-app runtime with ${doc.ariaCount + doc.roleCount} ARIA/role attributes.`));
  } else if (interactiveScore > 0) {
    agenticItems.push(item("ag.runtime", "agentic", "warn", 30, 0.55, "浏览器运行时与 ARIA 语义", "Runtime & ARIA semantics", `已具备部分语义标注（ARIA/role: ${doc.ariaCount + doc.roleCount}），尚未挂载 Agent 浏览器运行时。`, `Has partial semantics (ARIA/role: ${doc.ariaCount + doc.roleCount}), no browser runtime detected.`));
  } else {
    agenticItems.push(item("ag.runtime", "agentic", "fail", 30, 0, "浏览器运行时与 ARIA 语义", "Runtime & ARIA semantics", "既无 ARIA 可访问标注，也无 Agentic Web 交互容器。", "Neither ARIA accessibility labels nor an Agentic Web container found."));
  }

  const scores = {
    seo: scoreItems(seoItems),
    geo: scoreItems(geoItems),
    structured: scoreItems(structuredItems),
    agentic: scoreItems(agenticItems)
  };
  const overall = Math.round(
    scores.seo * 0.3 + scores.geo * 0.3 + scores.structured * 0.2 + scores.agentic * 0.2
  );

  const findings = [...seoItems, ...geoItems, ...structuredItems, ...agenticItems];
  const counts = {
    pass: findings.filter((f) => f.status === "pass").length,
    warn: findings.filter((f) => f.status === "warn").length,
    fail: findings.filter((f) => f.status === "fail").length
  };

  return {
    url,
    analyzedAt: new Date().toISOString(),
    overall,
    scores,
    counts,
    extracted: doc,
    robots,
    hasLlmsTxt: Boolean(llmsTrim),
    hasSitemap: hasSitemap,
    hasAgentManifest: validManifest,
    findings
  };
}

// Static leaderboard page (/rank/) powered by offline-generated ../data/rank-data.json.
import { resolveInitialLanguage, saveLanguagePreference } from "./i18n.js?v=20261230";

const BOTS = ["GPTBot", "ClaudeBot", "PerplexityBot", "Bytespider", "OAI-SearchBot"];

const COPY = {
  zh: {
    pageTitle: "中英文 30 大热门网站 AI 爬虫准备度排行榜 · 晏柯（月光AI工作室）实测",
    crumbParent: "小月亮百宝箱",
    crumbCurrent: "SEO 体检",
    crumbRank: "排行榜",
    back: "← 返回体检首页",
    kicker: "OFFLINE BENCHMARK · AI CRAWLER & LLMS.TXT",
    title: "中英文 30 大热门网站 AI 爬虫准备度排行榜",
    lead: "离线实测 15 个国际站与 15 个中文站的公开 robots.txt、llms.txt 与五大主流 AI 爬虫规则；纯客观状态记录，不造假、不做主观评价。",
    measuredBy: "实测署名：晏柯（月光AI工作室）",
    datePrefix: "实测日期：",
    dateLoading: "实测日期：加载中...",
    ctaAudit: "测测你自己的网站 →",
    statTotal: "实测站点数",
    statTotalSub: "15 国际站 + 15 中文站",
    statLlms: "已上线 llms.txt",
    statLlmsSub: "HTTP 200 且非 HTML 兜底页",
    statBlocked: "存在 AI 爬虫拦截",
    statBlockedSub: "至少 1 个主流 AI 爬虫被 Disallow",
    tableTitle: "实测榜单明细",
    filterAll: "全部",
    filterGlobal: "国际站",
    filterCn: "中文站",
    filterLlms: "已上线 llms.txt",
    filterBlocked: "存在爬虫拦截",
    searchPlaceholder: "搜索域名或站点名，如 cloudflare / 知乎...",
    colRank: "排名",
    colSite: "站点名称",
    colGroup: "分组",
    colScore: "综合分",
    groupGlobal: "国际",
    groupCn: "中文",
    loadingRows: "正在加载离线实测数据...",
    emptyRows: "没有符合当前筛选条件的站点。",
    loadError: "榜单数据加载失败，请稍后刷新重试。",
    methodTitle: "客观采集口径与计分公式",
    methodIntro: "本榜单数据由离线 Node.js 脚本通过公开 HTTP GET 请求抓取各站点根目录的 /robots.txt 与 /llms.txt 生成，结果固化为静态 JSON（/data/rank-data.json），页面不向外部网站发起任何实时请求。",
    ruleFormulaTitle: "公开计分公式（满分 100 分）",
    ruleFormulaDesc: "robots.txt 可读且有效（20 分）+ llms.txt 上线且为非 HTML 纯文本（30 分）+ 5 大主流 AI 爬虫规则（每项满分 10 分：Allow 10 分、Default 8 分、Partial 6 分、Unknown 0 分、Disallow 0 分）。",
    ruleStateTitle: "五类爬虫状态判定说明",
    ruleStateDesc: "Allow：规则明确允许根路径且无拦截子路径；Default：robots.txt 未针对该爬虫或通配符写限制；Partial：放行主路径但限制部分子路径（或拦截根路径但放行部分子路径）；Disallow：明确禁止根路径抓取；Unknown：robots.txt 返回 403/404/超时/非文本而无法判定。",
    ruleNoteTitle: "中立性与实名署名",
    ruleNoteDesc: "榜单仅反映实测时刻各站公开协议文件的配置状态，不代表搜索引擎实际收录表现，也不对任何站点做主观评价。本榜单由 晏柯（月光AI工作室） 维护与发布，原始数据见 /data/rank-data.json。",
    authorLink: "作者实名主页：晏柯（月光AI工作室） →",
    rawJsonLink: "查看原始 JSON 数据",
    statusHtmlFallback: "HTML 兜底",
    statusTimeout: "超时",
    statusError: "请求失败",
    statusEmpty: "空文件",
    footerAuthor: "作者：晏柯 · MoonLens SEO"
  },
  en: {
    pageTitle: "Top 30 Websites AI Crawler Readiness Leaderboard · Yan Ke (Moonlight AI Studio)",
    crumbParent: "Moonlight Toolbox",
    crumbCurrent: "MoonLens SEO",
    crumbRank: "Leaderboard",
    back: "← Back to audit",
    kicker: "OFFLINE BENCHMARK · AI CRAWLER & LLMS.TXT",
    title: "Top 30 Websites AI Crawler Readiness Leaderboard",
    lead: "Offline audit of 15 global and 15 Chinese websites covering public robots.txt, llms.txt, and five major AI crawlers. Raw observed statuses with transparent scoring.",
    measuredBy: "Measured by: Yan Ke / 晏柯 (Moonlight AI Studio)",
    datePrefix: "Measured: ",
    dateLoading: "Measured: loading...",
    ctaAudit: "Audit your own website →",
    statTotal: "Websites Audited",
    statTotalSub: "15 Global + 15 Chinese",
    statLlms: "llms.txt Live",
    statLlmsSub: "HTTP 200 non-HTML text/markdown",
    statBlocked: "AI Crawler Disallowed",
    statBlockedSub: "At least 1 major AI bot disallowed",
    tableTitle: "Leaderboard results",
    filterAll: "All",
    filterGlobal: "Global",
    filterCn: "Chinese",
    filterLlms: "llms.txt Live",
    filterBlocked: "Has AI Block",
    searchPlaceholder: "Filter by domain or name (e.g. cloudflare, zhihu)...",
    colRank: "Rank",
    colSite: "Website",
    colGroup: "Group",
    colScore: "Score",
    groupGlobal: "Global",
    groupCn: "CN",
    loadingRows: "Loading offline audit dataset...",
    emptyRows: "No websites match the current filter.",
    loadError: "Failed to load leaderboard dataset. Please refresh to retry.",
    methodTitle: "Objective Methodology & Scoring Formula",
    methodIntro: "All rows are collected offline via a Node.js script fetching public /robots.txt and /llms.txt endpoints and saved to a static JSON file (/data/rank-data.json). Your browser never probes third-party sites.",
    ruleFormulaTitle: "Transparent Scoring (0–100)",
    ruleFormulaDesc: "Readable robots.txt (20 pts) + valid non-HTML llms.txt (30 pts) + 5 AI crawlers (10 pts each: Allow 10, Default 8, Partial 6, Unknown 0, Disallow 0).",
    ruleStateTitle: "Crawler Status Definitions",
    ruleStateDesc: "Allow: explicitly allows root with no blocking subpath rules; Default: no matching restriction; Partial: allows root with selective subpath disallows (or selective subpath allows); Disallow: root explicitly blocked; Unknown: robots.txt returned 403/404/timeout/non-text.",
    ruleNoteTitle: "Neutrality & Attribution",
    ruleNoteDesc: "Results reflect public protocol files at measurement time only and make no subjective judgment. Maintained by Yan Ke / 晏柯 (Moonlight AI Studio). Raw dataset: /data/rank-data.json.",
    authorLink: "Author profile: Yan Ke / 晏柯 (Moonlight AI Studio) →",
    rawJsonLink: "View raw JSON dataset",
    statusHtmlFallback: "HTML fallback",
    statusTimeout: "timeout",
    statusError: "error",
    statusEmpty: "empty",
    footerAuthor: "Author: Yan Ke · MoonLens SEO"
  }
};

let lang = resolveInitialLanguage();
let activeFilter = "all";
let searchQuery = "";
let dataset = null;

function fmtBytes(bytes) {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatHttpStatus(status, t) {
  if (status === 200) return "200";
  if (status === "html-fallback") return t.statusHtmlFallback;
  if (status === "timeout") return t.statusTimeout;
  if (status === "error") return t.statusError;
  if (status === "empty") return t.statusEmpty;
  return String(status);
}

function botBadgeClass(state) {
  if (state === "Allow") return "badge-allow";
  if (state === "Default") return "badge-default";
  if (state === "Partial") return "badge-partial";
  if (state === "Disallow") return "badge-disallow";
  return "badge-unknown";
}

function scoreToneClass(score) {
  if (score >= 80) return "tone-pass";
  if (score >= 55) return "tone-warn";
  return "tone-fail";
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function renderTable() {
  const tbody = document.getElementById("rank-tbody");
  if (!tbody) return;
  const t = COPY[lang];

  if (!dataset || !Array.isArray(dataset.sites)) {
    tbody.innerHTML = `<tr><td colspan="11" class="rank-empty">${escapeHtml(t.loadingRows)}</td></tr>`;
    return;
  }

  const q = searchQuery.trim().toLowerCase();
  const filtered = dataset.sites.filter((site) => {
    if (activeFilter === "global" && site.group !== "global") return false;
    if (activeFilter === "cn" && site.group !== "cn") return false;
    if (activeFilter === "llms" && !site.llmsAvailable) return false;
    if (activeFilter === "blocked" && !site.hasAiBlock) return false;
    if (q) {
      const hay = `${site.domain} ${site.nameZh} ${site.nameEn}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="11" class="rank-empty">${escapeHtml(t.emptyRows)}</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((site) => {
    const displayName = lang === "en" ? site.nameEn : site.nameZh;
    const groupLabel = site.group === "global" ? t.groupGlobal : t.groupCn;
    const robotsLabel = formatHttpStatus(site.robotsStatus, t);
    const llmsLabel = site.llmsAvailable
      ? `200 (${fmtBytes(site.llmsBytes)})`
      : formatHttpStatus(site.llmsStatus, t);
    const robotsClass = site.robotsReadable ? "badge-allow" : "badge-unknown";
    const llmsClass = site.llmsAvailable ? "badge-allow" : "badge-unknown";

    const botCells = BOTS.map((bot) => {
      const st = site.crawlers?.[bot] || "Unknown";
      return `<td><span class="rank-badge ${botBadgeClass(st)}">${escapeHtml(st)}</span></td>`;
    }).join("");

    return `
      <tr>
        <td class="rank-col-num">#${site.rank}</td>
        <td class="rank-col-site">
          <strong>${escapeHtml(displayName)}</strong>
          <span class="rank-domain mono">${escapeHtml(site.domain)}</span>
        </td>
        <td><span class="rank-group-pill rank-group-${site.group}">${escapeHtml(groupLabel)}</span></td>
        <td><span class="rank-badge ${robotsClass}">${escapeHtml(robotsLabel)}</span></td>
        <td><span class="rank-badge ${llmsClass}">${escapeHtml(llmsLabel)}</span></td>
        ${botCells}
        <td class="rank-col-score"><strong class="${scoreToneClass(site.score)}">${site.score}</strong></td>
      </tr>
    `;
  }).join("");
}

function renderSummary() {
  if (!dataset?.summary) return;
  const t = COPY[lang];
  const { totalSites, llmsAvailableCount, aiBlockedCount } = dataset.summary;
  const elTotal = document.getElementById("stat-total");
  const elLlms = document.getElementById("stat-llms");
  const elBlocked = document.getElementById("stat-blocked");
  const elDate = document.getElementById("rank-date-text");
  if (elTotal) elTotal.textContent = String(totalSites);
  if (elLlms) elLlms.textContent = `${llmsAvailableCount} / ${totalSites}`;
  if (elBlocked) elBlocked.textContent = `${aiBlockedCount} / ${totalSites}`;
  if (elDate) elDate.textContent = `${t.datePrefix}${formatDate(dataset.generatedAt)}`;
}

function applyLanguage(nextLang, { persist = false } = {}) {
  lang = nextLang === "en" ? "en" : "zh";
  if (persist) saveLanguagePreference(lang);
  const t = COPY[lang];
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  document.title = t.pageTitle;
  for (const el of document.querySelectorAll("[data-rank-i18n]")) {
    const key = el.dataset.rankI18n;
    if (key && Object.prototype.hasOwnProperty.call(t, key)) {
      el.textContent = t[key];
    }
  }
  const searchInput = document.getElementById("rank-search");
  if (searchInput) searchInput.placeholder = t.searchPlaceholder;
  for (const btn of document.querySelectorAll("[data-lang-btn]")) {
    const active = btn.dataset.langBtn === lang;
    btn.setAttribute("aria-pressed", String(active));
    btn.classList.toggle("active", active);
  }
  renderSummary();
  renderTable();
}

async function loadDataset() {
  const statusEl = document.getElementById("rank-status");
  try {
    const res = await fetch("../data/rank-data.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    dataset = await res.json();
    if (statusEl) statusEl.hidden = true;
    renderSummary();
    renderTable();
  } catch {
    if (statusEl) {
      statusEl.hidden = false;
      statusEl.textContent = COPY[lang].loadError;
    }
    const tbody = document.getElementById("rank-tbody");
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="11" class="rank-empty">${escapeHtml(COPY[lang].loadError)}</td></tr>`;
    }
  }
}

applyLanguage(lang);
for (const btn of document.querySelectorAll("[data-lang-btn]")) {
  btn.addEventListener("click", () => applyLanguage(btn.dataset.langBtn, { persist: true }));
}
for (const tab of document.querySelectorAll("[data-rank-filter]")) {
  tab.addEventListener("click", () => {
    activeFilter = tab.dataset.rankFilter || "all";
    for (const el of document.querySelectorAll("[data-rank-filter]")) {
      const on = el === tab;
      el.classList.toggle("active", on);
      el.setAttribute("aria-selected", String(on));
    }
    renderTable();
  });
}
document.getElementById("rank-search")?.addEventListener("input", (e) => {
  searchQuery = e.target.value || "";
  renderTable();
});

void loadDataset();

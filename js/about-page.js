// Bilingual switcher for the static entity profile page (/about/).
import { resolveInitialLanguage, saveLanguagePreference } from "./i18n.js?v=20261230";

const COPY = {
  zh: {
    pageTitle: "关于作者：晏柯（月光AI工作室）｜小月亮 SEO 体检 · MoonLens SEO",
    crumbParent: "小月亮百宝箱",
    crumbCurrent: "SEO 体检",
    crumbAbout: "关于作者",
    back: "← 返回体检首页",
    kicker: "ENTITY PROFILE · AUTHOR & STUDIO",
    name: "晏柯（月光AI工作室）",
    altName: "Yan Ke · Moonlight AI Studio",
    bio: "西安 AI 应用 / SEO 独立开发者，专注 AI 检索可见性（GEO）、自动化诊断工具与互动网页应用。",
    factLocationLabel: "所在地",
    factLocationValue: "西安（Xi'an, China）",
    factRoleLabel: "身份定位",
    factRoleValue: "独立开发者 / AI 应用与 SEO",
    factStudioLabel: "工作室",
    factStudioValue: "月光AI工作室（Moonlight AI Studio）",
    worksTitle: "代表作品与开源生态",
    workSeoDesc: "免费网站 SEO、AI 检索可见性（GEO）、robots.txt 爬虫放行红绿灯、llms.txt 生成与 Agentic Web 一致性诊断工作台，零依赖、开箱即用。",
    workMcpTitle: "MoonLens SEO MCP（Glama 上架）",
    workMcpDesc: "零后端本地 stdio MCP Server，已正式上架 Glama，支持在 Cursor / Claude Desktop 中直接调用 check_ai_readiness 与 check_ai_crawlers。",
    workActionTitle: "MoonLens SEO Action（GitHub Marketplace）",
    workActionDesc: "零依赖 GitHub Marketplace Action，在 CI/CD 流水线中自动巡检 robots.txt、llms.txt 与 5 大 AI 爬虫状态并输出 Step Summary。",
    workGuideTitle: "中文 llms.txt 模板库与名人堂",
    workGuideDesc: "含 30 站实测数据、5 套即用 llms.txt / robots.txt 模板及中文独立站免费自助 PR 登记名人堂（SHOWCASE.md）。",
    workExtTitle: "MoonLens SEO 浏览器扩展（源码）",
    workExtDesc: "零后端、零数据上传的 Manifest V3 浏览器扩展（兼容 Edge / Firefox），点一下地址栏小月亮图标即可本地一键体检当前网页。",
    workToolboxTitle: "小月亮百宝箱（Moonlight Toolbox）",
    workToolboxDesc: "面向日常效率与开发者的 40+ 浏览器本地免费工具站，主打零安装、零登录与本地隐私处理。",
    workGamesTitle: "月光游戏中心 / 《道友，你先吃！》（Liar's Cauldron）",
    workGamesDesc: "独立策划与开发的互动网页游戏作品集，涵盖修仙博弈小游戏《道友，你先吃！》（Liar's Cauldron）等轻量级浏览器互动体验。",
    visitSite: "访问站点 →",
    viewRank: "30 站排行榜 →",
    viewGlama: "Glama 主页 →",
    viewMarketplace: "Marketplace →",
    viewRepo: "开源仓库 →",
    visitGames: "前往游戏中心 →",
    practiceTitle: "公开赛事与开源实践",
    practiceDevpostTitle: "Open Agentic Web Challenge（Devpost）",
    practiceDevpostDesc: "公开提交并开源 MoonLens SEO（sitepulse-agentic-seo），实现 Worldwide Agentic Web MVP Profile 0.3 规范并通过无头 Chrome 一致性校验。",
    practiceRaccoonTitle: "商汤小浣熊 AI 应用实战赛（OPC / FDE 实践）",
    practiceRaccoonDesc: "围绕网站 SEO 与 AI 检索收录诊断场景持续打磨 MoonLens SEO，推出小白模式大白话体检与一键 AI 编程助手修复提示词。",
    practiceChromaTitle: "Chroma 等 AI 开发者生态与开源探索",
    practiceChromaDesc: "关注 AI 检索可见性（GEO）、向量检索应用工程化及 llms.txt 社区实践，持续输出零依赖、可复用的公开网页诊断工具。",
    profilesTitle: "外部主页链接",
    profilesNote: "以下链接与页面 JSON-LD 中的 sameAs 字段保持一致，仅列出已公开可访问的官方主页与账号。",
    profileRankLabel: "MoonLens 30 站榜",
    profileToolboxLabel: "小月亮百宝箱",
    footerAuthor: "作者：晏柯 · MoonLens SEO",
    footerAbout: "关于作者 / About"
  },
  en: {
    pageTitle: "About Yan Ke (Moonlight AI Studio) | MoonLens SEO",
    crumbParent: "Moonlight Toolbox",
    crumbCurrent: "MoonLens SEO",
    crumbAbout: "About",
    back: "← Back to audit",
    kicker: "ENTITY PROFILE · AUTHOR & STUDIO",
    name: "Yan Ke (Moonlight AI Studio)",
    altName: "晏柯 · 月光AI工作室",
    bio: "Independent AI application and SEO developer based in Xi'an, China, focused on AI search visibility (GEO), automated diagnostic tools, and interactive web apps.",
    factLocationLabel: "Location",
    factLocationValue: "Xi'an, China",
    factRoleLabel: "Role",
    factRoleValue: "Indie Developer / AI Applications & SEO",
    factStudioLabel: "Studio",
    factStudioValue: "Moonlight AI Studio (月光AI工作室)",
    worksTitle: "Featured Projects & Open-Source Ecosystem",
    workSeoDesc: "Zero-dependency deterministic website SEO, AI GEO crawler readiness, llms.txt generation, and Open Agentic Web conformance diagnostic workbench.",
    workMcpTitle: "MoonLens SEO MCP (Listed on Glama)",
    workMcpDesc: "Zero-backend local stdio MCP Server listed on Glama, enabling check_ai_readiness and check_ai_crawlers directly inside Cursor and Claude Desktop.",
    workActionTitle: "MoonLens SEO Action (GitHub Marketplace)",
    workActionDesc: "Zero-dependency GitHub Marketplace Action for automated CI/CD checks of robots.txt, llms.txt, and 5 major AI crawlers with Step Summary output.",
    workGuideTitle: "Chinese llms.txt Guide & Showcase",
    workGuideDesc: "30-site field benchmark, 5 ready-to-use llms.txt / robots.txt templates, and a free self-service PR Showcase (SHOWCASE.md) for Chinese indie sites.",
    workExtTitle: "MoonLens SEO Browser Extension (Source)",
    workExtDesc: "100% local, zero-backend Manifest V3 browser extension (Edge / Firefox compatible) for one-click toolbar SEO, GEO, and AI crawler audits.",
    workToolboxTitle: "Moonlight Toolbox (小月亮百宝箱)",
    workToolboxDesc: "40+ free, browser-local utility tools built for everyday productivity and developers with zero sign-up required.",
    workGamesTitle: "Moonlight Games / Liar's Cauldron (《道友，你先吃！》)",
    workGamesDesc: "Collection of lightweight interactive browser games, including the bluffing and strategy web game Liar's Cauldron.",
    visitSite: "Visit site →",
    viewRank: "30-Site Rank →",
    viewGlama: "Glama listing →",
    viewMarketplace: "Marketplace →",
    viewRepo: "GitHub repo →",
    visitGames: "Explore games →",
    practiceTitle: "Public Challenges & Open-Source Practice",
    practiceDevpostTitle: "Open Agentic Web Challenge (Devpost)",
    practiceDevpostDesc: "Built and open-sourced MoonLens SEO (sitepulse-agentic-seo), implementing Worldwide Agentic Web MVP Profile 0.3 and passing headless Chrome conformance checks.",
    practiceRaccoonTitle: "SenseTime Raccoon AI Application Challenge (OPC / FDE)",
    practiceRaccoonDesc: "Iterated on MoonLens SEO for practical website SEO & AI search diagnostics, adding Beginner Mode explanations and one-click AI coding fix prompts.",
    practiceChromaTitle: "Chroma & Open AI Developer Ecosystem",
    practiceChromaDesc: "Exploring AI retrieval visibility (GEO), practical AI retrieval workflows, and llms.txt adoption through lightweight, zero-dependency web tools.",
    profilesTitle: "Official External Profiles",
    profilesNote: "These public links match the JSON-LD sameAs declarations on this page.",
    profileRankLabel: "MoonLens 30-Site Rank",
    profileToolboxLabel: "Moonlight Toolbox",
    footerAuthor: "Author: Yan Ke · MoonLens SEO",
    footerAbout: "About / 关于作者"
  }
};

let lang = resolveInitialLanguage();

function applyLanguage(nextLang, { persist = false } = {}) {
  lang = nextLang === "en" ? "en" : "zh";
  if (persist) saveLanguagePreference(lang);
  const t = COPY[lang];
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  document.title = t.pageTitle;
  for (const el of document.querySelectorAll("[data-about-i18n]")) {
    const key = el.dataset.aboutI18n;
    if (key && Object.prototype.hasOwnProperty.call(t, key)) {
      el.textContent = t[key];
    }
  }
  for (const btn of document.querySelectorAll("[data-lang-btn]")) {
    const active = btn.dataset.langBtn === lang;
    btn.setAttribute("aria-pressed", String(active));
    btn.classList.toggle("active", active);
  }
}

applyLanguage(lang);
for (const btn of document.querySelectorAll("[data-lang-btn]")) {
  btn.addEventListener("click", () => applyLanguage(btn.dataset.langBtn, { persist: true }));
}

// Bilingual switcher for the static entity profile page (/about/).
import { resolveInitialLanguage, saveLanguagePreference } from "./i18n.js";

const COPY = {
  zh: {
    pageTitle: "关于作者：晏柯（月光AI工作室）｜小月亮 SEO 体检 · MoonLens SEO",
    crumbParent: "🌙 小月亮百宝箱",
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
    worksTitle: "代表作品清单",
    workSeoDesc: "免费网站 SEO、AI 检索可见性（GEO）、robots.txt 爬虫放行红绿灯、llms.txt 生成与 Agentic Web 一致性诊断工作台，零依赖、开箱即用。",
    workToolboxTitle: "小月亮百宝箱（Moonlight Toolbox）",
    workToolboxDesc: "面向日常效率与开发者的 40+ 浏览器本地免费工具站，主打零安装、零登录与本地隐私处理。",
    workGamesTitle: "月光游戏中心 / 《道友，你先吃！》（Liar's Cauldron）",
    workGamesDesc: "独立策划与开发的互动网页游戏作品集，涵盖修仙博弈小游戏《道友，你先吃！》（Liar's Cauldron）等轻量级浏览器互动体验。",
    visitSite: "访问站点 →",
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
    profileToolboxLabel: "小月亮百宝箱",
    footerAbout: "关于作者 / About"
  },
  en: {
    pageTitle: "About Yan Ke (Moonlight AI Studio) | MoonLens SEO",
    crumbParent: "🌙 Moonlight Toolbox",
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
    worksTitle: "Featured Projects",
    workSeoDesc: "Zero-dependency deterministic website SEO, AI GEO crawler readiness, llms.txt generation, and Open Agentic Web conformance diagnostic workbench.",
    workToolboxTitle: "Moonlight Toolbox (小月亮百宝箱)",
    workToolboxDesc: "40+ free, browser-local utility tools built for everyday productivity and developers with zero sign-up required.",
    workGamesTitle: "Moonlight Games / Liar's Cauldron (《道友，你先吃！》)",
    workGamesDesc: "Collection of lightweight interactive browser games, including the bluffing and strategy web game Liar's Cauldron.",
    visitSite: "Visit site →",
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
    profileToolboxLabel: "Moonlight Toolbox",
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

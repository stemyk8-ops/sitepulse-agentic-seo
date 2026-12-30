// Small static doorway: reuses the main workbench through a URL parameter.
import { ENTRY_FAQ, resolveInitialLanguage, saveLanguagePreference } from "./i18n.js?v=20261230";

const isCrawler = location.pathname.includes("/ai-crawler/");
const COPY = {
  zh: {
    crumbParent: "小月亮百宝箱",
    crumbCurrent: "SEO 体检",
    back: "← 返回体检首页", urlLabel: isCrawler ? "被测网页网址" : "网站网址",
    title: isCrawler ? "AI 爬虫 robots.txt 红绿灯检测" : "llms.txt 在线生成器",
    lead: isCrawler
      ? "输入被测网页的网址，根据该站已抓取的 robots.txt 规则，查看七类搜索与 AI 爬虫对当前 URL 的允许、拦截或默认状态。"
      : "输入你的网站网址。体检抓取公开 HTML 后，会按真实标题、简介与导航链接生成 llms.txt，支持预览、复制和下载。",
    action: isCrawler ? "查看爬虫红绿灯" : "生成并预览 llms.txt",
    hint: isCrawler
      ? "将进入主工作台并自动体检；若站点无法抓取，可改用粘贴 HTML / robots.txt 模式。红绿灯不代表实际收录。"
      : "将进入主工作台并自动体检；若站点无法抓取，可改用粘贴 HTML 模式。llms.txt 并非 Google 收录要求。",
    stepsTitle: isCrawler ? "红绿灯怎么看" : "怎么使用",
    steps: isCrawler
      ? ["绿灯：有规则明确允许当前网址。", "红灯：有规则拦截当前网址。", "灰灯：没有匹配的显式规则；若未取得 robots.txt，则只标未知。"]
      : ["输入完整网址，点击生成。", "在体检页查看「一键生成修复文件」中的 llms.txt。", "核对内容后复制或下载，部署到自己的网站根目录。"],
    backLink: "直接打开完整 SEO + GEO 体检 →",
    footerAuthor: "作者：晏柯 · MoonLens SEO"
  },
  en: {
    crumbParent: "Moonlight Toolbox",
    crumbCurrent: "MoonLens SEO",
    back: "← Back to audit", urlLabel: isCrawler ? "Page URL to check" : "Website URL",
    title: isCrawler ? "AI Crawler robots.txt Traffic Lights" : "llms.txt Online Generator",
    lead: isCrawler
      ? "Enter a page URL to see how the fetched robots.txt treats seven search and AI crawlers on that specific URL."
      : "Enter a website URL. The audit uses fetched public HTML title, description and navigation links to generate an llms.txt you can preview, copy or download.",
    action: isCrawler ? "Check crawler lights" : "Generate and preview llms.txt",
    hint: isCrawler
      ? "Opens the main workbench and runs a fresh audit. If fetching fails, paste HTML and robots.txt there. Traffic lights do not prove indexing."
      : "Opens the main workbench and runs a fresh audit. If fetching fails, paste HTML there. llms.txt is not required for Google indexing.",
    stepsTitle: isCrawler ? "How to read the lights" : "How it works",
    steps: isCrawler
      ? ["Green: a rule explicitly allows this URL.", "Red: a rule blocks this URL.", "Gray: no explicit matching rule; a missing robots.txt is shown as unknown."]
      : ["Enter a full URL and start.", "In the workbench, open llms.txt under Generate Fix Files.", "Review, copy or download it before deploying at your site's root."],
    backLink: "Open the full SEO + GEO audit →",
    footerAuthor: "Author: Yan Ke · MoonLens SEO"
  }
};
function buildFaqJsonLd(items) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    author: {
      "@type": "Person",
      name: "晏柯",
      alternateName: "月光AI工作室"
    },
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a
      }
    }))
  };
}

let lang = resolveInitialLanguage();

function applyLanguage(nextLang, { persist = false } = {}) {
  lang = nextLang === "en" ? "en" : "zh";
  if (persist) saveLanguagePreference(lang);
  const t = COPY[lang];
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  document.title = `${t.title} | ${lang === "zh" ? "小月亮 SEO 体检" : "MoonLens SEO"}`;
  for (const el of document.querySelectorAll("[data-entry-i18n]")) el.textContent = t[el.dataset.entryI18n];
  const steps = document.getElementById("entry-steps");
  if (steps) {
    steps.replaceChildren(...t.steps.map((text) => { const item = document.createElement("li"); item.textContent = text; return item; }));
  }
  const faq = ENTRY_FAQ[isCrawler ? "crawler" : "llms"][lang];
  const faqHeading = document.getElementById("entry-faq-heading");
  const faqList = document.getElementById("entry-faq-list");
  if (faqHeading) faqHeading.textContent = faq.title;
  if (faqList) {
    faqList.replaceChildren(...faq.items.map((item, idx) => {
      const details = document.createElement("details");
      details.className = "faq-item";
      if (idx === 0) details.open = true;
      const summary = document.createElement("summary");
      summary.textContent = item.q;
      const answer = document.createElement("p");
      answer.textContent = item.a;
      details.append(summary, answer);
      return details;
    }));
  }
  const faqJsonLd = document.getElementById("faq-jsonld");
  if (faqJsonLd) {
    faqJsonLd.textContent = JSON.stringify(buildFaqJsonLd(faq.items), null, 2);
  }
  for (const btn of document.querySelectorAll("[data-lang-btn]")) {
    const active = btn.dataset.langBtn === lang;
    btn.setAttribute("aria-pressed", String(active));
    btn.classList.toggle("active", active);
  }
  const input = document.getElementById("entry-url");
  if (input) input.setCustomValidity("");
}

applyLanguage(lang);
for (const btn of document.querySelectorAll("[data-lang-btn]")) {
  btn.addEventListener("click", () => applyLanguage(btn.dataset.langBtn, { persist: true }));
}
const form = document.getElementById("entry-form");
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.getElementById("entry-url");
  const target = new URL(input.value);
  if (!/^https?:$/.test(target.protocol) || target.username || target.password) {
    input.setCustomValidity(lang === "zh" ? "请填写不含账号密码的 HTTP(S) 网址" : "Enter an HTTP(S) URL without credentials");
    input.reportValidity();
    return;
  }
  input.setCustomValidity("");
  const workbench = new URL("../", location.href);
  workbench.searchParams.set("url", target.href);
  workbench.searchParams.set("focus", isCrawler ? "crawler" : "llms");
  location.assign(workbench.href);
});
document.getElementById("entry-url").addEventListener("input", (event) => event.target.setCustomValidity(""));

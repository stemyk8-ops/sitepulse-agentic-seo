import { I18N, resolveInitialLanguage, saveLanguagePreference } from "./i18n.js";
import { SAMPLES, SAMPLE_LIST } from "./samples.js";
import { analyzeSite } from "./audit-engine.js";
import { buildDisplayPreview, generateDownloadFiles } from "./preview-tools.js";
import { readSharedTarget, buildShareLink } from "./share-link.js";
import { generateFixBundle, buildMarkdownReport } from "./fix-generator.js";
import { answerLocally } from "./local-agent.js";
import { BEGINNER_DIMENSIONS, getBeginnerMeta, getTopQuickWins, buildAiFixPrompt } from "./beginner-guide.js";
import { exportScoreCardPng } from "./score-card.js";

const PROVIDER_PRESETS = [
  {
    id: "otari",
    name: "Mozilla Otari",
    baseUrl: "https://api.otari.ai/api/v1",
    model: "alibaba/qwen3.8-flash",
    noteZh: "官方默认 · 需 otk_ Key",
    noteEn: "Default router · otk_ key"
  },
  {
    id: "openai",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    noteZh: "直连 CORS · sk- Key",
    noteEn: "Direct CORS · sk- key"
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    model: "deepseek-chat",
    noteZh: "高性价比中文 · sk- Key",
    noteEn: "Cost-effective · sk- key"
  }
];

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderSimpleMarkdown(md) {
  const blocks = [];
  const raw = String(md || "");
  const fenceRe = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  const formatInline = (text) => {
    let html = escapeHtml(text);
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    return html;
  };

  while ((match = fenceRe.exec(raw)) !== null) {
    const before = raw.slice(lastIndex, match.index).trim();
    if (before) {
      blocks.push(before.split(/\r?\n/).map((line) => formatInline(line)).join("<br>"));
    }
    blocks.push(`<pre class="md-code"><code>${escapeHtml(match[2].trim())}</code></pre>`);
    lastIndex = fenceRe.lastIndex;
  }

  const tail = raw.slice(lastIndex).trim();
  if (tail) {
    blocks.push(tail.split(/\r?\n/).map((line) => formatInline(line)).join("<br>"));
  }
  return blocks.join("");
}

function downloadTextFile(filename, content, mime = "text/markdown;charset=utf-8") {
  if (typeof document === "undefined" || typeof Blob === "undefined") {
    return false;
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

class SitePulsePage {
  constructor() {
    this.lang = "zh";
    this.viewMode = "beginner";
    this.inputMode = "url";
    this.activeSampleId = "xylzy";
    this.activeFilter = "all";
    this.activeFixTab = "headTags";
    this.activeDownloadTab = "llmsTxt";
    this.hasAudited = false;
    this.isAuditing = false;
    this.pendingFocus = "";
    this.version = 0;
    this.lastExport = null;
    this.report = null;
    this.fixes = null;
    this.localMessages = [];
    this.fetchNotice = null;
    this.listenersBound = false;

    // Seed with real xylzy.top snapshot so even before DOM boot, site actions return grounded data.
    const seed = SAMPLES.xylzy;
    this.report = analyzeSite(seed);
    this.fixes = generateFixBundle(this.report);
  }

  t(key) {
    return (I18N[this.lang] && I18N[this.lang][key]) || I18N.en[key] || key;
  }

  sampleIds() {
    return SAMPLE_LIST.map((s) => s.id);
  }

  getState() {
    return this.getAuditReport();
  }

  getAuditReport() {
    if (!this.report) {
      return { ok: false, reason: "No audit has been run yet.", version: this.version };
    }
    return {
      ok: true,
      version: this.version,
      activeSampleId: this.activeSampleId,
      language: this.lang,
      url: this.report.url,
      overall: this.report.overall,
      scores: { ...this.report.scores },
      counts: { ...this.report.counts },
      extracted: {
        title: this.report.extracted.title,
        description: this.report.extracted.description,
        canonical: this.report.extracted.canonical,
        lang: this.report.extracted.lang,
        h1Count: this.report.extracted.h1s.length,
        h1s: [...this.report.extracted.h1s],
        imgTotal: this.report.extracted.imgTotal,
        imgsWithAlt: this.report.extracted.imgsWithAlt,
        imgsMissingAlt: this.report.extracted.imgsMissingAlt,
        jsonLdTypes: [...this.report.extracted.jsonLdTypes],
        landmarks: [...this.report.extracted.landmarks],
        agentManifestLink: this.report.extracted.agentManifestLink
      },
      crawlers: this.report.robots.crawlers.map((c) => ({
        name: c.name,
        owner: c.owner,
        status: c.status,
        matchedRule: c.matchedRule
      })),
      wellKnownBlocked: this.report.robots.wellKnownBlocked,
      hasLlmsTxt: this.report.hasLlmsTxt,
      hasSitemap: this.report.hasSitemap,
      hasAgentManifest: this.report.hasAgentManifest,
      findings: this.report.findings.map((f) => ({
        id: f.id,
        dimension: f.dimension,
        status: f.status,
        title: this.lang === "zh" ? f.titleZh : f.titleEn,
        detail: this.lang === "zh" ? f.detailZh : f.detailEn,
        evidence: f.evidence
      })),
      lastExport: this.lastExport
    };
  }

  loadSample(sampleId) {
    const sample = SAMPLES[sampleId];
    if (!sample) {
      return {
        ok: false,
        field: "sampleId",
        reason: `Unknown sample "${sampleId}". Choose one of: ${this.sampleIds().join(", ")}.`
      };
    }
    this.activeSampleId = sample.id;
    this.hasAudited = true;
    this.fetchNotice = null;
    this.report = analyzeSite(sample);
    this.fixes = generateFixBundle(this.report);
    this.version += 1;

    if (typeof document !== "undefined") {
      this.fillInputs(sample);
      this.renderAll();
      this.focusEntryResult();
    }
    return this.getAuditReport();
  }

  runHtmlAudit(args = {}) {
    const html = String(args.html || "").trim();
    if (!html) {
      return {
        ok: false,
        field: "html",
        reason: "HTML source is empty. Provide HTML containing page markup."
      };
    }
    const payload = {
      url: String(args.url || "https://custom-site.example/").trim(),
      html,
      robotsTxt: String(args.robotsTxt || ""),
      llmsTxt: String(args.llmsTxt || ""),
      sitemapXml: String(args.sitemapXml || ""),
      agentManifest: String(args.agentManifest || "")
    };
    this.activeSampleId = "custom";
    this.hasAudited = true;
    this.fetchNotice = null;
    this.report = analyzeSite(payload);
    this.fixes = generateFixBundle(this.report);
    this.version += 1;

    if (typeof document !== "undefined") {
      this.fillInputs(payload);
      this.renderAll();
      this.focusEntryResult();
    }
    return this.getAuditReport();
  }

  focusEntryResult() {
    if (!this.pendingFocus || typeof document === "undefined") return;
    const focus = this.pendingFocus;
    this.pendingFocus = "";
    if (focus === "llms") {
      this.activeDownloadTab = "llmsTxt";
      this.renderDownloadFixes();
    }
    const target = document.getElementById(focus === "crawler" ? "crawler-matrix-section" : "download-fixes-section");
    if (target && !target.hidden) target.scrollIntoView({ block: "start" });
  }

  generateFixBundle() {
    if (!this.report) {
      return { ok: false, reason: "Run an audit before generating fixes." };
    }
    this.fixes = generateFixBundle(this.report);
    return {
      ok: true,
      url: this.report.url,
      suggestedTitle: this.fixes.suggestedTitle,
      suggestedDescription: this.fixes.suggestedDescription,
      headTags: this.fixes.headTags,
      jsonLd: this.fixes.jsonLd,
      robotsTxt: this.fixes.robotsTxt,
      llmsTxt: this.fixes.llmsTxt
    };
  }

  checkExportReport(args = {}) {
    if (!this.report) {
      return { ok: false, reason: "No audit report is available to export yet." };
    }
    if (
      typeof args.expectedVersion === "number" &&
      args.expectedVersion !== this.version
    ) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `Report changed since it was read (expected version ${args.expectedVersion}, current is ${this.version}). Call website_get_audit_report again.`
      };
    }
    const host = this.report.url.replace(/^https?:\/\//i, "").replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 48) || "site";
    const filename = `sitepulse-report-${host}.md`;
    const language = args.language === "en" || args.language === "zh" ? args.language : this.lang;
    return {
      ok: true,
      filename,
      language,
      url: this.report.url,
      overall: this.report.overall,
      version: this.version
    };
  }

  exportMarkdownReport(args = {}) {
    const check = this.checkExportReport(args);
    if (!check.ok) return check;
    const markdown = buildMarkdownReport(this.report, this.fixes, check.language);
    const downloaded = downloadTextFile(check.filename, markdown);
    this.lastExport = {
      filename: check.filename,
      url: check.url,
      overall: check.overall,
      bytes: markdown.length,
      downloaded,
      exportedAt: new Date().toISOString()
    };
    return {
      ok: true,
      ...this.lastExport
    };
  }

  fillInputs(data) {
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || "";
    };
    setVal("url-input", data.url);
    setVal("html-input", data.html);
    setVal("robots-input", data.robotsTxt);
    setVal("llms-input", data.llmsTxt);
    setVal("sitemap-input", data.sitemapXml);
    setVal("manifest-input", data.agentManifest);
  }

  setLanguage(lang, { persist = false } = {}) {
    this.lang = lang === "en" ? "en" : "zh";
    if (persist) {
      saveLanguagePreference(this.lang);
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = this.lang === "zh" ? "zh-CN" : "en";
      this.localMessages = [];
      this.renderAll();
    }
  }

  setViewMode(mode) {
    this.viewMode = mode === "pro" ? "pro" : "beginner";
    if (typeof document !== "undefined") {
      this.renderAll();
    }
  }

  setInputMode(mode) {
    this.inputMode = mode === "html" ? "html" : "url";
    if (typeof document !== "undefined") {
      this.renderInputMode();
    }
  }

  async fetchTextWithTimeout(url, timeoutMs = 6500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: ctrl.signal, credentials: "omit" });
      if (!res.ok) return null;
      return await res.text();
    } finally {
      clearTimeout(timer);
    }
  }

  async runAuditFromUI() {
    this.isAuditing = true;
    const exportBtn = document.getElementById("export-score-card-btn");
    if (exportBtn) exportBtn.disabled = true;
    const btn = document.getElementById("run-audit-btn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = this.t("auditing");
    }
    this.fetchNotice = null;

    try {
      const urlVal = (document.getElementById("url-input")?.value || "").trim();
      const robotsManual = document.getElementById("robots-input")?.value || "";
      const llmsManual = document.getElementById("llms-input")?.value || "";
      const sitemapManual = document.getElementById("sitemap-input")?.value || "";
      const manifestManual = document.getElementById("manifest-input")?.value || "";

      if (this.inputMode === "html") {
        const htmlVal = document.getElementById("html-input")?.value || "";
        const res = this.runHtmlAudit({
          url: urlVal || "https://custom-site.example/",
          html: htmlVal,
          robotsTxt: robotsManual,
          llmsTxt: llmsManual,
          sitemapXml: sitemapManual,
          agentManifest: manifestManual
        });
        if (!res.ok) {
          this.fetchNotice = { type: "warn", text: res.reason };
          this.renderFetchNotice();
        }
        return;
      }

      // URL mode: normalize URL & fetch best-effort with graceful CORS handling.
      let normalized = urlVal;
      if (!normalized) normalized = "https://xylzy.top/";
      if (!/^https?:\/\//i.test(normalized)) normalized = `https://${normalized}`;

      let parsedUrl;
      try {
        parsedUrl = new URL(normalized);
      } catch {
        this.fetchNotice = {
          type: "cors",
          text: this.lang === "zh" ? "网址格式不正确，请输入完整网址或切换到 HTML 模式。" : "Invalid URL format. Enter a full URL or switch to HTML mode."
        };
        this.renderFetchNotice();
        return;
      }

      // URL mode: try same-origin /api/fetch proxy first (strictly same-origin, zero CORS issues).
      let proxyResult = null;
      let proxyUnavailable = false;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 9500);
        try {
          const proxyRes = await fetch(`/api/fetch?url=${encodeURIComponent(parsedUrl.href)}`, {
            signal: ctrl.signal,
            credentials: "same-origin"
          });
          if (proxyRes.status === 429) {
            this.fetchNotice = { type: "warn", text: this.t("proxyRateLimitNote") };
            this.renderFetchNotice();
            return;
          }
          if (proxyRes.status === 400 || proxyRes.status === 403) {
            const errBody = await proxyRes.json().catch(() => null);
            this.fetchNotice = {
              type: "warn",
              text: errBody?.error ? `${this.t("proxyBlockedNote")} (${errBody.error})` : this.t("proxyBlockedNote")
            };
            this.renderFetchNotice();
            return;
          }
          const ct = proxyRes.headers.get("content-type") || "";
          if (proxyRes.ok && ct.includes("application/json")) {
            proxyResult = await proxyRes.json();
          } else {
            proxyUnavailable = true;
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        proxyUnavailable = true;
      }

      if (proxyResult && proxyResult.ok && proxyResult.html) {
        const robotsTxt = proxyResult.robotsTxt || robotsManual;
        const llmsTxt = proxyResult.llmsTxt || llmsManual;
        const sitemapXml = proxyResult.sitemapXml || sitemapManual;
        const agentManifest = proxyResult.agentManifest || manifestManual;

        this.runHtmlAudit({
          url: proxyResult.url || parsedUrl.href,
          html: proxyResult.html,
          robotsTxt,
          llmsTxt,
          sitemapXml,
          agentManifest
        });

        const foundCount = [robotsTxt, llmsTxt, sitemapXml, agentManifest].filter(Boolean).length;
        this.fetchNotice = {
          type: foundCount >= 3 ? "ok" : "warn",
          text: foundCount >= 3 ? this.t("proxyOkNote") : this.t("proxyPartialNote")
        };
        this.renderFetchNotice();
        return;
      }

      // If /api/fetch is unavailable (pure static hosting), fall back gracefully to HTML paste guidance.
      if (proxyUnavailable) {
        this.fetchNotice = { type: "cors" };
        this.renderFetchNotice();
        return;
      }

      this.fetchNotice = { type: "cors" };
      this.renderFetchNotice();
    } finally {
      this.isAuditing = false;
      this.pendingFocus = "";
      if (btn) {
        btn.disabled = false;
        btn.textContent = this.t("runAudit");
      }
      const exportBtnAfter = document.getElementById("export-score-card-btn");
      if (exportBtnAfter) exportBtnAfter.disabled = !this.report;
    }
  }

  async copyText(text, buttonEl) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    if (buttonEl) {
      const prev = buttonEl.textContent;
      buttonEl.textContent = this.t("copiedBtn");
      buttonEl.classList.add("copied");
      setTimeout(() => {
        buttonEl.textContent = prev;
        buttonEl.classList.remove("copied");
      }, 1400);
    }
  }

  askLocalAgent(rawQuestion) {
    const q = String(rawQuestion || "").trim();
    if (!q) return;
    this.localMessages.push({ role: "user", text: q });
    const reply = answerLocally(q, this.report, this.fixes, this.lang);
    this.localMessages.push({ role: "assistant", text: reply });
    this.renderLocalChat();
  }

  bindEvents() {
    if (this.listenersBound) return;
    this.listenersBound = true;

    // Language toggle
    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
      btn.addEventListener("click", () => this.setLanguage(btn.dataset.langBtn, { persist: true }));
    });

    // Beginner / Pro view mode toggle
    document.querySelectorAll("[data-view-btn]").forEach((btn) => {
      btn.addEventListener("click", () => this.setViewMode(btn.dataset.viewBtn));
    });

    // Jump to AI fix prompt
    document.getElementById("jump-prompt-btn")?.addEventListener("click", () => {
      const target = document.getElementById("ai-prompt-card");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // Copy AI coding assistant fix prompt
    const bindPromptCopy = (id) => {
      document.getElementById(id)?.addEventListener("click", (e) => {
        if (!this.report || !this.fixes) return;
        const prompt = buildAiFixPrompt(this.report, this.fixes, this.lang);
        const btn = e.currentTarget;
        void this.copyText(prompt, btn).then(() => {
          btn.textContent = this.t("promptCopiedBtn");
          setTimeout(() => {
            btn.textContent = this.t("promptCopyBtn");
            btn.classList.remove("copied");
          }, 2000);
        });
      });
    };
    bindPromptCopy("copy-ai-prompt-btn");
    bindPromptCopy("copy-ai-prompt-pro-btn");

    // Mode switch
    document.querySelectorAll("[data-mode-btn]").forEach((btn) => {
      btn.addEventListener("click", () => this.setInputMode(btn.dataset.modeBtn));
    });

    // Demo sample buttons
    document.querySelectorAll("[data-sample-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.loadSample(btn.dataset.sampleBtn);
      });
    });

    // Run audit
    document.getElementById("run-audit-btn")?.addEventListener("click", () => {
      void this.runAuditFromUI();
    });
    document.getElementById("copy-share-link-btn")?.addEventListener("click", (e) => {
      if (!this.hasAudited || !this.report) return;
      const link = buildShareLink(window.location.href, this.report.url);
      if (link) void this.copyText(link, e.currentTarget);
    });

    // Findings filter
    document.querySelectorAll("[data-filter-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.activeFilter = btn.dataset.filterBtn;
        this.renderFindings();
      });
    });

    // Fix pack tabs
    document.querySelectorAll("[data-fix-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.activeFixTab = btn.dataset.fixTab;
        this.renderFixPack();
      });
    });

    document.querySelectorAll("[data-download-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.activeDownloadTab = btn.dataset.downloadTab;
        this.renderDownloadFixes();
      });
    });
    document.getElementById("copy-download-btn")?.addEventListener("click", (e) => {
      const files = generateDownloadFiles(this.report);
      if (files) void this.copyText(files[this.activeDownloadTab], e.currentTarget);
    });
    document.getElementById("download-fix-btn")?.addEventListener("click", () => {
      const files = generateDownloadFiles(this.report);
      if (!files) return;
      const filenames = { llmsTxt: "llms.txt", robotsTxt: "robots.txt", jsonLd: "website-jsonld.html" };
      downloadTextFile(filenames[this.activeDownloadTab], files[this.activeDownloadTab],
        this.activeDownloadTab === "jsonLd" ? "text/html;charset=utf-8" : "text/plain;charset=utf-8");
    });

    // Copy buttons
    document.getElementById("copy-fix-btn")?.addEventListener("click", (e) => {
      if (!this.fixes) return;
      void this.copyText(this.fixes[this.activeFixTab] || "", e.currentTarget);
    });
    document.getElementById("copy-all-fixes-btn")?.addEventListener("click", (e) => {
      if (!this.fixes) return;
      const combined = [
        `<!-- <head> Meta Tags -->\n${this.fixes.headTags}`,
        `<!-- JSON-LD -->\n${this.fixes.jsonLd}`,
        `# robots.txt\n${this.fixes.robotsTxt}`,
        `# llms.txt\n${this.fixes.llmsTxt}`
      ].join("\n\n");
      void this.copyText(combined, e.currentTarget);
    });
    document.getElementById("export-md-btn")?.addEventListener("click", () => {
      this.exportMarkdownReport({});
    });

    // Local agent quick prompts & input
    document.querySelectorAll("[data-local-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.localPrompt;
        this.askLocalAgent(this.t(key));
      });
    });

    const localForm = document.getElementById("local-chat-form");
    localForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("local-chat-input");
      if (!input) return;
      const q = input.value.trim();
      if (!q) return;
      input.value = "";
      this.askLocalAgent(q);
    });

    document.getElementById("local-chat-reset")?.addEventListener("click", () => {
      this.localMessages = [];
      this.renderLocalChat();
    });
  }

  renderStaticText() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.dataset.i18n;
      el.textContent = this.t(key);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.setAttribute("placeholder", this.t(el.dataset.i18nPlaceholder));
    });
    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.langBtn === this.lang));
      btn.classList.toggle("active", btn.dataset.langBtn === this.lang);
    });
    document.title = this.lang === "zh"
      ? "小月亮 SEO 体检 · MoonLens SEO — 免费网站 SEO & AI 收录诊断"
      : "MoonLens SEO · Free Website SEO & AI GEO Audit";
    document.querySelectorAll("[data-view-btn]").forEach((btn) => {
      const active = btn.dataset.viewBtn === this.viewMode;
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("active", active);
    });
    const isBeginner = this.viewMode === "beginner";
    const banner = document.getElementById("beginner-banner");
    if (banner) banner.hidden = !isBeginner;
    const topWinsSection = document.getElementById("top-wins-section");
    if (topWinsSection) topWinsSection.hidden = !isBeginner;
    const crawlerSub = document.getElementById("crawler-lead-beginner");
    if (crawlerSub) crawlerSub.hidden = !isBeginner;
    const findingsHeading = document.getElementById("findings-heading");
    if (findingsHeading) {
      findingsHeading.textContent = isBeginner ? this.t("findingsTitleBeginner") : this.t("findingsTitle");
    }
    const promptCard = document.getElementById("ai-prompt-card");
    if (promptCard) promptCard.hidden = !isBeginner;
    const promptProDetails = document.getElementById("ai-prompt-pro-details");
    if (promptProDetails) promptProDetails.hidden = isBeginner;
    document.querySelectorAll("[data-sample-btn]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.sampleBtn === this.activeSampleId);
    });
  }

  renderInputMode() {
    const isUrl = this.inputMode === "url";
    document.querySelectorAll("[data-mode-btn]").forEach((btn) => {
      const active = btn.dataset.modeBtn === this.inputMode;
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("active", active);
    });
    const urlPane = document.getElementById("mode-url-pane");
    const htmlPane = document.getElementById("mode-html-pane");
    if (urlPane) urlPane.hidden = !isUrl;
    if (htmlPane) htmlPane.hidden = isUrl;
  }

  renderFetchNotice() {
    const box = document.getElementById("fetch-notice");
    if (!box) return;
    if (!this.fetchNotice) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    box.hidden = false;
    box.className = `notice notice-${this.fetchNotice.type}`;
    if (this.fetchNotice.type === "cors") {
      box.innerHTML = `
        <strong>${escapeHtml(this.t("corsNoticeTitle"))}</strong>
        <p>${escapeHtml(this.t("corsNoticeBody"))}</p>
        <button type="button" class="btn-inline" id="cors-switch-btn">${escapeHtml(this.t("corsSwitchBtn"))}</button>
      `;
      document.getElementById("cors-switch-btn")?.addEventListener("click", () => {
        this.setInputMode("html");
        this.fetchNotice = null;
        this.renderFetchNotice();
        document.getElementById("html-input")?.focus();
      });
    } else {
      box.innerHTML = `<p>${escapeHtml(this.fetchNotice.text)}</p>`;
    }
  }

  renderScorecard() {
    const container = document.getElementById("scorecard");
    if (!container || !this.report) return;
    const shareBar = document.getElementById("share-report-bar");
    if (shareBar) shareBar.hidden = !this.hasAudited || !buildShareLink(window.location.href, this.report.url);
    const { overall, scores, counts, url } = this.report;
    const tone = overall >= 85 ? "pass" : overall >= 65 ? "warn" : "fail";
    const grade =
      overall >= 85
        ? this.t("gradeExcellent")
        : overall >= 70
          ? this.t("gradeGood")
          : overall >= 50
            ? this.t("gradeWarn")
            : this.t("gradePoor");

    const isBeginner = this.viewMode === "beginner";
    const dims = [
      { key: "seo", label: isBeginner ? BEGINNER_DIMENSIONS.seo[this.lang] : this.t("dimSeo"), value: scores.seo, weight: "30%" },
      { key: "geo", label: isBeginner ? BEGINNER_DIMENSIONS.geo[this.lang] : this.t("dimGeo"), value: scores.geo, weight: "30%" },
      { key: "structured", label: isBeginner ? BEGINNER_DIMENSIONS.structured[this.lang] : this.t("dimStructured"), value: scores.structured, weight: "20%" },
      { key: "agentic", label: isBeginner ? BEGINNER_DIMENSIONS.agentic[this.lang] : this.t("dimAgentic"), value: scores.agentic, weight: "20%" }
    ];

    container.innerHTML = `
      <div class="overall-panel">
        <div class="overall-meta">
          <div class="overall-label">${escapeHtml(this.t("scoreOverall"))}</div>
          <div class="overall-url" title="${escapeHtml(url)}">${escapeHtml(url)}</div>
          <div class="overall-grade tone-${tone}">${escapeHtml(grade)}</div>
          <div class="overall-counts">
            <span class="cnt-pass">${escapeHtml(this.t("statusPass"))} ${counts.pass}</span>
            <span class="cnt-warn">${escapeHtml(this.t("statusWarn"))} ${counts.warn}</span>
            <span class="cnt-fail">${escapeHtml(this.t("statusFail"))} ${counts.fail}</span>
          </div>
          <div class="scorecard-actions">
            <button type="button" class="btn-secondary" id="export-score-card-btn"${!this.report || this.isAuditing ? " disabled" : ""}>${escapeHtml(this.t("scoreCardBtn"))}</button>
            <span id="score-card-status" class="score-card-status" role="status" aria-live="polite"></span>
          </div>
        </div>
        <div class="score-ring tone-${tone}" aria-label="${overall} out of 100">
          <span class="score-num">${overall}</span>
          <span class="score-max">${escapeHtml(this.t("scoreOutOf"))}</span>
        </div>
      </div>
      <div class="dim-grid">
        ${dims.map((d) => {
          const dTone = d.value >= 80 ? "pass" : d.value >= 55 ? "warn" : "fail";
          return `
            <div class="dim-item">
              <div class="dim-head">
                <span class="dim-name">${escapeHtml(d.label)}</span>
                <span class="dim-score tone-${dTone}">${d.value}</span>
              </div>
              <div class="bar-track"><div class="bar-fill tone-${dTone}" style="width:${d.value}%"></div></div>
              <div class="dim-weight">${escapeHtml(d.weight)}</div>
            </div>
          `;
        }).join("")}
      </div>
    `;

    const scoreCardBtn = document.getElementById("export-score-card-btn");
    const scoreCardStatus = document.getElementById("score-card-status");
    scoreCardBtn?.addEventListener("click", async () => {
      if (this.isAuditing || !this.report) return;
      scoreCardBtn.disabled = true;
      scoreCardBtn.textContent = this.t("scoreCardExporting");
      if (scoreCardStatus) {
        scoreCardStatus.className = "score-card-status";
        scoreCardStatus.textContent = "";
      }
      try {
        await exportScoreCardPng(this.report, this.lang);
        if (scoreCardStatus) {
          scoreCardStatus.className = "score-card-status is-ok";
          scoreCardStatus.textContent = this.t("scoreCardDone");
        }
      } catch {
        if (scoreCardStatus) {
          scoreCardStatus.className = "score-card-status is-error";
          scoreCardStatus.textContent = this.t("scoreCardError");
        }
      } finally {
        scoreCardBtn.disabled = !this.report || this.isAuditing;
        scoreCardBtn.textContent = this.t("scoreCardBtn");
      }
    });
  }

  renderCrawlers() {
    const matrix = document.getElementById("crawler-matrix");
    if (matrix && this.report && this.hasAudited) {
      matrix.innerHTML = this.report.robots.crawlers.map((c) => {
        const kind = !this.report.robots.present ? "unknown" : c.status;
        const labels = { blocked: this.t("crawlerBlocked"), allowed: this.t("crawlerAllowed"), default: this.t("crawlerDefault"), unknown: this.t("crawlerUnknown") };
        const colors = { blocked: "red", allowed: "green", default: "gray", unknown: "gray" };
        return `<article class="matrix-card matrix-${colors[kind]}">
          <span class="matrix-light" aria-hidden="true"></span>
          <div><strong>${escapeHtml(c.name)}</strong><span class="matrix-owner">${escapeHtml(c.owner)}</span></div>
          <span class="matrix-status">${escapeHtml(labels[kind])}</span>
        </article>`;
      }).join("");
    }
    const tbody = document.getElementById("crawler-tbody");
    if (!tbody || !this.report) return;
    tbody.innerHTML = this.report.robots.crawlers.map((c) => {
      const statusLabel =
        c.status === "allowed"
          ? this.t("crawlerAllowed")
          : c.status === "blocked"
            ? this.t("crawlerBlocked")
            : c.status === "default"
              ? this.t("crawlerDefault")
              : this.t("crawlerUnknown");
      const tone = c.status === "blocked" ? "fail" : c.status === "allowed" ? "pass" : "warn";
      return `
        <tr>
          <td class="mono">${escapeHtml(c.name)}</td>
          <td>${escapeHtml(c.owner)}</td>
          <td><span class="status-cell tone-${tone}">${escapeHtml(statusLabel)}</span></td>
          <td class="mono muted">${escapeHtml(c.matchedRule || "-")}</td>
        </tr>
      `;
    }).join("");
  }

  renderDisplayPreview() {
    const section = document.getElementById("display-preview-section");
    const target = document.getElementById("display-preview");
    if (!section || !target) return;
    section.hidden = !this.hasAudited;
    if (!this.hasAudited || !this.report) return;
    const p = buildDisplayPreview(this.report);
    const fallback = (value, key) => value ? escapeHtml(value) : `<span class="preview-missing">${escapeHtml(this.t(key))}</span>`;
    let domain = p.url;
    let breadcrumb = p.url;
    let imageUrl = "";
    try {
      const pageUrl = new URL(p.url);
      domain = pageUrl.hostname;
      breadcrumb = `${pageUrl.hostname}${pageUrl.pathname === "/" ? "" : ` › ${pageUrl.pathname.slice(1).split("/").filter(Boolean).join(" › ")}`}`;
      if (p.ogImage) {
        const image = new URL(p.ogImage, pageUrl);
        if (/^https?:$/.test(image.protocol) && !/\.(?:example|invalid|test)$/i.test(image.hostname)) imageUrl = image.href;
      }
    } catch { /* Keep source URL as fallback */ }
    const countBadge = (label, count, max, long) => `<span class="preview-count ${long ? "count-long" : "count-ok"}">${escapeHtml(label)} ${count}/${max} · ${escapeHtml(this.t(long ? "previewCountLong" : "previewCountOk"))}</span>`;
    target.innerHTML = `
      <article class="preview-card preview-serp">
        <div class="preview-card-top"><div><h3>${escapeHtml(this.t("previewSerp"))}</h3><span class="preview-overline">${escapeHtml(this.t("previewSearchSource"))}</span></div>
          <div class="preview-counts" aria-label="${escapeHtml(this.t("previewSearchSource"))}">
            ${countBadge(this.t("previewTitleCount"), p.titleLength, 60, p.titleLong)}
            ${countBadge(this.t("previewDescriptionCount"), p.descriptionLength, 160, p.descriptionLong)}
          </div>
        </div>
        <div class="serp-source"><span class="serp-avatar" aria-hidden="true">${escapeHtml(domain[0]?.toUpperCase() || "•")}</span><div><strong>${escapeHtml(domain)}</strong><span>${escapeHtml(breadcrumb)}</span></div></div>
        <div class="serp-title">${fallback(p.title, "previewMissingTitle")}</div>
        <p>${fallback(p.description, "previewMissingDescription")}</p>
      </article>
      <article class="preview-card preview-social">
        <div class="preview-card-top"><h3>${escapeHtml(this.t("previewSocial"))}</h3><span class="preview-overline">${escapeHtml(this.t("previewSocialChannel"))}</span></div>
        <div class="social-share-frame">
          <div class="social-image">${imageUrl ? `<img src="${escapeHtml(imageUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="social-placeholder" hidden>${escapeHtml(this.t("previewImageUnavailable"))}</span>` : `<span class="social-placeholder">${escapeHtml(this.t(p.ogImage ? "previewImageUnavailable" : "previewMissingOgImage"))}</span>`}</div>
          <div class="social-content"><strong>${fallback(p.ogTitle, "previewMissingOgTitle")}</strong><p>${fallback(p.ogDescription, "previewMissingOgDescription")}</p><small>${escapeHtml(domain)}</small></div>
        </div>
      </article>
      <article class="preview-card preview-ai">
        <div class="preview-card-top"><h3>${escapeHtml(this.t("previewAi"))}</h3><span class="ai-answer-badge">✦ ${escapeHtml(this.t("previewAiBadge"))}</span></div>
        <p class="preview-quote">${fallback(p.excerpt, "previewNoExcerpt")}</p>
        <div class="ai-card-footer"><small>${escapeHtml(this.t("previewSchema"))}: ${p.schema.length ? escapeHtml(p.schema.join(", ")) : "—"}</small><span class="ai-source-pill"><span class="ai-source-index">[1]</span>${escapeHtml(domain)}</span></div>
      </article>`;
    const image = target.querySelector(".social-image img");
    image?.addEventListener("error", () => {
      image.hidden = true;
      const warning = image.nextElementSibling;
      if (warning) warning.hidden = false;
    });
  }

  renderDownloadFixes() {
    const section = document.getElementById("download-fixes-section");
    const code = document.getElementById("download-fix-output");
    if (!section || !code) return;
    section.hidden = !this.hasAudited;
    if (!this.hasAudited || !this.report) return;
    const files = generateDownloadFiles(this.report);
    const downloadBtn = document.getElementById("download-fix-btn");
    const copyBtn = document.getElementById("copy-download-btn");
    if (downloadBtn) downloadBtn.disabled = !files;
    if (copyBtn) copyBtn.disabled = !files;
    document.querySelectorAll("[data-download-tab]").forEach((btn) => {
      const active = btn.dataset.downloadTab === this.activeDownloadTab;
      btn.setAttribute("aria-selected", String(active));
      btn.classList.toggle("active", active);
    });
    code.textContent = files?.[this.activeDownloadTab] || this.t("downloadInvalidUrl");
  }

  renderTopWins() {
    const list = document.getElementById("top-wins-list");
    if (!list || !this.report) return;
    const wins = getTopQuickWins(this.report, 3);
    if (!wins.length) {
      list.innerHTML = `<div class="top-wins-empty">${escapeHtml(this.t("topWinsAllDone"))}</div>`;
      return;
    }
    list.innerHTML = wins.map((w, idx) => {
      const name = this.lang === "zh" ? w.beginner.nameZh : w.beginner.nameEn;
      const metaphor = this.lang === "zh" ? w.beginner.metaphorZh : w.beginner.metaphorEn;
      const impact = this.lang === "zh" ? w.beginner.impactZh : w.beginner.impactEn;
      return `
        <article class="win-card">
          <div class="win-head">
            <span class="win-rank">${idx + 1}</span>
            <span class="win-gain">${escapeHtml(this.t("topWinsGainPrefix"))}${w.overallGain}${escapeHtml(this.t("topWinsGainSuffix"))}</span>
          </div>
          <h3>${escapeHtml(name)}</h3>
          <p class="win-metaphor">${escapeHtml(metaphor)}</p>
          <p class="win-impact"><strong>${escapeHtml(this.t("impactLabel"))}：</strong>${escapeHtml(impact)}</p>
        </article>
      `;
    }).join("");
  }

  renderFindings() {
    const list = document.getElementById("findings-list");
    if (!list || !this.report) return;

    document.querySelectorAll("[data-filter-btn]").forEach((btn) => {
      const active = btn.dataset.filterBtn === this.activeFilter;
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("active", active);
    });

    const filtered = this.report.findings.filter(
      (f) => this.activeFilter === "all" || f.status === this.activeFilter
    );
    const isBeginner = this.viewMode === "beginner";
    const dimLabel = {
      seo: isBeginner ? BEGINNER_DIMENSIONS.seo[this.lang] : this.t("dimSeo"),
      geo: isBeginner ? BEGINNER_DIMENSIONS.geo[this.lang] : this.t("dimGeo"),
      structured: isBeginner ? BEGINNER_DIMENSIONS.structured[this.lang] : this.t("dimStructured"),
      agentic: isBeginner ? BEGINNER_DIMENSIONS.agentic[this.lang] : this.t("dimAgentic")
    };
    const statusLabel = {
      pass: this.t("statusPass"),
      warn: this.t("statusWarn"),
      fail: this.t("statusFail")
    };

    list.innerHTML = filtered.map((f) => {
      if (isBeginner) {
        const meta = getBeginnerMeta(f.id);
        const name = this.lang === "zh" ? meta.nameZh : meta.nameEn;
        const metaphor = this.lang === "zh" ? meta.metaphorZh : meta.metaphorEn;
        const impact = this.lang === "zh" ? meta.impactZh : meta.impactEn;
        const detail = this.lang === "zh" ? f.detailZh : f.detailEn;
        return `
          <div class="finding-row finding-beginner tone-${f.status}">
            <div class="finding-status">
              <span class="status-cell tone-${f.status}">${escapeHtml(statusLabel[f.status])}</span>
            </div>
            <div class="finding-body">
              <div class="finding-head">
                <strong>${escapeHtml(name)}</strong>
                <span class="muted">${escapeHtml(dimLabel[f.dimension])}</span>
              </div>
              <p class="beginner-metaphor"><strong>${escapeHtml(this.t("metaphorLabel"))}：</strong>${escapeHtml(metaphor)}</p>
              ${f.status !== "pass" ? `<p class="beginner-impact"><strong>${escapeHtml(this.t("impactLabel"))}：</strong>${escapeHtml(impact)}</p>` : ""}
              <p class="beginner-status-note">${escapeHtml(detail)}</p>
              ${f.evidence ? `<div class="finding-evidence mono">${escapeHtml(f.evidence)}</div>` : ""}
            </div>
          </div>
        `;
      }
      return `
        <div class="finding-row tone-${f.status}">
          <div class="finding-status">
            <span class="status-cell tone-${f.status}">${escapeHtml(statusLabel[f.status])}</span>
          </div>
          <div class="finding-body">
            <div class="finding-head">
              <strong>${escapeHtml(this.lang === "zh" ? f.titleZh : f.titleEn)}</strong>
              <span class="muted">${escapeHtml(dimLabel[f.dimension])}</span>
            </div>
            <p>${escapeHtml(this.lang === "zh" ? f.detailZh : f.detailEn)}</p>
            ${f.evidence ? `<div class="finding-evidence mono">${escapeHtml(f.evidence)}</div>` : ""}
          </div>
        </div>
      `;
    }).join("");
  }

  renderFixPack() {
    const code = document.getElementById("fix-code-output");
    if (!code || !this.fixes) return;
    document.querySelectorAll("[data-fix-tab]").forEach((btn) => {
      const active = btn.dataset.fixTab === this.activeFixTab;
      btn.setAttribute("aria-selected", String(active));
      btn.classList.toggle("active", active);
    });
    code.textContent = this.fixes[this.activeFixTab] || "";

    const promptText = buildAiFixPrompt(this.report, this.fixes, this.lang);
    const promptEl = document.getElementById("ai-prompt-output");
    if (promptEl) promptEl.textContent = promptText;
    const promptProEl = document.getElementById("ai-prompt-pro-output");
    if (promptProEl) promptProEl.textContent = promptText;
  }

  renderLocalChat() {
    const log = document.getElementById("local-chat-log");
    if (!log) return;
    const msgs = this.localMessages.length
      ? this.localMessages
      : [{ role: "assistant", text: this.t("localWelcome") }];
    log.innerHTML = msgs.map((m) => `
      <div class="local-msg local-msg-${m.role}">
        <div class="local-msg-body">${m.role === "user" ? escapeHtml(m.text) : renderSimpleMarkdown(m.text)}</div>
      </div>
    `).join("");
    log.scrollTop = log.scrollHeight;
  }

  renderProviderGuide() {
    const wrap = document.getElementById("provider-guide-grid");
    if (!wrap) return;
    wrap.innerHTML = PROVIDER_PRESETS.map((p) => `
      <div class="provider-row">
        <div class="provider-info">
          <strong>${escapeHtml(p.name)}</strong>
          <span class="muted">${escapeHtml(this.lang === "zh" ? p.noteZh : p.noteEn)}</span>
        </div>
        <div class="provider-actions">
          <button type="button" class="btn-mini" data-copy-val="${escapeHtml(p.baseUrl)}">${escapeHtml(this.t("providerCopyUrl"))}</button>
          <button type="button" class="btn-mini" data-copy-val="${escapeHtml(p.model)}">${escapeHtml(this.t("providerCopyModel"))}</button>
        </div>
      </div>
    `).join("");

    wrap.querySelectorAll("[data-copy-val]").forEach((btn) => {
      btn.addEventListener("click", () => {
        void this.copyText(btn.dataset.copyVal, btn);
      });
    });
  }

  renderAll() {
    this.renderStaticText();
    this.renderInputMode();
    this.renderFetchNotice();
    this.renderScorecard();
    this.renderDisplayPreview();
    this.renderTopWins();
    const matrixSection = document.getElementById("crawler-matrix-section");
    if (matrixSection) matrixSection.hidden = !this.hasAudited;
    this.renderCrawlers();
    this.renderFindings();
    this.renderDownloadFixes();
    this.renderFixPack();
    this.renderLocalChat();
    this.renderProviderGuide();
  }

  init() {
    if (typeof document === "undefined") return;
    this.lang = resolveInitialLanguage();
    document.documentElement.lang = this.lang === "zh" ? "zh-CN" : "en";
    this.bindEvents();
    this.fillInputs(SAMPLES.xylzy);
    this.renderAll();
    const sharedTarget = readSharedTarget(window.location.search);
    if (sharedTarget) {
      const input = document.getElementById("url-input");
      if (input) input.value = sharedTarget;
      const focus = new URLSearchParams(window.location.search).get("focus");
      this.pendingFocus = focus === "crawler" || focus === "llms" ? focus : "";
      // The URL mode keeps the existing same-origin proxy and CORS fallback behavior.
      void this.runAuditFromUI();
    }
  }
}

export class App {
  static page = new SitePulsePage();
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  window.__sitepulse = App.page;
  App.page.init();
}

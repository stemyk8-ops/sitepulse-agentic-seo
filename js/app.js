import { I18N, resolveInitialLanguage, saveLanguagePreference } from "./i18n.js?v=20261230";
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

const LIQUID_RING_C = 2 * Math.PI * 54;  // 339.29
const ODO_CELL_H = 44;                   // Must match .odo-digit-cell height (36px bold font) in styles.css
const LIQUID_SCAN_MS = 1180;
const LIQUID_HOLD_MS = 500;
const CROSSFADE_MS = 260;

function extractDisplayHost(rawUrl) {
  const raw = String(rawUrl || "").trim();
  if (!raw) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return u.hostname || raw;
  } catch {
    return raw.replace(/^https?:\/\//i, "").split("/")[0] || raw;
  }
}

function computeRawBodyChars(rawHtml) {
  const html = String(rawHtml || "");
  if (!html) return 0;
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const body = bodyMatch ? bodyMatch[1] : html;
  const clean = body
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return [...clean].length;
}

function computeRingMetrics(report) {
  const overall = Math.max(0, Math.min(100, Math.round(report?.overall || 0)));
  const seo = Math.max(0, Math.min(100, Math.round(report?.scores?.seo || 0)));
  const geo = Math.max(0, Math.min(100, Math.round(report?.scores?.geo || 0)));
  const crawlers = report?.robots?.crawlers || [];
  const totalBots = crawlers.length || 7;
  const allowedCount = report?.robots?.present
    ? crawlers.filter((c) => c.status === "allowed" || c.status === "default").length
    : 0;
  const crawlerPct = totalBots ? Math.round((allowedCount / totalBots) * 100) : 0;
  return { overall, seo, geo, crawlerPct, allowedCount, totalBots };
}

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
    this.activeCodeTab = "llmsTxt";
    this.userPickedCodeTab = false;
    this.hasAudited = false;
    this.isAuditing = false;
    this.pendingFocus = "";
    this.version = 0;
    this.lastExport = null;
    this.report = null;
    this.fixes = null;
    this.rawHtmlChars = 0;
    this.localMessages = [];
    this.fetchNotice = null;
    this.listenersBound = false;
    this.scanRunId = 0;
    this.scanState = {
      active: false,
      targetHost: "",
      complete: false
    };
    this.copyTimers = new WeakMap();

    // Seed with real xylzy.top snapshot so even before DOM boot, site actions return grounded data.
    const seed = SAMPLES.xylzy;
    this.rawHtmlChars = computeRawBodyChars(seed.html);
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
    this.rawHtmlChars = computeRawBodyChars(sample.html);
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
    this.rawHtmlChars = computeRawBodyChars(html);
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
      this.activeCodeTab = "llmsTxt";
      this.userPickedCodeTab = true;
      this.renderFixPack();
    }
    const target = document.getElementById(focus === "crawler" ? "crawler-matrix-section" : "fixes-section");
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
    if (typeof args.expectedVersion === "number" && args.expectedVersion !== this.version) {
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
    return { ok: true, ...this.lastExport };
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
    if (!this.userPickedCodeTab) {
      this.activeCodeTab = this.viewMode === "beginner" ? "aiPrompt" : "llmsTxt";
    }
    if (typeof document !== "undefined") {
      this.renderAll();
    }
  }

  setInputMode(mode) {
    this.inputMode = mode === "html" ? "html" : "url";
    if (typeof document !== "undefined") {
      if (this.inputMode === "html") {
        const drawer = document.getElementById("manual-source-drawer");
        if (drawer) drawer.open = true;
      }
    }
  }

  prefersReducedMotion() {
    return typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  waitMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }

  shortGradeLabel(overall) {
    if (overall >= 85) return this.t("gradeShortExcellent");
    if (overall >= 70) return this.t("gradeShortGood");
    if (overall >= 50) return this.t("gradeShortWarn");
    return this.t("gradeShortPoor");
  }

  resetLiquidStageVisual(stage) {
    if (!stage) return;
    stage.classList.add("is-resetting");
    stage.classList.remove("is-checked", "is-crossfading-out", "is-faded");
    const arc = document.getElementById("liquid-ring-arc");
    if (arc) arc.style.strokeDashoffset = LIQUID_RING_C.toFixed(2);

    const hWrap = document.getElementById("odo-hundreds");
    const tensTrack = document.getElementById("odo-tens-track");
    const onesTrack = document.getElementById("odo-ones-track");
    if (hWrap) hWrap.hidden = true;
    if (tensTrack) tensTrack.style.transform = "translate3d(0, 0, 0)";
    if (onesTrack) onesTrack.style.transform = "translate3d(0, 0, 0)";

    const titleEl = document.getElementById("scan-stage-title");
    if (titleEl) titleEl.textContent = this.t("scanStageTitle");

    void stage.offsetWidth;
    stage.classList.remove("is-resetting");
  }

  applyLiquidRingTarget(scoreValue, { pending = false } = {}) {
    const score = Math.max(0, Math.min(100, Math.round(scoreValue || 0)));
    const arc = document.getElementById("liquid-ring-arc");
    if (arc) {
      arc.style.strokeDashoffset = (LIQUID_RING_C * (1 - score / 100)).toFixed(2);
    }
    if (pending) return;

    const hWrap = document.getElementById("odo-hundreds");
    const tensTrack = document.getElementById("odo-tens-track");
    const onesTrack = document.getElementById("odo-ones-track");
    if (score >= 100) {
      if (hWrap) hWrap.hidden = false;
      if (tensTrack) tensTrack.style.transform = "translate3d(0, 0, 0)";
      if (onesTrack) onesTrack.style.transform = `translate3d(0, -${10 * ODO_CELL_H}px, 0)`;
    } else {
      if (hWrap) hWrap.hidden = true;
      const tens = Math.floor(score / 10);
      const ones = score % 10;
      if (tensTrack) tensTrack.style.transform = `translate3d(0, -${tens * ODO_CELL_H}px, 0)`;
      if (onesTrack) onesTrack.style.transform = `translate3d(0, -${(10 + ones) * ODO_CELL_H}px, 0)`;
    }
  }

  syncChromeVisibility({ showReport = false, showScan = false } = {}) {
    const mainEl = document.getElementById("main-content");
    const heroHeader = document.getElementById("hero-header");
    const bento = document.getElementById("hero-bento-showcase");
    const topnav = document.getElementById("report-topnav");
    const landing = !showReport && !showScan;
    if (mainEl) mainEl.classList.toggle("is-landing", landing);
    if (heroHeader) heroHeader.hidden = !landing;
    if (bento) bento.hidden = !landing;
    if (topnav) topnav.hidden = !showReport;
  }

  async runScanStage(targetLabel, workFn) {
    const runId = ++this.scanRunId;
    this.isAuditing = true;
    this.scanState = {
      active: true,
      targetHost: extractDisplayHost(targetLabel),
      complete: false
    };

    const btn = document.getElementById("run-audit-btn");
    const manualBtn = document.getElementById("run-manual-audit-btn");
    const exportBtn = document.getElementById("export-score-card-btn");
    if (exportBtn) exportBtn.disabled = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = this.t("auditing");
    }
    if (manualBtn) manualBtn.disabled = true;

    this.fetchNotice = null;
    this.renderFetchNotice();

    const stageEl = document.getElementById("scan-stage");
    const reportArea = document.getElementById("audit-report-area");
    const hostEl = document.getElementById("scan-target-host");
    if (hostEl) hostEl.textContent = String(targetLabel || this.scanState.targetHost).trim();

    // Immediately show liquid scan card in host and hide stale report without blank gap
    this.syncChromeVisibility({ showReport: false, showScan: true });
    if (reportArea) {
      reportArea.hidden = true;
      reportArea.classList.remove("is-crossfading-in", "is-shown");
    }
    if (stageEl) {
      stageEl.hidden = false;
      this.resetLiquidStageVisual(stageEl);
    }

    let settled = false;
    let outcome = null;
    const workPromise = Promise.resolve()
      .then(workFn)
      .then((res) => {
        settled = true;
        outcome = res;
        return res;
      })
      .catch((err) => {
        settled = true;
        outcome = { ok: false, error: err };
        return outcome;
      });

    try {
      await this.nextFrame();
      if (runId !== this.scanRunId) return;

      if (!settled) {
        this.applyLiquidRingTarget(16, { pending: true });
        outcome = await workPromise;
      }
      if (runId !== this.scanRunId) return;

      if (!outcome || !outcome.ok) {
        this.scanState.active = false;
        if (stageEl) stageEl.hidden = true;
        if (outcome?.notice) {
          this.fetchNotice = outcome.notice;
          this.renderFetchNotice();
        }
        this.syncChromeVisibility({ showReport: this.hasAudited, showScan: false });
        if (this.hasAudited && reportArea) {
          reportArea.hidden = false;
          reportArea.classList.add("is-shown");
        }
        return;
      }

      // Sweep liquid ring and 2-digit odometer directly to real score over 1.15s (never 100% -> drop back)
      const finalScore = Math.max(0, Math.min(100, Math.round(outcome.report?.overall || 0)));
      await this.nextFrame();
      if (runId !== this.scanRunId) return;
      this.applyLiquidRingTarget(finalScore, { pending: false });

      await this.waitMs(LIQUID_SCAN_MS);
      if (runId !== this.scanRunId) return;

      // At 1.18s: fade/scale odometer out, draw Apple green checkmark (#30d158), update title to score + grade
      this.scanState.complete = true;
      const titleEl = document.getElementById("scan-stage-title");
      if (titleEl) {
        titleEl.textContent = this.t("scanDoneTitleTpl")
          .replace("{score}", String(finalScore))
          .replace("{grade}", this.shortGradeLabel(finalScore));
      }
      if (stageEl) stageEl.classList.add("is-checked");

      await this.waitMs(LIQUID_HOLD_MS);
      if (runId !== this.scanRunId) return;

      // Apply report state & render full report underneath while scan card sits in overlapping crossfade
      outcome.apply();
      this.scanState.active = false;

      if (stageEl) {
        stageEl.classList.add("is-crossfading-out");
      }

      this.renderAll({ keepScanOverlay: true });

      if (reportArea) {
        reportArea.hidden = false;
        reportArea.classList.remove("is-shown");
        reportArea.classList.add("is-crossfading-in");
      }

      await this.nextFrame();
      if (runId !== this.scanRunId) return;

      if (stageEl) stageEl.classList.add("is-faded");
      if (reportArea) reportArea.classList.add("is-shown");

      await this.waitMs(CROSSFADE_MS + 20);
      if (runId !== this.scanRunId) return;

      if (stageEl) {
        stageEl.hidden = true;
        stageEl.classList.remove("is-crossfading-out", "is-faded", "is-checked");
      }
      if (reportArea) {
        reportArea.classList.remove("is-crossfading-in");
      }
      this.focusEntryResult();
    } finally {
      if (runId === this.scanRunId) {
        this.isAuditing = false;
        this.pendingFocus = "";
        if (btn) {
          btn.disabled = false;
          btn.textContent = this.t("runAudit");
        }
        if (manualBtn) manualBtn.disabled = false;
        const exportBtnAfter = document.getElementById("export-score-card-btn");
        if (exportBtnAfter) exportBtnAfter.disabled = !this.report;
      }
    }
  }

  async runSampleWithStage(sampleId) {
    const sample = SAMPLES[sampleId];
    if (!sample) return;
    this.inputMode = "url";
    const urlInput = document.getElementById("url-input");
    if (urlInput) urlInput.value = sample.url;
    this.activeSampleId = sample.id;
    document.querySelectorAll("[data-sample-btn]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.sampleBtn === sample.id);
    });

    await this.runScanStage(sample.url, () => {
      const report = analyzeSite(sample);
      const fixes = generateFixBundle(report);
      const rawChars = computeRawBodyChars(sample.html);
      return {
        ok: true,
        report,
        apply: () => {
          this.activeSampleId = sample.id;
          this.hasAudited = true;
          this.fetchNotice = null;
          this.rawHtmlChars = rawChars;
          this.report = report;
          this.fixes = fixes;
          this.version += 1;
          this.fillInputs(sample);
        }
      };
    });
  }

  async requestAuditProxy(targetHref) {
    const endpoints = [
      `/api/audit-fetch?url=${encodeURIComponent(targetHref)}`,
      `/api/fetch?url=${encodeURIComponent(targetHref)}`
    ];
    for (let i = 0; i < endpoints.length; i++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 9500);
      try {
        const res = await fetch(endpoints[i], {
          signal: ctrl.signal,
          credentials: "same-origin"
        });
        if (res.status === 404 && i === 0) {
          continue;
        }
        return res;
      } finally {
        clearTimeout(timer);
      }
    }
    return null;
  }

  async runAuditFromUI({ forceMode = null } = {}) {
    const drawer = document.getElementById("manual-source-drawer");
    const effectiveMode = forceMode || (drawer?.open && this.inputMode === "html" ? "html" : "url");
    this.inputMode = effectiveMode;

    const urlVal = (document.getElementById("url-input")?.value || "").trim();
    const robotsManual = document.getElementById("robots-input")?.value || "";
    const llmsManual = document.getElementById("llms-input")?.value || "";
    const sitemapManual = document.getElementById("sitemap-input")?.value || "";
    const manifestManual = document.getElementById("manifest-input")?.value || "";

    if (effectiveMode === "html") {
      const htmlVal = (document.getElementById("html-input")?.value || "").trim();
      if (!htmlVal) {
        this.fetchNotice = {
          type: "warn",
          text: this.lang === "zh"
            ? "HTML 源码为空，请先粘贴完整网页 HTML 后再开始体检。"
            : "HTML source is empty. Paste page HTML markup before running an audit."
        };
        this.renderFetchNotice();
        document.getElementById("html-input")?.focus();
        return;
      }
      const targetUrl = urlVal || "https://custom-site.example/";
      await this.runScanStage(targetUrl, () => {
        const payload = {
          url: targetUrl,
          html: htmlVal,
          robotsTxt: robotsManual,
          llmsTxt: llmsManual,
          sitemapXml: sitemapManual,
          agentManifest: manifestManual
        };
        const report = analyzeSite(payload);
        const fixes = generateFixBundle(report);
        const rawChars = computeRawBodyChars(htmlVal);
        return {
          ok: true,
          report,
          apply: () => {
            this.activeSampleId = "custom";
            this.hasAudited = true;
            this.fetchNotice = null;
            this.rawHtmlChars = rawChars;
            this.report = report;
            this.fixes = fixes;
            this.version += 1;
            this.fillInputs(payload);
          }
        };
      });
      return;
    }

    let normalized = urlVal;
    if (!normalized) normalized = "https://xylzy.top/";
    if (!/^https?:\/\//i.test(normalized)) normalized = `https://${normalized}`;

    let parsedUrl;
    try {
      parsedUrl = new URL(normalized);
    } catch {
      this.fetchNotice = {
        type: "cors",
        text: this.lang === "zh" ? "网址格式不正确，请输入完整网址或展开手动粘贴源码。" : "Invalid URL format. Enter a full URL or expand manual paste mode."
      };
      this.renderFetchNotice();
      return;
    }

    await this.runScanStage(parsedUrl.href, async () => {
      let proxyResult = null;
      try {
        const proxyRes = await this.requestAuditProxy(parsedUrl.href);
        if (!proxyRes) {
          return { ok: false, notice: { type: "cors" } };
        }
        if (proxyRes.status === 429) {
          return { ok: false, notice: { type: "warn", text: this.t("proxyRateLimitNote") } };
        }
        if (proxyRes.status === 400 || proxyRes.status === 403) {
          const errBody = await proxyRes.json().catch(() => null);
          return {
            ok: false,
            notice: {
              type: "warn",
              text: errBody?.error ? `${this.t("proxyBlockedNote")} (${errBody.error})` : this.t("proxyBlockedNote")
            }
          };
        }
        const ct = proxyRes.headers.get("content-type") || "";
        if (proxyRes.ok && ct.includes("application/json")) {
          proxyResult = await proxyRes.json();
        } else {
          return { ok: false, notice: { type: "cors" } };
        }
      } catch {
        return { ok: false, notice: { type: "cors" } };
      }

      if (proxyResult && proxyResult.ok && proxyResult.html) {
        const robotsTxt = proxyResult.robotsTxt || robotsManual;
        const llmsTxt = proxyResult.llmsTxt || llmsManual;
        const sitemapXml = proxyResult.sitemapXml || sitemapManual;
        const agentManifest = proxyResult.agentManifest || manifestManual;
        const payload = {
          url: proxyResult.url || parsedUrl.href,
          html: proxyResult.html,
          robotsTxt,
          llmsTxt,
          sitemapXml,
          agentManifest
        };
        const report = analyzeSite(payload);
        const fixes = generateFixBundle(report);
        const rawChars = computeRawBodyChars(proxyResult.html);
        const foundCount = [robotsTxt, llmsTxt, sitemapXml, agentManifest].filter(Boolean).length;
        return {
          ok: true,
          report,
          apply: () => {
            this.activeSampleId = "custom";
            this.hasAudited = true;
            this.rawHtmlChars = rawChars;
            this.report = report;
            this.fixes = fixes;
            this.version += 1;
            this.fillInputs(payload);
            this.fetchNotice = {
              type: foundCount >= 3 ? "ok" : "warn",
              text: foundCount >= 3 ? this.t("proxyOkNote") : this.t("proxyPartialNote")
            };
          }
        };
      }

      return { ok: false, notice: { type: "cors" } };
    });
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
      const existingTimer = this.copyTimers.get(buttonEl);
      if (existingTimer) clearTimeout(existingTimer);
      if (!buttonEl.dataset.i18n && !buttonEl.dataset.copyOrigLabel) {
        buttonEl.dataset.copyOrigLabel = buttonEl.textContent.trim();
      }
      buttonEl.classList.remove("copied");
      void buttonEl.offsetWidth;
      buttonEl.textContent = this.t("copiedBtn");
      buttonEl.classList.add("copied");
      const timer = setTimeout(() => {
        buttonEl.classList.remove("copied");
        if (buttonEl.dataset.i18n) {
          buttonEl.textContent = this.t(buttonEl.dataset.i18n);
        } else if (buttonEl.dataset.copyOrigLabel) {
          buttonEl.textContent = buttonEl.dataset.copyOrigLabel;
        }
        this.copyTimers.delete(buttonEl);
      }, 1800);
      this.copyTimers.set(buttonEl, timer);
    }
  }

  getActiveCodePayload() {
    if (!this.report || !this.fixes) return { content: "", filename: "fix.txt", mime: "text/plain;charset=utf-8" };
    const dl = generateDownloadFiles(this.report);
    if (this.activeCodeTab === "llmsTxt") {
      return {
        content: dl?.llmsTxt || this.fixes.llmsTxt || "",
        filename: "llms.txt",
        mime: "text/plain;charset=utf-8"
      };
    }
    if (this.activeCodeTab === "robotsTxt") {
      return {
        content: dl?.robotsTxt || this.fixes.robotsTxt || "",
        filename: "robots.txt",
        mime: "text/plain;charset=utf-8"
      };
    }
    if (this.activeCodeTab === "jsonLd") {
      return {
        content: this.fixes.jsonLd || dl?.jsonLd || "",
        filename: "website-jsonld.html",
        mime: "text/html;charset=utf-8"
      };
    }
    return {
      content: buildAiFixPrompt(this.report, this.fixes, this.lang),
      filename: "moonlens-ai-fix-prompt.md",
      mime: "text/markdown;charset=utf-8"
    };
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

    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
      btn.addEventListener("click", () => this.setLanguage(btn.dataset.langBtn, { persist: true }));
    });

    document.querySelectorAll("[data-view-btn]").forEach((btn) => {
      btn.addEventListener("click", () => this.setViewMode(btn.dataset.viewBtn));
    });

    document.getElementById("jump-prompt-btn")?.addEventListener("click", () => {
      this.activeCodeTab = "aiPrompt";
      this.userPickedCodeTab = true;
      this.renderFixPack();
      const target = document.getElementById("fixes-section");
      if (target) target.scrollIntoView({ behavior: this.prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    });

    document.getElementById("url-input")?.addEventListener("input", () => {
      this.inputMode = "url";
    });
    document.getElementById("html-input")?.addEventListener("input", () => {
      this.inputMode = "html";
    });

    document.querySelectorAll("[data-sample-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        void this.runSampleWithStage(btn.dataset.sampleBtn);
      });
    });

    document.getElementById("hero-audit-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      void this.runAuditFromUI({ forceMode: "url" });
    });

    document.getElementById("run-manual-audit-btn")?.addEventListener("click", () => {
      void this.runAuditFromUI({ forceMode: "html" });
    });

    document.getElementById("copy-share-link-btn")?.addEventListener("click", (e) => {
      if (!this.hasAudited || !this.report) return;
      const link = buildShareLink(window.location.href, this.report.url);
      if (link) void this.copyText(link, e.currentTarget);
    });

    document.querySelectorAll("[data-filter-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.activeFilter = btn.dataset.filterBtn;
        this.renderFindings();
      });
    });

    document.querySelectorAll("[data-code-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.activeCodeTab = btn.dataset.codeTab;
        this.userPickedCodeTab = true;
        this.renderFixPack();
      });
    });

    document.getElementById("copy-fix-btn")?.addEventListener("click", (e) => {
      const { content } = this.getActiveCodePayload();
      if (content) void this.copyText(content, e.currentTarget);
    });

    document.getElementById("download-fix-btn")?.addEventListener("click", () => {
      const { content, filename, mime } = this.getActiveCodePayload();
      if (content) downloadTextFile(filename, content, mime);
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

    document.querySelectorAll("[data-local-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.localPrompt;
        this.askLocalAgent(this.t(key));
      });
    });

    document.getElementById("local-chat-form")?.addEventListener("submit", (e) => {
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

  renderStaticText({ keepScanOverlay = false } = {}) {
    const runtimeOpen = Boolean(document.getElementById("official-runtime-details")?.open);
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      if (el.classList.contains("copied")) return;
      if (el.id === "assistant-status" && runtimeOpen) return;
      if (el.id === "scan-stage-title" && this.scanState.complete) return;
      if (el.id === "run-audit-btn" && this.isAuditing) {
        el.textContent = this.t("auditing");
        return;
      }
      const key = el.dataset.i18n;
      el.textContent = this.t(key);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.setAttribute("placeholder", this.t(el.dataset.i18nPlaceholder));
    });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => {
      el.setAttribute("title", this.t(el.dataset.i18nTitle));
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
    const showReport = this.hasAudited && !this.scanState.active;
    this.syncChromeVisibility({ showReport, showScan: this.scanState.active || keepScanOverlay });
    const reportArea = document.getElementById("audit-report-area");
    if (reportArea && !keepScanOverlay) {
      reportArea.hidden = !showReport;
    }
    const banner = document.getElementById("beginner-banner");
    if (banner) banner.hidden = !showReport || !isBeginner;
    const topWinsSection = document.getElementById("top-wins-section");
    if (topWinsSection) topWinsSection.hidden = !isBeginner;
    const crawlerSub = document.getElementById("crawler-lead-beginner");
    if (crawlerSub) crawlerSub.hidden = !isBeginner;
    const findingsHeading = document.getElementById("findings-heading");
    if (findingsHeading) {
      findingsHeading.textContent = isBeginner ? this.t("findingsTitleBeginner") : this.t("findingsTitle");
    }
    document.querySelectorAll("[data-sample-btn]").forEach((btn) => {
      btn.classList.toggle("active", this.hasAudited && btn.dataset.sampleBtn === this.activeSampleId);
    });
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
        <p>${escapeHtml(this.fetchNotice.text || this.t("corsNoticeBody"))}</p>
        <button type="button" class="btn-inline" id="cors-switch-btn">${escapeHtml(this.t("corsSwitchBtn"))}</button>
      `;
      document.getElementById("cors-switch-btn")?.addEventListener("click", () => {
        this.setInputMode("html");
        this.fetchNotice = null;
        this.renderFetchNotice();
        document.getElementById("html-input")?.focus();
      });
    } else {
      box.innerHTML = `
        <p>${escapeHtml(this.fetchNotice.text)}</p>
        ${this.fetchNotice.type === "warn" ? `<button type="button" class="btn-inline" id="warn-switch-btn">${escapeHtml(this.t("corsSwitchBtn"))}</button>` : ""}
      `;
      document.getElementById("warn-switch-btn")?.addEventListener("click", () => {
        this.setInputMode("html");
        this.fetchNotice = null;
        this.renderFetchNotice();
        document.getElementById("html-input")?.focus();
      });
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
    const ringMetrics = computeRingMetrics(this.report);
    const rawChars = this.rawHtmlChars || this.report.extracted?.htmlLength || 0;
    const rawOk = rawChars >= 120;
    const rawShort = (rawOk ? this.t("rawHtmlMetricOk") : this.t("rawHtmlMetricLow")).replace("{n}", String(rawChars));
    const llmsMeta = this.report.hasLlmsTxt ? this.t("metaLlmsOk") : this.t("metaLlmsMiss");
    const jsonLdCount = this.report.extracted?.jsonLdValidCount || 0;
    const jsonLdMeta = jsonLdCount > 0
      ? this.t("metaJsonLdOk").replace("{n}", String(jsonLdCount))
      : this.t("metaJsonLdMiss");
    const crawlerMeta = this.t("metaCrawlerAllow")
      .replace("{a}", String(ringMetrics.allowedCount))
      .replace("{t}", String(ringMetrics.totalBots));

    const dims = [
      {
        key: "seo",
        label: isBeginner ? BEGINNER_DIMENSIONS.seo[this.lang] : this.t("dimSeo"),
        value: scores.seo,
        metaFull: `${this.t("rawHtmlLabel")}：${rawShort}`,
        metaShort: rawShort
      },
      {
        key: "geo",
        label: isBeginner ? BEGINNER_DIMENSIONS.geo[this.lang] : this.t("dimGeo"),
        value: scores.geo,
        metaFull: llmsMeta,
        metaShort: llmsMeta
      },
      {
        key: "structured",
        label: isBeginner ? BEGINNER_DIMENSIONS.structured[this.lang] : this.t("dimStructured"),
        value: scores.structured,
        metaFull: jsonLdMeta,
        metaShort: jsonLdMeta
      },
      {
        key: "agentic",
        label: isBeginner ? BEGINNER_DIMENSIONS.agentic[this.lang] : this.t("dimAgentic"),
        value: scores.agentic,
        metaFull: crawlerMeta,
        metaShort: crawlerMeta
      }
    ];

    const ringC = 2 * Math.PI * 46;
    const ringOffset = (ringC * (1 - Math.max(0, Math.min(100, overall)) / 100)).toFixed(2);
    const ringColor = tone === "pass" ? "#059669" : tone === "warn" ? "#d97706" : "#dc2626";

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
        <div class="score-ring-static tone-${tone}" aria-label="${overall} out of 100">
          <svg class="score-ring-svg" viewBox="0 0 112 112" width="112" height="112" aria-hidden="true">
            <circle cx="56" cy="56" r="46" fill="none" stroke="rgba(15, 23, 42, 0.09)" stroke-width="8"/>
            <circle cx="56" cy="56" r="46" fill="none" stroke="${ringColor}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${ringC.toFixed(2)}" stroke-dashoffset="${ringOffset}" transform="rotate(-90 56 56)"/>
          </svg>
          <div class="score-ring-inner">
            <span class="score-num">${overall}</span>
            <span class="score-max">${escapeHtml(this.t("scoreOutOf"))}</span>
          </div>
        </div>
      </div>
      <div class="dim-grid">
        ${dims.map((d) => {
          const dTone = d.value >= 80 ? "pass" : d.value >= 55 ? "warn" : "fail";
          const ratio = (Math.max(0, Math.min(100, d.value)) / 100).toFixed(4);
          return `
            <div class="dim-item">
              <div class="dim-head">
                <span class="dim-name">${escapeHtml(d.label)}</span>
                <span class="dim-score tone-${dTone}">${d.value}</span>
              </div>
              <div class="bar-track"><div class="bar-fill tone-${dTone}" style="transform:scaleX(${ratio})"></div></div>
              <div class="dim-meta">
                <span class="dim-meta-full">${escapeHtml(d.metaFull)}</span>
                <span class="dim-meta-short">${escapeHtml(d.metaShort)}</span>
              </div>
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
    const aiSparkSvg = `<svg class="ui-icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/></svg>`;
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
        <div class="preview-card-top"><h3>${escapeHtml(this.t("previewAi"))}</h3><span class="ai-answer-badge">${aiSparkSvg}<span>${escapeHtml(this.t("previewAiBadge"))}</span></span></div>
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
    document.querySelectorAll("[data-code-tab]").forEach((btn) => {
      const active = btn.dataset.codeTab === this.activeCodeTab;
      btn.setAttribute("aria-selected", String(active));
      btn.classList.toggle("active", active);
    });
    const payload = this.getActiveCodePayload();
    code.textContent = payload.content || "";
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
          <button type="button" class="btn-mini copy-morph-btn" data-copy-val="${escapeHtml(p.baseUrl)}">${escapeHtml(this.t("providerCopyUrl"))}</button>
          <button type="button" class="btn-mini copy-morph-btn" data-copy-val="${escapeHtml(p.model)}">${escapeHtml(this.t("providerCopyModel"))}</button>
        </div>
      </div>
    `).join("");

    wrap.querySelectorAll("[data-copy-val]").forEach((btn) => {
      btn.addEventListener("click", () => {
        void this.copyText(btn.dataset.copyVal, btn);
      });
    });
  }

  renderAll(opts = {}) {
    this.renderStaticText(opts);
    this.renderFetchNotice();
    this.renderScorecard();
    this.renderDisplayPreview();
    this.renderTopWins();
    const matrixSection = document.getElementById("crawler-matrix-section");
    if (matrixSection) matrixSection.hidden = !this.hasAudited;
    this.renderCrawlers();
    this.renderFindings();
    this.renderFixPack();
    this.renderLocalChat();
    this.renderProviderGuide();
  }

  init() {
    if (typeof document === "undefined") return;
    this.lang = resolveInitialLanguage();
    this.activeSampleId = "";
    this.hasAudited = false;
    document.documentElement.lang = this.lang === "zh" ? "zh-CN" : "en";
    this.bindEvents();
    this.renderAll();
    const sharedTarget = readSharedTarget(window.location.search);
    if (sharedTarget) {
      const input = document.getElementById("url-input");
      if (input) input.value = sharedTarget;
      const focus = new URLSearchParams(window.location.search).get("focus");
      this.pendingFocus = focus === "crawler" || focus === "llms" ? focus : "";
      void this.runAuditFromUI({ forceMode: "url" });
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

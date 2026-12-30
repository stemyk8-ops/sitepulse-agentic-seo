export const I18N = {
  zh: {
    crumbParent: "小月亮百宝箱",
    crumbCurrent: "SEO 体检",
    brand: "小月亮 SEO 体检",
    brandShort: "小月亮 SEO",
    brandSub: "小月亮百宝箱 · 免费网站 SEO & AI 收录诊断",
    navAudit: "体检工作台",
    navFixes: "修复代码包",
    navAgent: "Agent 对话",
    heroTitle: "小月亮 SEO 体检",
    heroLead: "免费网站 SEO 与 AI 收录（GEO）诊断 · 本地规则秒级打分并生成一键修复方案",
    modeUrl: "网址 URL 检测",
    modeHtml: "粘贴源码 HTML",
    urlLabel: "目标网站网址",
    urlPlaceholder: "输入网站网址，例如 https://xylzy.top",
    urlHint: "优先通过服务端 SSRF 安全代理 /api/audit-fetch 并发获取目标页 HTML 与协议文件；若目标站拦截或本地调试，可直接在此粘贴源码进行离线体检。",
    manualDrawerToggle: "跨域或本地调试？展开手动粘贴源码",
    runManualAudit: "使用粘贴源码开始体检",
    bentoCrawlerTitle: "7 大 AI 爬虫红绿灯",
    bentoCrawlerSub: "按 robots.txt 精准判定放行与误拦",
    bentoHtmlTitle: "无 JS 原始 HTML 对比",
    bentoHtmlSub: "直观排查爬虫首抓是否拿到完整正文",
    bentoSsrLabel: "SSR 直出正文",
    bentoSsrVal: "正常 · 1420字",
    bentoSpaLabel: "空壳 SPA 源码",
    bentoSpaVal: "偏少 · 42字",
    bentoCodeTitle: "llms.txt 与 JSON-LD 生成",
    bentoCodeSub: "开箱即用的结构化与 AI 索引补丁",
    proxyOkNote: "已通过安全代理 /api/audit-fetch 抓回目标站原始 HTML 与协议文件。",
    proxyPartialNote: "已通过安全代理 /api/audit-fetch 抓回目标页原始 HTML（部分可选协议文件缺失，已按实况打分）。",
    proxyRateLimitNote: "请求过于频繁（单 IP 每分钟上限 15 次），请稍后再试或切换 HTML 粘贴模式。",
    proxyBlockedNote: "安全策略已拦截该地址（仅允许公开 http/https 域名，禁止访问本机或内网 IP）。",
    htmlLabel: "网页 HTML 源码",
    htmlPlaceholder: "粘贴完整 HTML（含 <head> 和 <body>）...",
    extraToggle: "补充 robots.txt / llms.txt / sitemap.xml / agent-manifest.json（可选）",
    robotsLabel: "robots.txt 内容",
    llmsLabel: "llms.txt 内容",
    sitemapLabel: "sitemap.xml 内容或地址",
    manifestLabel: "agent-manifest.json 内容（Agentic Web 描述文件）",
    runAudit: "开始智能体检",
    auditing: "正在体检…",
    samplesTitle: "试试示例：",
    sampleXylzy: "体验 xylzy.top",
    sampleXylzyDesc: "国内效率工具站，AI 爬虫与 llms.txt 友好，缺 OG / JSON-LD / Agent 清单",
    sampleExport: "外贸站示例",
    sampleExportDesc: "CNC 精密零件出口站，基础 SEO 扎实，缺 llms.txt 且拦截部分 AI 爬虫",
    sampleMissing: "典型问题站",
    sampleMissingDesc: "典型 SPA 落地页，缺失描述、H1、Alt、结构化数据与 AI 协议文件",
    scanStageTitle: "正在进行智能体检…",
    scanDoneTitleTpl: "综合得分 {score} · {grade}",
    gradeShortExcellent: "优秀",
    gradeShortGood: "良好",
    gradeShortWarn: "偏弱",
    gradeShortPoor: "高风险",
    scanStageBadge: "本地确定性规则引擎",
    scanRingCaption: "深度诊断中",
    scanRingDone: "体检完成",
    scanScoreLabel: "综合健康分",
    scanRingSeo: "基础 SEO",
    scanRingGeo: "AI 可发现性",
    scanRingCrawler: "AI 爬虫放行",
    scanStageNote: "正在汇总 17 项确定性 SEO 与 AI 检索信号…",
    scanStageReady: "扫描完成，正在切换诊断报告…",
    rawHtmlMetricOk: "正常 · {n}字",
    rawHtmlMetricLow: "偏少 · {n}字",
    rawHtmlLabel: "无 JS 正文",
    metaLlmsOk: "llms.txt 已配置",
    metaLlmsMiss: "缺失 llms.txt",
    metaJsonLdOk: "JSON-LD {n} 段",
    metaJsonLdMiss: "缺失 JSON-LD",
    metaCrawlerAllow: "AI 爬虫 {a}/{t} 放行",
    tabAiPrompt: "AI 提示词",
    corsNoticeTitle: "目标站点限制浏览器跨域读取",
    corsNoticeBody: "受浏览器 CORS 安全策略限制，纯前端无法直接拉取该站源码。请在新标签页打开目标站，按 Ctrl+U 复制源码，点下方按钮切换到 HTML 模式粘贴检测，绝不报错卡死。",
    corsSwitchBtn: "一键切换到 HTML 粘贴模式",
    fetchPartialNote: "已抓取部分公开资源；缺失项可在下方补充面板手动粘贴以获得更准结果。",
    fetchOkNote: "已成功抓取目标站公开 HTML 与辅助协议文件。",
    scoreOverall: "综合健康分",
    scoreOutOf: "/ 100",
    gradeExcellent: "优秀，可直接冲刺 GEO",
    gradeGood: "良好，仍有明显增分空间",
    gradeWarn: "偏弱，建议优先补齐关键项",
    gradePoor: "高风险，基础收录与 AI 可见性受损",
    dimSeo: "基础 SEO",
    dimGeo: "AI 引擎 GEO",
    dimStructured: "结构化数据与语义",
    dimAgentic: "Agentic Web 规范",
    statusPass: "通过",
    statusWarn: "待优化",
    statusFail: "缺失",
    crawlerTitle: "AI 爬虫红绿灯放行矩阵",
    crawlerScope: "仅表示当前被测 URL 的 robots.txt 文本匹配；未提供文件时无法判断，并不等于爬虫实际抓取或索引。",
    crawlerDetails: "查看匹配规则明细",
    previewTitle: "搜索与 AI 展示预览",
    previewNote: "仅按抓取内容模拟，实际搜索摘要、社交封面和 AI 引用不受本站控制。",
    previewSerp: "谷歌搜索结果模拟",
    previewSearchSource: "搜索展示模拟",
    previewTitleCount: "标题",
    previewDescriptionCount: "描述",
    previewCountOk: "字数正常",
    previewCountLong: "可能截断",
    previewMissingTitle: "网页未设置标题",
    previewMissingDescription: "网页未设置简介",
    previewSocialChannel: "微信 / 社交转发",
    previewMissingOgImage: "未设置社交封面，转发易掉点击",
    previewMissingOgTitle: "未设置转发标题",
    previewMissingOgDescription: "未设置转发简介",
    previewAiBadge: "AI 回答引用 · 模拟",
    previewNoExcerpt: "页面可读内容不足，暂无法模拟摘录",
    previewSource: "来源",
    shareReportHint: "分享当前检测网址；打开链接会重新体检，不是固定报告快照。",
    shareReportBtn: "复制分享链接",
    scoreCardBtn: "导出体检分数卡",
    scoreCardExporting: "正在生成 PNG...",
    scoreCardDone: "已开始下载体检分数卡 PNG",
    scoreCardError: "分数卡导出失败，请重试或更换浏览器",
    previewSocial: "社交转发卡片",
    previewAi: "AI 摘录模拟",
    previewMissing: "未抓到对应字段",
    previewImageUnavailable: "封面无法加载，请检查图片地址",
    previewTitleLong: "标题超过 60 字符，可能被截断（非硬性限制）",
    previewDescriptionLong: "描述超过 160 字符，可能被截断（非硬性限制）",
    previewSchema: "JSON-LD 类型",
    downloadFixTitle: "一键生成修复文件",
    downloadFixNote: "来自本次抓取；robots.txt 保留原有规则。下载后先人工核对再部署，llms.txt 并非 Google 收录要求。",
    downloadBtn: "下载文件",
    downloadInvalidUrl: "网址无效，请先填写公开的 HTTP(S) 地址。",

    crawlerColBot: "爬虫名称",
    crawlerColOwner: "所属平台",
    crawlerColStatus: "robots.txt 状态",
    crawlerColRule: "命中规则",
    crawlerAllowed: "允许抓取",
    crawlerBlocked: "已拦截",
    crawlerDefault: "默认允许",
    crawlerUnknown: "未提供 robots.txt",
    findingsTitle: "四维诊断明细",
    filterAll: "全部",
    filterFail: "缺失",
    filterWarn: "待优化",
    filterPass: "通过",
    fixTitle: "一键修复代码包",
    fixLead: "依据当前体检结果自动生成，可直接复制上线或导出完整 Markdown 诊断报告。",
    tabHead: "<head> Meta 标签",
    tabJsonld: "JSON-LD 结构化",
    tabRobots: "robots.txt",
    tabLlms: "llms.txt",
    copyBtn: "复制代码",
    copiedBtn: "✓ 已复制",
    copyAllBtn: "复制全部代码包",
    exportMdBtn: "导出 Markdown 报告",
    agentTitle: "内置 Agent 智能对话区",
    agentLead: "无需 API Key 即可用本地确定性规则问答；填入 Otari / OpenAI / DeepSeek Key 后可启用下方官方规范多 Agent 深度优化。",
    localChatHeading: "免 Key 即刻体验（本地规则引擎）",
    localChatPlaceholder: "例如：帮我重写更适合谷歌 SEO 的标题和描述",
    localChatSend: "发送",
    localChatReset: "清空对话",
    promptTitleDesc: "帮我重写更适合谷歌 SEO 的标题和描述",
    promptLlms: "帮我生成这个站的 llms.txt",
    promptCrawlers: "哪些 AI 爬虫被拦截或受限了？",
    promptPriority: "按优先级给我前 5 条修复清单",
    promptAgentic: "怎么让我的站符合 Agentic Web 规范？",
    officialRuntimeHeading: "官方规范多 Agent 运行时（BYOK 可选）",
    officialRuntimeBadge: "按需加载 · cognizant-ai-labs/agentic-web",
    officialRuntimeExpand: "点击展开并加载",
    officialRuntimeNote: "基于 cognizant-ai-labs/agentic-web 官方 browser runtime（支持 Mozilla Otari / OpenAI / DeepSeek / OpenRouter）。你的对话和当前体检数据仅发送到你在下方设置中自选的模型接口；导出文件前会弹出浏览器确认框。",
    assistantIdleStatus: "已启用延迟加载，展开后才会初始化官方多 Agent 运行时。",
    providerGuideTitle: "API Key 快速配置参考（粘贴到下方 AI model settings）",
    providerCopyUrl: "复制 Base URL",
    providerCopyModel: "复制模型名",
    footerSpec: "遵循 Worldwide Agentic Web MVP Profile 0.3",
    footerFiles: "公开规范文件：",
    footerAuthor: "作者：晏柯 · MoonLens SEO",
    noAuditYet: "请先运行一次体检或点击上方演示样本。",
    localWelcome: "你好！我是小月亮 SEO 体检本地规则助手（无需 API Key）。我已经读取了当前体检结果，你可以直接点上方快捷问题，或输入你的 SEO / GEO / llms.txt 优化需求。",
    viewBeginner: "小白模式",
    viewBeginnerShort: "小白",
    viewPro: "专业模式",
    viewProShort: "专业",
    beginnerBannerTitle: "大白话体检模式已开启",
    beginnerBannerDesc: "已自动把所有专业术语翻译成生活比喻，告诉你「不改会怎样」，并帮你生成丢给 AI 编程助手就能自动修好的提示词。",
    topWinsTitle: "最优先修的 3 件事（快速提分清单）",
    topWinsLead: "按预计能涨多少分从高到低排好，不用全懂，照着改这 3 项最划算。",
    topWinsAllDone: "太棒了！所有核心检查项都已经达标，暂无急需修复的问题。",
    topWinsGainPrefix: "预计 +",
    topWinsGainSuffix: " 分",
    topWinsActionBtn: "去复制 AI 修复提示词",
    metaphorLabel: "打个比方",
    impactLabel: "不改会怎样",
    crawlerLeadBeginner: "这是当前页面的「门卫名单」：绿灯为规则显式允许，红灯为拦截，灰灯为未显式声明（默认可访问）；未获取 robots.txt 时仅标未知。" ,
    promptBoxTitle: "一键复制给 AI 编程助手的修复提示词",
    promptBoxLead: "不会写代码？点一下复制，直接粘贴给 Cursor / TRAE / Bolt / Ant / ChatGPT，它就会照着帮你把网站一次修好。",
    promptCopyBtn: "复制修复提示词",
    promptCopiedBtn: "✓ 已复制",
    promptSummaryPro: "展开大白话 AI 修复提示词（给 Cursor / TRAE / Bolt / Ant）",
    findingsTitleBeginner: "大白话体检明细（全部检查项）"
  },
  en: {
    crumbParent: "Moonlight Toolbox",
    crumbCurrent: "MoonLens SEO",
    brand: "MoonLens SEO",
    brandShort: "MoonLens",
    brandSub: "Free Website SEO & AI GEO Audit",
    navAudit: "Audit Workbench",
    navFixes: "Fix Code Pack",
    navAgent: "Agent Chat",
    heroTitle: "MoonLens SEO",
    heroLead: "Free Website SEO & AI GEO Audit · Instant deterministic scoring with copy-ready fixes",
    modeUrl: "Audit by URL",
    modeHtml: "Paste HTML Source",
    urlLabel: "Target website URL",
    urlPlaceholder: "Enter website URL, e.g. https://xylzy.top",
    urlHint: "Uses server-side SSRF-safe /api/audit-fetch first for raw HTML & protocol files. If WAF-blocked or debugging locally, expand to paste source code below.",
    manualDrawerToggle: "CORS blocked or local debugging? Expand to paste source manually",
    runManualAudit: "Audit Pasted Source",
    bentoCrawlerTitle: "7 AI Crawler Traffic Lights",
    bentoCrawlerSub: "Exact robots.txt rule matching per bot",
    bentoHtmlTitle: "Zero-JS Raw HTML Check",
    bentoHtmlSub: "Verify what crawlers read before JS runs",
    bentoSsrLabel: "SSR Raw Content",
    bentoSsrVal: "OK · 1420 chars",
    bentoSpaLabel: "Empty CSR Shell",
    bentoSpaVal: "Low · 42 chars",
    bentoCodeTitle: "llms.txt & JSON-LD Patch",
    bentoCodeSub: "Copy-ready structured & AI index files",
    proxyOkNote: "Fetched raw HTML and protocol files via SSRF-safe /api/audit-fetch.",
    proxyPartialNote: "Fetched raw HTML via /api/audit-fetch (some optional protocol files were missing and scored accordingly).",
    proxyRateLimitNote: "Rate limit reached (15 requests/min per IP). Wait a moment or switch to HTML paste mode.",
    proxyBlockedNote: "Blocked by safety rules (only public http/https domains are allowed; localhost and private IPs are blocked).",
    htmlLabel: "Page HTML source",
    htmlPlaceholder: "Paste full HTML (including <head> and <body>)...",
    extraToggle: "Add robots.txt / llms.txt / sitemap.xml / agent-manifest.json (optional)",
    robotsLabel: "robots.txt content",
    llmsLabel: "llms.txt content",
    sitemapLabel: "sitemap.xml content or URL",
    manifestLabel: "agent-manifest.json content (Agentic Web descriptor)",
    runAudit: "Run Audit",
    auditing: "Auditing…",
    samplesTitle: "Try a sample:",
    sampleXylzy: "Try xylzy.top",
    sampleXylzyDesc: "Chinese utility toolbox with strong AI crawler & llms.txt setup; lacks OG, JSON-LD, and agent manifest",
    sampleExport: "B2B Export Sample",
    sampleExportDesc: "CNC precision export site with solid SEO; missing llms.txt and blocks selected AI bots",
    sampleMissing: "Missing-SEO Sample",
    sampleMissingDesc: "Typical SPA landing page missing description, H1, alt text, JSON-LD, and AI files",
    scanStageTitle: "Running Smart Audit…",
    scanDoneTitleTpl: "Overall Score {score} · {grade}",
    gradeShortExcellent: "Excellent",
    gradeShortGood: "Good",
    gradeShortWarn: "Needs Work",
    gradeShortPoor: "High Risk",
    scanStageBadge: "Local Deterministic Engine",
    scanRingCaption: "Scanning",
    scanRingDone: "Audit Complete",
    scanScoreLabel: "Health Score",
    scanRingSeo: "Basic SEO",
    scanRingGeo: "AI Discoverability",
    scanRingCrawler: "AI Crawler Allow",
    scanStageNote: "Computing 17 deterministic SEO & AI retrieval signals…",
    scanStageReady: "Scan complete, opening report…",
    rawHtmlMetricOk: "OK · {n} chars",
    rawHtmlMetricLow: "Low · {n} chars",
    rawHtmlLabel: "Raw HTML",
    metaLlmsOk: "llms.txt ready",
    metaLlmsMiss: "Missing llms.txt",
    metaJsonLdOk: "{n} JSON-LD",
    metaJsonLdMiss: "Missing JSON-LD",
    metaCrawlerAllow: "{a}/{t} AI bots open",
    tabAiPrompt: "AI Prompt",
    corsNoticeTitle: "Target origin blocked browser CORS read",
    corsNoticeBody: "Browser CORS policy prevented direct fetching. Open the site in a new tab, copy source via Ctrl+U, and click below to paste HTML directly without errors.",
    corsSwitchBtn: "Switch to HTML Paste Mode",
    fetchPartialNote: "Fetched partial public files. You can paste missing artifacts below for a complete score.",
    fetchOkNote: "Successfully fetched public HTML and supporting protocol files.",
    scoreOverall: "Overall Health Score",
    scoreOutOf: "/ 100",
    gradeExcellent: "Excellent and GEO-ready",
    gradeGood: "Good with clear upside",
    gradeWarn: "Needs work on key signals",
    gradePoor: "High risk to indexing & AI visibility",
    dimSeo: "Basic SEO",
    dimGeo: "AI GEO Readiness",
    dimStructured: "Structured Data & Semantics",
    dimAgentic: "Agentic Web Conformance",
    statusPass: "Pass",
    statusWarn: "Warn",
    statusFail: "Fail",
    crawlerTitle: "AI Crawler Traffic-Light Matrix",
    crawlerScope: "Robots.txt text match for the audited URL only. Missing robots.txt cannot be assessed; this does not prove crawling or indexing.",
    crawlerDetails: "View matched rules",
    previewTitle: "Search & AI Appearance Preview",
    previewNote: "Simulation from fetched content only. Search snippets, social images and AI citations may differ.",
    previewSerp: "Google-style search result",
    previewSearchSource: "Search appearance mockup",
    previewTitleCount: "Title",
    previewDescriptionCount: "Description",
    previewCountOk: "Length OK",
    previewCountLong: "May truncate",
    previewMissingTitle: "No page title set",
    previewMissingDescription: "No page description set",
    previewSocialChannel: "WeChat / social share",
    previewMissingOgImage: "No social cover set; shares may get fewer clicks",
    previewMissingOgTitle: "No share title set",
    previewMissingOgDescription: "No share description set",
    previewAiBadge: "AI answer citation · mockup",
    previewNoExcerpt: "Not enough readable content to simulate an excerpt",
    previewSource: "Source",
    shareReportHint: "Shares the current site URL. Opening the link reruns the audit; it is not a saved report snapshot.",
    shareReportBtn: "Copy share link",
    scoreCardBtn: "Save Score Card",
    scoreCardExporting: "Generating PNG...",
    scoreCardDone: "Score card PNG download started",
    scoreCardError: "Failed to export score card. Please try again.",
    previewSocial: "Social share card",
    previewAi: "AI excerpt simulation",
    previewMissing: "Field not found",
    previewImageUnavailable: "Image could not load; check the URL",
    previewTitleLong: "Title over 60 characters; may be truncated (not a fixed limit)",
    previewDescriptionLong: "Description over 160 characters; may be truncated (not a fixed limit)",
    previewSchema: "JSON-LD types",
    downloadFixTitle: "Generate Fix Files",
    downloadFixNote: "Based on this audit; existing robots.txt rules are preserved. Review before deploying. llms.txt is not a Google indexing requirement.",
    downloadBtn: "Download File",
    downloadInvalidUrl: "Invalid URL. Provide a public HTTP(S) URL first.",

    crawlerColBot: "Crawler",
    crawlerColOwner: "Platform",
    crawlerColStatus: "robots.txt Status",
    crawlerColRule: "Matched Rule",
    crawlerAllowed: "Allowed",
    crawlerBlocked: "Blocked",
    crawlerDefault: "Allowed by default",
    crawlerUnknown: "No robots.txt provided",
    findingsTitle: "Diagnostic Findings",
    filterAll: "All",
    filterFail: "Fail",
    filterWarn: "Warn",
    filterPass: "Pass",
    fixTitle: "Copy-Ready Fix Code Pack",
    fixLead: "Generated directly from the current audit report. Copy any file or export a complete Markdown diagnostic report.",
    tabHead: "<head> Meta Tags",
    tabJsonld: "JSON-LD Schema",
    tabRobots: "robots.txt",
    tabLlms: "llms.txt",
    copyBtn: "Copy Code",
    copiedBtn: "✓ Copied",
    copyAllBtn: "Copy All Fixes",
    exportMdBtn: "Export Markdown Report",
    agentTitle: "Built-In Agent Assistant",
    agentLead: "Chat immediately with zero API key using deterministic local rules, or plug in an Otari / OpenAI / DeepSeek key in the official runtime below.",
    localChatHeading: "Instant Mode (Zero API Key)",
    localChatPlaceholder: "e.g. Rewrite a stronger Google SEO title and meta description",
    localChatSend: "Send",
    localChatReset: "Clear Chat",
    promptTitleDesc: "Rewrite a stronger Google SEO title and meta description",
    promptLlms: "Generate a complete llms.txt for this site",
    promptCrawlers: "Which AI crawlers are blocked or restricted?",
    promptPriority: "Give me the top 5 priority fixes",
    promptAgentic: "How do I make this site Agentic Web compliant?",
    officialRuntimeHeading: "Official Multi-Agent Runtime (Optional BYOK)",
    officialRuntimeBadge: "Lazy-loaded · cognizant-ai-labs/agentic-web",
    officialRuntimeExpand: "Click to expand & load",
    officialRuntimeNote: "Powered by the official cognizant-ai-labs/agentic-web browser runtime (Mozilla Otari, OpenAI, DeepSeek, OpenRouter). Messages and audit data go only to the provider you configure below. File export asks for confirmation first.",
    assistantIdleStatus: "Lazy-loaded on demand. Expand this panel to initialize the official multi-agent runtime.",
    providerGuideTitle: "Quick API Key Setup (paste into AI model settings below)",
    providerCopyUrl: "Copy Base URL",
    providerCopyModel: "Copy Model",
    footerSpec: "Conforms to Worldwide Agentic Web MVP Profile 0.3",
    footerFiles: "Public spec files:",
    footerAuthor: "Author: Yan Ke · MoonLens SEO",
    noAuditYet: "Run an audit or pick a demo sample above to begin.",
    localWelcome: "Hi! I am the zero-key MoonLens SEO local rule assistant. I have read the current audit snapshot. Pick a quick prompt above or ask about SEO, GEO, AI crawlers, JSON-LD, or llms.txt.",
    viewBeginner: "Beginner Mode",
    viewBeginnerShort: "Basic",
    viewPro: "Pro Mode",
    viewProShort: "Pro",
    beginnerBannerTitle: "Plain-English Beginner Mode is ON",
    beginnerBannerDesc: "Every technical term is translated into everyday metaphors with clear impact notes and a ready-to-paste prompt for AI coding assistants.",
    topWinsTitle: "Top 3 Things to Fix First (Quick Wins)",
    topWinsLead: "Sorted by estimated score gain from highest to lowest so you know exactly where to start.",
    topWinsAllDone: "Awesome! Every core check is already passing with no urgent fixes needed.",
    topWinsGainPrefix: "Est. +",
    topWinsGainSuffix: " pts",
    topWinsActionBtn: "Go to AI Fix Prompt",
    metaphorLabel: "In plain terms",
    impactLabel: "If left unfixed",
    crawlerLeadBeginner: "For this page: green means explicitly allowed, red means blocked, gray means no matching rule (allowed by default); missing robots.txt is unknown.",
    promptBoxTitle: "One-Click Prompt for AI Coding Assistants",
    promptBoxLead: "No coding needed. Copy and paste this straight into Cursor, TRAE, Bolt, Ant, or ChatGPT to auto-fix your site.",
    promptCopyBtn: "Copy AI Fix Prompt",
    promptCopiedBtn: "✓ Copied",
    promptSummaryPro: "Show plain-English AI fix prompt (for Cursor / TRAE / Bolt / Ant)",
    findingsTitleBeginner: "Plain-English Diagnostic Details"
  }
};

export const LANG_STORAGE_KEY = "sitepulse_lang";

export function normalizeLanguage(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (normalized === "zh" || normalized === "en") return normalized;
  return null;
}

export function getSavedLanguage(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  if (!storage || typeof storage.getItem !== "function") return null;
  try {
    return normalizeLanguage(storage.getItem(LANG_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveLanguagePreference(lang, storage = typeof localStorage !== "undefined" ? localStorage : null) {
  const normalized = normalizeLanguage(lang);
  if (!normalized || !storage || typeof storage.setItem !== "function") return false;
  try {
    storage.setItem(LANG_STORAGE_KEY, normalized);
    return true;
  } catch {
    return false;
  }
}

export function resolveInitialLanguage({
  search = typeof location !== "undefined" ? location.search : "",
  storage = typeof localStorage !== "undefined" ? localStorage : null,
  navigatorLanguage = typeof navigator !== "undefined" ? navigator.language : ""
} = {}) {
  // Priority: URL ?lang=en/?lang=zh > saved localStorage > navigator.language (zh* -> zh, else en)
  try {
    const queryLang = normalizeLanguage(new URLSearchParams(search).get("lang"));
    if (queryLang) return queryLang;
  } catch {
    // Ignore malformed query strings and fall through.
  }

  const savedLang = getSavedLanguage(storage);
  if (savedLang) return savedLang;

  const navLang = String(navigatorLanguage ?? "").trim().toLowerCase();
  return navLang.startsWith("zh") ? "zh" : "en";
}

export const ENTRY_FAQ = {
  llms: {
    zh: {
      title: "常见问题（FAQ）",
      items: [
        {
          q: "什么是 llms.txt，它有什么作用？",
          a: "llms.txt 是一种社区提出的纯文本 Markdown 索引文件，用简洁的标题、简介和核心链接向大语言模型（LLM）与 AI 助手概括网站内容，方便 AI 更快理解站点结构并引用关键页面。注意它并非 Google 搜索收录的强制要求。"
        },
        {
          q: "llms.txt 应该放在网站根目录哪里？",
          a: "应放在网站根目录下，确保可通过 https://你的域名/llms.txt 直接访问，并建议返回 text/plain; charset=utf-8。如果是子目录项目，通常只对域名根目录下的 /llms.txt 进行自动发现。"
        },
        {
          q: "llms.txt 和 robots.txt 有什么区别？",
          a: "robots.txt 负责“准入控制”，告诉搜索和 AI 爬虫哪些路径允许或禁止抓取；llms.txt 负责“内容导航”，用 Markdown 介绍网站定位与重点页面链接。两者互补，llms.txt 不能替代 robots.txt 或 sitemap.xml。"
        },
        {
          q: "如何免费在线生成和校验 llms.txt？",
          a: "在本页输入完整网站网址并点击“生成并预览 llms.txt”，系统会跳转主工作台抓取公开 HTML（无法抓取时可改用粘贴 HTML 模式），按真实标题、简介与导航链接生成可预览、复制和下载的 llms.txt。部署前请人工核对链接，上线后也可再次体检校验是否能正常访问与被识别。"
        }
      ]
    },
    en: {
      title: "Frequently Asked Questions (FAQ)",
      items: [
        {
          q: "What is llms.txt and what does it do?",
          a: "llms.txt is a community-proposed plain-text Markdown index that summarizes a site's title, description, and key links so LLMs and AI assistants can understand your structure and cite important pages more easily. It is not a Google indexing requirement."
        },
        {
          q: "Where should llms.txt be placed on a website?",
          a: "Place it at the root of your domain so it is directly reachable at https://yourdomain.com/llms.txt, ideally served as text/plain; charset=utf-8. Automated tools and AI assistants normally look for /llms.txt at the domain root."
        },
        {
          q: "What is the difference between llms.txt and robots.txt?",
          a: "robots.txt handles access control by telling search and AI crawlers which paths they may or may not crawl. llms.txt serves as a content guide in Markdown highlighting your site overview and priority links. They complement each other, and llms.txt does not replace robots.txt or sitemap.xml."
        },
        {
          q: "How can I generate and validate llms.txt online for free?",
          a: "Enter your full website URL on this page and click \"Generate and preview llms.txt\". The workbench fetches your public HTML (or lets you paste HTML if fetching is blocked) and builds a copyable, downloadable llms.txt from your real title, description, and navigation links. Review the links before deploying to your root, then rerun the audit to verify it is detected."
        }
      ]
    }
  },
  crawler: {
    zh: {
      title: "常见问题（FAQ）",
      items: [
        {
          q: "如何检查网站有没有误拦 GPTBot、ClaudeBot、DeepSeek、豆包等 AI 爬虫？",
          a: "在本页输入被测网页网址，即可根据该站 robots.txt 规则生成红绿灯结果：当前工具会自动匹配 Googlebot、Bingbot、GPTBot、ClaudeBot、PerplexityBot、Bytespider（字节/豆包）和 OAI-SearchBot 七类常见爬虫；如果站点单独针对 DeepSeek 等其他 User-agent 写了规则，也可展开“查看匹配规则明细”或在主工作台粘贴完整 robots.txt 人工核对。"
        },
        {
          q: "robots.txt 怎么配置才能放行 AI 搜索引擎？",
          a: "在网站根目录的 robots.txt 中，为需要放行的搜索与 AI 检索爬虫添加 User-agent 和 Allow: / 规则（例如 Googlebot、Bingbot、OAI-SearchBot、PerplexityBot 等），并确保没有被 User-agent: * 下的全局 Disallow: / 误拦。同时检查服务器防火墙、CDN 或 WAF 是否拦截了合法爬虫请求。"
        },
        {
          q: "阻止 AI 训练爬虫会影响 AI 搜索引用吗？",
          a: "取决于你拦截的是哪类爬虫。部分平台将“模型训练爬虫”与“搜索引用爬虫”分开（例如 OpenAI 区分了用于训练的 GPTBot 和用于搜索引用的 OAI-SearchBot），只拦截训练爬虫通常不一定阻断搜索引用；但如果直接拦截搜索引用爬虫或用通配符禁止全站抓取，则会明显影响 AI 搜索收录与引用。"
        },
        {
          q: "修改 robots.txt 后多久生效？",
          a: "robots.txt 生效时间取决于各类爬虫重新抓取该文件的频率与服务器缓存策略。以 Googlebot 为例，通常在几小时到 24 小时内重新读取并应用新规则（也可在 Google Search Console 中请求重新抓取），而其他搜索与 AI 爬虫的更新周期各不相同。"
        }
      ]
    },
    en: {
      title: "Frequently Asked Questions (FAQ)",
      items: [
        {
          q: "How can I check if my site accidentally blocks AI crawlers like GPTBot, ClaudeBot, DeepSeek, or Doubao?",
          a: "Enter the page URL above to inspect its robots.txt rules with traffic lights. This tool matches seven common crawlers automatically: Googlebot, Bingbot, GPTBot, ClaudeBot, PerplexityBot, Bytespider (ByteDance/Doubao), and OAI-SearchBot. If you also declare rules for other User-agents such as DeepSeek, review your full robots.txt in the workbench to confirm nothing is blocked unintentionally."
        },
        {
          q: "How should I configure robots.txt to allow AI search engines?",
          a: "In your root robots.txt, add User-agent blocks with Allow: / for the search and AI retrieval bots you want to allow (such as Googlebot, Bingbot, OAI-SearchBot, and PerplexityBot), and make sure no broad Disallow: / under User-agent: * overrides them. Also verify that your firewall, CDN, or WAF is not blocking legitimate crawler requests."
        },
        {
          q: "Does blocking AI training crawlers hurt AI search citations?",
          a: "It depends on which bots you block. Some platforms separate model training crawlers from search retrieval crawlers (for example, OpenAI distinguishes GPTBot for training from OAI-SearchBot for search citations), so blocking only training bots does not necessarily block citations. However, blocking search crawlers directly or disallowing all bots will reduce visibility and citations in AI search."
        },
        {
          q: "How long does it take for robots.txt changes to take effect?",
          a: "Changes take effect once each crawler refetches your robots.txt file, which depends on crawl frequency and caching headers. Major crawlers like Googlebot typically pick up updates within a few hours to 24 hours (you can also request a refresh in Google Search Console), while other search and AI bots update on their own schedules."
        }
      ]
    }
  }
};

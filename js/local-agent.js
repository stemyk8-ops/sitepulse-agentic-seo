// Zero-key deterministic local rule agent. Responds strictly from the live audit report and fix bundle.

export function answerLocally(question, report, fixes, lang = "zh") {
  const q = String(question || "").trim().toLowerCase();
  const isZh = lang === "zh" || /[\u4e00-\u9fff]/.test(q);

  if (!report) {
    return isZh
      ? "当前还没有体检数据，请先点击上方样本或输入 HTML/URL 运行一次体检。"
      : "No audit data is loaded yet. Run an audit or choose a demo sample first.";
  }

  const priorityFixes = report.findings
    .filter((f) => f.status !== "pass")
    .sort((a, b) => (a.status === "fail" ? -1 : 1) - (b.status === "fail" ? -1 : 1) || b.weight - a.weight)
    .slice(0, 5);

  // Intent: Title & Meta description rewrite
  if (/title|meta|description|标题|描述|重写|rewrite/.test(q)) {
    return isZh
      ? [
          `已根据 **${report.url}** 的真实提取信息生成优化版标题与描述：`,
          ``,
          `**推荐 Title**（${fixes.suggestedTitle.length} 字符）：`,
          `\`${fixes.suggestedTitle}\``,
          ``,
          `**推荐 Meta Description**（${fixes.suggestedDescription.length} 字符）：`,
          `\`${fixes.suggestedDescription}\``,
          ``,
          `原站标题：\`${report.extracted.title || "缺失"}\``,
          `提示：如需结合行业转化词和竞品话术深度改写，可在下方官方运行时填入 Otari / OpenAI / DeepSeek Key。`
        ].join("\n")
      : [
          `Optimized title and description grounded in **${report.url}**:`,
          ``,
          `**Suggested Title** (${fixes.suggestedTitle.length} chars):`,
          `\`${fixes.suggestedTitle}\``,
          ``,
          `**Suggested Meta Description** (${fixes.suggestedDescription.length} chars):`,
          `\`${fixes.suggestedDescription}\``,
          ``,
          `Original title: \`${report.extracted.title || "missing"}\``,
          `Tip: Add an Otari, OpenAI, or DeepSeek key in the official runtime below for deeper keyword-targeted rewrites.`
        ].join("\n");
  }

  // Intent: llms.txt
  if (/llms\.txt|llms|ai 索引/.test(q)) {
    return isZh
      ? [
          `已为 **${report.url}** 生成可直接部署到站点根目录的 \`llms.txt\`：`,
          ``,
          "```markdown",
          fixes.llmsTxt,
          "```",
          ``,
          `部署建议：放到 \`/llms.txt\` 并确保 HTTP 200 且 \`text/plain; charset=utf-8\` 返回。`
        ].join("\n")
      : [
          `Here is a copy-ready \`llms.txt\` for **${report.url}**:`,
          ``,
          "```markdown",
          fixes.llmsTxt,
          "```",
          ``,
          `Deploy at \`/llms.txt\` returning HTTP 200 with \`text/plain; charset=utf-8\`.`
        ].join("\n");
  }

  // Intent: robots.txt / AI crawlers
  if (/robot|crawler|爬虫|拦截|gptbot|claudebot|perplexity|bytespider|googlebot|bingbot/.test(q)) {
    const blocked = report.robots.crawlers.filter((c) => c.status === "blocked");
    const allowed = report.robots.crawlers.filter((c) => c.status === "allowed" || c.status === "default");
    if (isZh) {
      return [
        `**${report.url}** 的 AI 爬虫检测结果（允许 ${allowed.length}/6，拦截 ${blocked.length}/6）：`,
        ``,
        ...report.robots.crawlers.map((c) => `- **${c.name}**（${c.owner}）：${c.status === "blocked" ? "已拦截" : c.status === "unknown" ? "未提供 robots.txt" : "允许抓取"}${c.matchedRule ? ` · \`${c.matchedRule}\`` : ""}`),
        report.robots.wellKnownBlocked ? `\n注意：检测到 \`Disallow: /.well-known/\`，建议放行以便 Agent 发现文件正常加载。` : ``,
        ``,
        `修复版 robots.txt 已在上方「修复代码包」生成，可直接复制覆盖。`
      ].join("\n");
    }
    return [
      `AI crawler rules for **${report.url}** (${allowed.length}/6 allowed, ${blocked.length}/6 blocked):`,
      ``,
      ...report.robots.crawlers.map((c) => `- **${c.name}** (${c.owner}): ${c.status}${c.matchedRule ? ` (${c.matchedRule})` : ""}`),
      report.robots.wellKnownBlocked ? `\nNote: \`Disallow: /.well-known/\` is active and may block agent discovery files.` : ``,
      ``,
      `A clean AI-friendly robots.txt is ready in the Fix Code Pack above.`
    ].join("\n");
  }

  // Intent: JSON-LD / schema
  if (/json-ld|jsonld|schema|结构化/.test(q)) {
    return isZh
      ? [
          `已为 **${report.url}** 生成包含 \`WebSite\`、\`Organization\` 与 \`FAQPage\` 的 JSON-LD 模板：`,
          ``,
          "```html",
          fixes.jsonLd,
          "```",
          ``,
          `当前页面已检测有效 JSON-LD：${report.extracted.jsonLdValidCount} 段。`
        ].join("\n")
      : [
          `Generated a JSON-LD template (\`WebSite\`, \`Organization\`, \`FAQPage\`) for **${report.url}**:`,
          ``,
          "```html",
          fixes.jsonLd,
          "```",
          ``,
          `Valid JSON-LD blocks currently detected: ${report.extracted.jsonLdValidCount}.`
        ].join("\n");
  }

  // Intent: Agentic Web conformance
  if (/agentic|manifest|network\.json|规范|智能体/.test(q)) {
    return isZh
      ? [
          `**${report.url}** 当前 Agentic Web 规范评分：**${report.scores.agentic} / 100**`,
          ``,
          `要通过 Worldwide Agentic Web MVP Profile 0.3 初审，需要补齐 3 个公开静态文件：`,
          `1. \`agent-manifest.json\`（含 \`networks\`、\`front_man\`、\`hocon\`、\`llm_router\` 与 CORS \`Access-Control-Allow-Origin: *\`）`,
          `2. \`<network>.network.json\`（Neuro SAN 数据型多智能体图）`,
          `3. \`links.json\`（默认节点链接表）及页面挂载的浏览器运行时 \`#agent-app\``,
          ``,
          `参考本项目根目录已部署的 \`agent-manifest.json\` 与 \`sitepulse_seo.network.json\`，可直接复用。`
        ].join("\n")
      : [
          `Agentic Web conformance score for **${report.url}**: **${report.scores.agentic} / 100**`,
          ``,
          `To pass Worldwide Agentic Web MVP Profile 0.3, publish these public CORS-enabled files:`,
          `1. \`agent-manifest.json\` (with \`networks\`, \`front_man\`, \`hocon\`, and \`llm_router\`)`,
          `2. \`<network>.network.json\` (data-only Neuro SAN agent graph serialized as JSON)`,
          `3. \`links.json\` plus a browser runtime mounted inside \`#agent-app\``,
          ``,
          `You can inspect this project's own \`agent-manifest.json\` and \`sitepulse_seo.network.json\` as a working reference.`
        ].join("\n");
  }

  // Default: prioritized summary of current report
  if (isZh) {
    return [
      `**${report.url}** 当前综合健康分：**${report.overall} / 100**`,
      `（基础 SEO ${report.scores.seo} · AI GEO ${report.scores.geo} · 结构化数据 ${report.scores.structured} · Agentic Web ${report.scores.agentic}）`,
      ``,
      priorityFixes.length ? `**优先修复清单（前 ${priorityFixes.length} 项）：**` : `全部检查项均已通过！`,
      ...priorityFixes.map((f, i) => `${i + 1}. [${f.status === "fail" ? "缺失" : "待优化"}] **${f.titleZh}**：${f.detailZh}`),
      ``,
      `你可以继续问我「重写标题和描述」「生成 llms.txt」「哪些 AI 爬虫被拦截」或「生成 JSON-LD」。`
    ].join("\n");
  }
  return [
    `**${report.url}** overall health score: **${report.overall} / 100**`,
    `(Basic SEO ${report.scores.seo}, AI GEO ${report.scores.geo}, Structured Data ${report.scores.structured}, Agentic Web ${report.scores.agentic})`,
    ``,
    priorityFixes.length ? `**Top ${priorityFixes.length} priority fixes:**` : `Every check passed!`,
    ...priorityFixes.map((f, i) => `${i + 1}. [${f.status.toUpperCase()}] **${f.titleEn}**: ${f.detailEn}`),
    ``,
    `Ask me to "rewrite title and description", "generate llms.txt", "check AI crawlers", or "generate JSON-LD".`
  ].join("\n");
}

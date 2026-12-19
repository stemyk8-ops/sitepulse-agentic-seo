// Plain-language explanations (ZH / EN), Top-3 quick-win ranker, and AI coding assistant fix prompt generator.
// Keeps technical scoring untouched while translating jargon for non-technical website builders.

const DIMENSION_WEIGHTS = {
  seo: 0.3,
  geo: 0.3,
  structured: 0.2,
  agentic: 0.2
};

const DIMENSION_MAX_RAW = {
  seo: 100,
  geo: 100,
  structured: 100,
  agentic: 100
};

export const BEGINNER_DIMENSIONS = {
  seo: {
    zh: "基础门面（搜得到）",
    en: "Search Basics (Be Found)"
  },
  geo: {
    zh: "AI 推荐度（大模型能不能搜到并引用你）",
    en: "AI Visibility (Can AI find and cite your site?)"
  },
  structured: {
    zh: "内容清晰度（看得懂）",
    en: "Content Clarity (Be Understood)"
  },
  agentic: {
    zh: "AI 接待能力（AI 助手能不能直接对接你的网站）",
    en: "AI Integration (Can an assistant connect to your site?)"
  }
};

export const BEGINNER_FINDINGS = {
  "seo.title": {
    nameZh: "网站门牌号（Title）",
    metaphorZh: "就像实体店门口最醒目的店名牌子，决定谷歌、百度和聊天机器人第一眼怎么称呼你。",
    impactZh: "不改的话，别人搜到你的网址时可能只看到「首页」两个字，根本不知道你是干嘛的，直接划走。",
    nameEn: "Shopfront Name Sign (Title)",
    metaphorEn: "Like the big name sign above a shop door; it is the first thing Google and AI read to know who you are.",
    impactEn: "Without it, search results may show a generic label like 'Home' and visitors will scroll right past."
  },
  "seo.description": {
    nameZh: "门面招牌简介（Meta Description）",
    metaphorZh: "就像店门口贴的一句话宣传语，告诉路人「我们卖什么、为什么选我们」。",
    impactZh: "不改的话，搜索引擎会随便抓一段网页文字当简介，显得杂乱不专业，点击率大幅下降。",
    nameEn: "Storefront One-Liner (Meta Description)",
    metaphorEn: "Like the short pitch on a shop window telling passersby what you offer and why it is worth a visit.",
    impactEn: "Without it, search engines grab random text snippets, which looks messy and lowers clicks."
  },
  "seo.h1": {
    nameZh: "首页大标题（H1）",
    metaphorZh: "就像一篇文章只能有一个正标题，让访客和机器人 1 秒抓到这一页的核心主题。",
    impactZh: "没有或有好几个大标题，搜索引擎会犯迷糊「这页到底想讲什么」，影响收录排名。",
    nameEn: "Main Page Headline (H1)",
    metaphorEn: "Like a newspaper front-page headline; there should be exactly one so readers and bots know the topic right away.",
    impactEn: "Missing or duplicate headlines confuse search engines about what your page is really about."
  },
  "seo.canonical": {
    nameZh: "正版防撞车标签（Canonical）",
    metaphorZh: "就像给主网址贴上「这是正版原件」的贴纸，防止带参数的分享链接抢走流量。",
    impactZh: "不改的话，搜索引擎会把同一个页面的多个链接当成抄袭重复页面，分散原本属于你的排名权重。",
    nameEn: "Official Original Tag (Canonical)",
    metaphorEn: "Like stamping 'official original' on your main link so tracking links do not split your credit.",
    impactEn: "Without it, search engines may treat duplicate link versions separately and weaken your ranking."
  },
  "seo.og": {
    nameZh: "微信与社交转发名片（OG 卡片）",
    metaphorZh: "就像你把网站发到微信、X 或 Discord 时自动弹出的「封面图 + 标题 + 简介」小卡片。",
    impactZh: "不改的话，别人转发你的网站只会显示一串干巴巴的网址，点开率低很多。",
    nameEn: "Social Share Card (Open Graph)",
    metaphorEn: "Like a preview postcard with cover image, title, and summary whenever someone shares your link.",
    impactEn: "Without it, shared links look like bare URLs and get far fewer clicks in chats and feeds."
  },
  "seo.alt": {
    nameZh: "图片文字说明书（Alt 描述）",
    metaphorZh: "机器人和视障读者「看不见」图片，Alt 就是写在图片背后的一句人话说明。",
    impactZh: "不改的话，你的产品图和演示图不会被图片搜索收录，AI 也少了很多理解你业务的机会。",
    nameEn: "Image Caption for Bots (Alt Text)",
    metaphorEn: "Bots and screen readers cannot see pictures; alt text is the short plain caption that explains each image.",
    impactEn: "Without it, your images miss image search traffic and AI loses useful context about your product."
  },
  "seo.basics": {
    nameZh: "手机阅读适配与语言标识",
    metaphorZh: "就像告诉浏览器「这页是中文/英文」以及「用手机打开时自动排好版」。",
    impactZh: "不改的话，手机用户打开页面可能字小得要双指放大，搜索引擎也会直接扣分降权。",
    nameEn: "Mobile Fit & Language Label",
    metaphorEn: "Tells browsers what language your site uses and to scale nicely on phone screens.",
    impactEn: "Without it, text looks tiny on phones and search engines penalize the mobile experience."
  },
  "geo.robots": {
    nameZh: "网站门卫名单（robots.txt）",
    metaphorZh: "就像小区门口的保安登记本，明确写着放不放谷歌、ChatGPT、Claude、Perplexity、豆包等机器人进门。",
    impactZh: "如果一不小心写了全拦截（Disallow: /），搜索和 AI 引擎根本进不来，客户永远搜不到你。",
    nameEn: "Site Gatekeeper List (robots.txt)",
    metaphorEn: "Like a lobby guest list telling Google, ChatGPT, Claude, Perplexity, and Bytespider bots whether they may come in.",
    impactEn: "Blocking bots by mistake makes your site invisible to search engines and AI answers."
  },
  "geo.sitemap": {
    nameZh: "网站导览地图（sitemap.xml）",
    metaphorZh: "就像商场门口的楼层指示图，把你网站里所有重要页面的网址一次列给机器人看。",
    impactZh: "没有它，搜索引擎只能靠瞎逛找页面，新上线的内容和深层页面非常容易漏抓。",
    nameEn: "Site Directory Map (sitemap.xml)",
    metaphorEn: "Like a mall floor map listing all your important pages so bots find them without guessing.",
    impactEn: "Without it, search engines may miss new or deeper pages and leave them unindexed."
  },
  "geo.llms": {
    nameZh: "给 AI 看的自我介绍卡（llms.txt）",
    metaphorZh: "就像递给 ChatGPT / DeepSeek / Perplexity 的一页精简名片，直接用大白话说清你做什么、核心页面在哪。",
    impactZh: "不放这张卡，AI 只能靠猜网页内容来回答用户，容易说错你的产品价格、功能或漏掉推荐你。",
    nameEn: "AI Intro Card (llms.txt)",
    metaphorEn: "Like a one-page cheat sheet handed to AI engines explaining what your site does and where key pages live.",
    impactEn: "Without it, AI has to guess your core facts, risking inaccurate answers or skipping your site."
  },
  "geo.wellknown": {
    nameZh: "开放发现窗口（/.well-known/）",
    metaphorZh: "就像商店门口专门给快递员和合作助手留的「标准取件窗口」，不要被门卫锁死。",
    impactZh: "如果 robots.txt 把它屏蔽了，外部 AI 工具和自动检测程序可能找不到你的公开协议文件。",
    nameEn: "Open Discovery Window (/.well-known/)",
    metaphorEn: "Like a standard pickup window at your door where automated tools look for public site files.",
    impactEn: "If blocked by robots.txt, external AI tools may fail to discover your public metadata."
  },
  "str.jsonld": {
    nameZh: "给机器看的身份证（JSON-LD）",
    metaphorZh: "就像把网站名、LOGO、常见问题按官方表格格式写给机器看，不用机器自己猜半天。",
    impactZh: "没有这张身份证，搜索结果难以展示丰富的问答和品牌卡片，AI 引用你的可信度也更低。",
    nameEn: "Machine ID Card (JSON-LD)",
    metaphorEn: "Like a neat official ID form telling machines your brand name, URL, logo, and FAQs with zero guesswork.",
    impactEn: "Without it, search engines miss rich result cards and AI engines have less structured trust."
  },
  "str.landmarks": {
    nameZh: "网页房间分区标牌（语义标签）",
    metaphorZh: "就像给房子贴上「玄关（header）、导航（nav）、客厅正文（main）、页脚（footer）」标牌。",
    impactZh: "全用空白盒子 div 堆起来的话，AI 和读屏软件分不清哪块是正经内容、哪块是导航按钮。",
    nameEn: "Room Signposts (Semantic Landmarks)",
    metaphorEn: "Like labeling header, navigation, main content, and footer instead of using unlabeled empty boxes.",
    impactEn: "Div-only pages make it harder for AI and accessibility tools to separate real content from chrome."
  },
  "str.headings": {
    nameZh: "目录大纲顺序（标题层级）",
    metaphorZh: "就像写书要按「第一章 → 1.1 → 1.1.1」排目录，别从大标题直接跳到四级小标题。",
    impactZh: "层级跳来跳去会让机器提取重点摘要时断层，影响文章在 AI 回答里的引用质量。",
    nameEn: "Outline Order (Heading Hierarchy)",
    metaphorEn: "Like numbering a book cleanly (H1 then H2 then H3) instead of jumping straight from chapter title to footnote.",
    impactEn: "Skipping heading levels confuses bots trying to summarize your sections accurately."
  },
  "ag.manifest": {
    nameZh: "AI 助手接待前台清单（agent-manifest.json）",
    metaphorZh: "就像在前台放一本公开服务手册，告诉全网其他 AI 助手「我们这儿有哪些智能体可以对接」。",
    impactZh: "没有这本手册，你的网站只是传统静态网页，无法参加 Open Agentic Web 生态互通，也过不了官方初审。",
    nameEn: "AI Reception Directory (agent-manifest.json)",
    metaphorEn: "Like a public lobby brochure telling other AI assistants which agents your website offers.",
    impactEn: "Without it, external AI agents cannot connect with your site or pass Open Agentic Web checks."
  },
  "ag.discovery": {
    nameZh: "门口接待指引牌（Agent 发现链接）",
    metaphorZh: "就像在网站大门 head 里挂一块牌子：「AI 助手手册放在 agent-manifest.json」。",
    impactZh: "没有这块指引牌，外部 AI 助手路过时不知道往哪找你的接待清单，对接效率低或直接漏掉。",
    nameEn: "Lobby Signpost (agent-manifest link)",
    metaphorEn: "A single line in your page head pointing visiting AI agents straight to your manifest file.",
    impactEn: "Without it, visiting AI tools have to guess where your agent manifest is located."
  },
  "ag.runtime": {
    nameZh: "在线 AI 接待员与读屏提示（运行时与 ARIA）",
    metaphorZh: "就像在网页里配一位值班助手，同时给按钮和区域贴好清晰标签，让人和 AI 都能顺畅操作。",
    impactZh: "缺失的话，访客和外部助手只能靠硬猜按钮功能，无法在浏览器内直接完成智能对话与协作。",
    nameEn: "Live AI Concierge & Labels (Runtime & ARIA)",
    metaphorEn: "An embedded assistant ready inside the page paired with clear labels so both humans and AI can act smoothly.",
    impactEn: "Without it, visitors and AI agents cannot collaborate directly inside your browser page."
  }
};

export function getBeginnerMeta(findingId) {
  return BEGINNER_FINDINGS[findingId] || {
    nameZh: findingId,
    metaphorZh: "影响网站被搜索引擎和 AI 理解的关键基础项。",
    impactZh: "建议按下方说明补齐，提升收录与 AI 可见性。",
    nameEn: findingId,
    metaphorEn: "Key website health signal used by search engines and AI.",
    impactEn: "Address this item to improve indexing and AI visibility."
  };
}

/**
 * Compute the top 3 highest-impact quick wins sorted strictly by recoverable overall score gain.
 */
export function getTopQuickWins(report, count = 3) {
  if (!report || !Array.isArray(report.findings)) return [];
  const candidates = report.findings
    .filter((f) => f.status !== "pass")
    .map((f) => {
      const missingRaw = Math.max(0, (f.weight || 0) - (f.points || 0));
      const dimWeight = DIMENSION_WEIGHTS[f.dimension] ?? 0.25;
      const dimMax = DIMENSION_MAX_RAW[f.dimension] ?? 100;
      const overallGain = Math.max(1, Math.round((missingRaw / dimMax) * 100 * dimWeight));
      return {
        ...f,
        missingRaw,
        overallGain,
        beginner: getBeginnerMeta(f.id)
      };
    })
    .sort((a, b) => {
      if (b.overallGain !== a.overallGain) return b.overallGain - a.overallGain;
      if (a.status !== b.status) return a.status === "fail" ? -1 : 1;
      return b.missingRaw - a.missingRaw;
    });

  return candidates.slice(0, count);
}

/**
 * Generate a plain-language, copy-ready prompt for Cursor / TRAE / Bolt / Ant / ChatGPT.
 */
export function buildAiFixPrompt(report, fixes, lang = "zh") {
  if (!report || !fixes) return "";
  const isZh = lang === "zh";
  const topFixes = getTopQuickWins(report, 5);
  const blockedBots = report.robots.crawlers
    .filter((c) => c.status === "blocked")
    .map((c) => c.name);

  if (isZh) {
    const issueLines = topFixes.length
      ? topFixes.map((f, i) => `${i + 1}. 【${f.beginner.nameZh}】（预计可提分 +${f.overallGain}）：${f.beginner.impactZh}`)
      : ["当前核心项基本已达标，请帮我核对并保持以下配置文件为最新状态。"];

    const extraBotLine = blockedBots.length
      ? `- 注意：当前 robots.txt 拦截了 ${blockedBots.join("、")}，请帮我改成允许这些主流 AI 爬虫访问。`
      : `- 确保 robots.txt 继续放行 Googlebot、Bingbot、GPTBot、ClaudeBot、PerplexityBot、Bytespider，且不要拦截 /.well-known/。`;

    return [
      `你是一位资深的独立站 SEO 与 AI 搜索（GEO）优化工程师。我不太懂代码，请直接帮我修改当前网站项目（目标网址：${report.url}），按下面要求一次性修好，不要改动我现有的页面外观和核心功能：`,
      ``,
      `## 当前最需要修的问题（综合健康分：${report.overall} / 100）`,
      ...issueLines,
      ``,
      `## 请直接执行以下修改`,
      `1. **更新网站首页的 \`<head>\` 区域**（补全门牌号 Title、简介 Description、正版链接 Canonical、社交转发卡片 OG 和 Agent 发现链接）：`,
      "```html",
      fixes.headTags,
      "```",
      ``,
      `2. **在首页 \`<head>\` 中插入给机器看的身份证（JSON-LD 结构化数据）**：`,
      "```html",
      fixes.jsonLd,
      "```",
      ``,
      `3. **新建或更新网站根目录的 \`robots.txt\`**（网站门卫名单）：`,
      extraBotLine,
      "```txt",
      fixes.robotsTxt,
      "```",
      ``,
      `4. **新建或更新网站根目录的 \`llms.txt\`**（给 AI 看的自我介绍卡）：`,
      "```markdown",
      fixes.llmsTxt,
      "```",
      ``,
      `5. **检查图片与标题**：确保首页只有一个 \`<h1>\` 主标题，并为缺失 \`alt\` 的图片补充简短的中文/英文描述。`,
      ``,
      `完成后，请用大白话告诉我你改了哪些文件、以及怎么在本地预览确认没有报错。`
    ].join("\n");
  }

  const issueLines = topFixes.length
    ? topFixes.map((f, i) => `${i + 1}. **${f.beginner.nameEn}** (est. +${f.overallGain} pts): ${f.beginner.impactEn}`)
    : ["Core items look solid. Please verify and keep these files up to date."];

  const extraBotLine = blockedBots.length
    ? `- Important: robots.txt currently blocks ${blockedBots.join(", ")}. Please update it to allow major AI crawlers.`
    : `- Keep Googlebot, Bingbot, GPTBot, ClaudeBot, PerplexityBot, and Bytespider allowed, and do not block /.well-known/.`;

  return [
    `You are a senior website SEO and AI GEO engineer. I am not a coder, so please update my website project directly (target URL: ${report.url}) without changing my existing visual design or breaking any features:`,
    ``,
    `## Top Issues to Fix (Current Score: ${report.overall} / 100)`,
    ...issueLines,
    ``,
    `## Changes to Apply`,
    `1. **Update the homepage \`<head>\` tags** (Title, Meta Description, Canonical, Open Graph cards, and Agent Manifest discovery link):`,
    "```html",
    fixes.headTags,
    "```",
    ``,
    `2. **Add the machine ID card (JSON-LD structured data) inside \`<head>\`**:`,
    "```html",
    fixes.jsonLd,
    "```",
    ``,
    `3. **Create or update \`robots.txt\` at the site root**:`,
    extraBotLine,
    "```txt",
    fixes.robotsTxt,
    "```",
    ``,
    `4. **Create or update \`llms.txt\` at the site root**:`,
    "```markdown",
    fixes.llmsTxt,
    "```",
    ``,
    `5. **Verify headings & images**: Keep exactly one \`<h1>\` on the homepage and add short descriptive \`alt\` text to any image missing it.`,
    ``,
    `When finished, explain in plain English which files you changed and how I can double-check everything works.`
  ].join("\n");
}

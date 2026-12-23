# 免费嵌入徽章 / Embed Dynamic AI Readiness Badges

由 **晏柯 · MoonLens SEO**（Yan Ke · MoonLens SEO）每周自动刷新 `badges/*.json`，基于 [shields.io Endpoint](https://shields.io/badges/endpoint-badge) 提供零依赖、实时更新的 AI 爬虫就绪度动态徽章。

- **在线体检与完整 30 站榜单**：https://seo.xylzy.top
- **颜色分档规则**：`>=80` `brightgreen` ｜ `>=60` `blue` ｜ `>=40` `yellow` ｜ `<40` `orange`

---

## 1. 30 站大盘总览徽章（Weekly Benchmark Badge）

[![AI Crawler Ready · 晏柯](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fstemyk8-ops%2Fsitepulse-agentic-seo%2Fmain%2Fbadges%2Fbenchmark.json)](https://seo.xylzy.top)

**Markdown（直接复制）**：

```markdown
[![AI Crawler Ready · 晏柯](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fstemyk8-ops%2Fsitepulse-agentic-seo%2Fmain%2Fbadges%2Fbenchmark.json)](https://seo.xylzy.top)
```

**HTML（直接复制）**：

```html
<a href="https://seo.xylzy.top" target="_blank" rel="noopener noreferrer">
  <img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fstemyk8-ops%2Fsitepulse-agentic-seo%2Fmain%2Fbadges%2Fbenchmark.json" alt="AI Crawler Ready · 晏柯" />
</a>
```

---

## 2. 单站徽章模板（Per-Site Badge）

将 `<slug>` 替换为对应站点的文件名（规则：去除 `www.` 并将 `.` 替换为 `-`，如 `supabase.com` -> `supabase-com`，`www.bilibili.com` -> `bilibili-com`）：

**Markdown（示例：Supabase `supabase-com`）**：

```markdown
[![AI Crawler Ready · 晏柯](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fstemyk8-ops%2Fsitepulse-agentic-seo%2Fmain%2Fbadges%2Fsupabase-com.json)](https://seo.xylzy.top)
```

**HTML（示例：哔哩哔哩 `bilibili-com`）**：

```html
<a href="https://seo.xylzy.top" target="_blank" rel="noopener noreferrer">
  <img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fstemyk8-ops%2Fsitepulse-agentic-seo%2Fmain%2Fbadges%2Fbilibili-com.json" alt="AI Crawler Ready · 晏柯" />
</a>
```

### 已内置的 30 站 Endpoint Slugs

- **海外 15 站**：`supabase-com`, `cloudflare-com`, `docs-stripe-com`, `substack-com`, `vercel-com`, `producthunt-com`, `github-com`, `huggingface-co`, `anthropic-com`, `developer-mozilla-org`, `en-wikipedia-org`, `medium-com`, `openai-com`, `perplexity-ai`, `reddit-com`
- **中文 15 站**：`bilibili-com`, `oschina-net`, `chatglm-cn`, `cnblogs-com`, `csdn-net`, `deepseek-com`, `ruanyifeng-com`, `juejin-cn`, `kimi-moonshot-cn`, `sspai-com`, `tongyi-aliyun-com`, `douban-com`, `doubao-com`, `zhihu-com`, `segmentfault-com`

---

—— **晏柯 · MoonLens SEO** / **Yan Ke · MoonLens SEO**

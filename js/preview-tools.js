// Presentation-only data derived from the audited HTML and robots.txt. No network calls.
export function buildDisplayPreview(report) {
  const doc = report.extracted;
  const title = doc.title || "";
  const description = doc.description || "";
  const headings = doc.headings.filter((h) => h.level === 1 || h.level === 2).map((h) => h.text).slice(0, 3);
  const schema = doc.jsonLdTypes.slice(0, 3);
  const nodes = doc.jsonLdData.flatMap((node) => Array.isArray(node) ? node : Array.isArray(node?.["@graph"]) ? node["@graph"] : [node]);
  const siteNode = nodes.find((node) => node && typeof node === "object" && ["WebSite", "Organization"].includes(node["@type"]));
  const schemaName = typeof siteNode?.name === "string" ? siteNode.name : "";
  const excerpt = [title, ...headings.filter((h) => h !== title), doc.firstParagraph,
    schemaName && schemaName !== title ? schemaName : ""].filter(Boolean).join(" · ");
  return {
    title, url: report.url, description,
    titleLength: [...title].length,
    descriptionLength: [...description].length,
    titleLong: [...title].length > 60,
    descriptionLong: [...description].length > 160,
    ogTitle: doc.og["og:title"] || "",
    ogDescription: doc.og["og:description"] || "",
    ogImage: doc.og["og:image"] || "",
    excerpt, schema
  };
}

function pageOrigin(url) {
  try {
    const parsed = new URL(url);
    return /^https?:$/.test(parsed.protocol) ? parsed.origin : "";
  } catch { return ""; }
}

function safeNavigationLinks(report) {
  const origin = pageOrigin(report.url);
  if (!origin) return [];
  const seen = new Set();
  return report.extracted.navLinks.flatMap((link) => {
    try {
      const parsed = new URL(link.href, report.url);
      if (!/^https?:$/.test(parsed.protocol)) return [];
      const key = parsed.href;
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ text: link.text.replace(/[\[\]\r\n]/g, " ").trim(), url: key }];
    } catch { return []; }
  }).slice(0, 12);
}

export function generateDownloadFiles(report) {
  const origin = pageOrigin(report.url);
  if (!origin || !/^https?:\/\//i.test(report.url)) return null; // Never substitute an example.com URL.
  const doc = report.extracted;
  const name = doc.title || doc.h1s[0] || new URL(report.url).hostname;
  const description = doc.description || doc.firstParagraph || "";
  const links = safeNavigationLinks(report);
  const pageUrl = new URL(report.url).href;
  const llmsTxt = [
    `# ${name.replace(/[\r\n]/g, " ")}`,
    "",
    description ? `> ${description.replace(/[\r\n]/g, " ")}` : "<!-- Add a factual site description before publishing. -->",
    "",
    "## Pages",
    `- [${name.replace(/[\[\]\r\n]/g, " ")}](${pageUrl})`,
    ...links.filter((link) => link.url !== pageUrl).map((link) => `- [${link.text}](${link.url})`),
    ""
  ].join("\n");
  // Keep fetched policy byte-for-byte: overriding a site's existing exclusions is unsafe.
  // If missing, generate an explicit public-page default; site owner must review private paths.
  const robotsTxt = report.robots.present
    ? report.robots.source.trim() + "\n"
    : ["# Review private paths and crawler choices before deployment.", "User-agent: *", "Allow: /", "", `Sitemap: ${origin}/sitemap.xml`, ""].join("\n");
  const json = {
    "@context": "https://schema.org", "@type": "WebSite",
    name, url: pageUrl
  };
  if (description) json.description = description;
  if (doc.lang) json.inLanguage = doc.lang;
  return {
    llmsTxt, robotsTxt,
    jsonLd: `<script type="application/ld+json">\n${JSON.stringify(json, null, 2).replace(/</g, "\\u003c")}\n</script>`
  };
}

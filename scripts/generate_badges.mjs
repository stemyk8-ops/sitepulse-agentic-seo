import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_RANK_PATH = path.join(root, "data", "rank-data.json");
const DEFAULT_BADGES_DIR = path.join(root, "badges");

export const BADGE_LABEL = "AI Crawler Ready · 晏柯";

export function domainToSlug(domain) {
  return String(domain || "")
    .trim()
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function scoreToColor(score) {
  const n = Number(score || 0);
  if (n >= 80) return "brightgreen";
  if (n >= 60) return "blue";
  if (n >= 40) return "yellow";
  return "orange";
}

export function buildSiteBadge(site) {
  const score = Number(site?.score || 0);
  return {
    schemaVersion: 1,
    label: BADGE_LABEL,
    message: `${score}/100`,
    color: scoreToColor(score)
  };
}

export function buildBenchmarkBadge(data) {
  const sites = Array.isArray(data?.sites) ? data.sites : [];
  const avg = sites.length
    ? sites.reduce((sum, s) => sum + Number(s.score || 0), 0) / sites.length
    : 0;
  const avgText = avg.toFixed(1);
  return {
    schemaVersion: 1,
    label: BADGE_LABEL,
    message: `${sites.length} Sites · Avg ${avgText}`,
    color: scoreToColor(avg)
  };
}

export function generateBadges({
  rankPath = DEFAULT_RANK_PATH,
  outDir = DEFAULT_BADGES_DIR
} = {}) {
  const data = JSON.parse(fs.readFileSync(rankPath, "utf8"));
  const sites = Array.isArray(data?.sites) ? data.sites : [];

  fs.mkdirSync(outDir, { recursive: true });

  const written = [];
  const seenSlugs = new Set();

  for (const site of sites) {
    const slug = domainToSlug(site.domain);
    if (!slug || seenSlugs.has(slug)) {
      throw new Error(`Invalid or duplicate badge slug "${slug}" for domain "${site.domain}"`);
    }
    seenSlugs.add(slug);

    const badge = buildSiteBadge(site);
    const filePath = path.join(outDir, `${slug}.json`);
    fs.writeFileSync(filePath, `${JSON.stringify(badge, null, 2)}\n`, "utf8");
    written.push({ slug, domain: site.domain, filePath, badge });
  }

  const benchmarkBadge = buildBenchmarkBadge(data);
  const benchmarkPath = path.join(outDir, "benchmark.json");
  fs.writeFileSync(benchmarkPath, `${JSON.stringify(benchmarkBadge, null, 2)}\n`, "utf8");

  return {
    count: written.length,
    written,
    benchmarkPath,
    benchmarkBadge
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = generateBadges();
  console.log(`Generated ${result.count} site badges + benchmark.json (${result.benchmarkBadge.message})`);
}

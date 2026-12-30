// Zero-dependency same-origin URL fetch proxy for MoonLens SEO (小月亮 SEO 体检).
// Listens on 127.0.0.1:3890 and exposes GET /api/audit-fetch?url=... (and /api/fetch?url=...).
// Strict SSRF protection, manual redirect validation (max 3 hops), 15 req/min per-IP rate limit,
// 5s per-request timeout, and 2MB response body cap.

import http from "node:http";
import dns from "node:dns/promises";
import net from "node:net";
import { pathToFileURL } from "node:url";

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 3890);
const TIMEOUT_MS = 5000;
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_REDIRECTS = 3;
const RATE_LIMIT = 15;
const RATE_WINDOW_MS = 60 * 1000;
const USER_AGENT = "MoonLens-SEO-Audit/1.0 (+https://seo.xylzy.top)";

function parseIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return parts;
}

export function isBlockedIpv4(ip) {
  const p = parseIpv4(ip);
  if (!p) return true;
  const [a, b, c] = p;
  if (a === 0) return true;                                // 0.0.0.0/8
  if (a === 10) return true;                               // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true;       // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true;                              // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true;                 // 169.254.0.0/16 (link-local / cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true;        // 172.16.0.0/12 (private)
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // 192.0.0.0/24, 192.0.2.0/24
  if (a === 192 && b === 168) return true;                 // 192.168.0.0/16 (private)
  if (a === 198 && (b === 18 || b === 19)) return true;    // 198.18.0.0/15 (benchmark)
  if (a === 198 && b === 51 && c === 100) return true;     // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return true;      // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true;                               // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved
  return false;
}

export function isBlockedIp(rawIp) {
  const ip = String(rawIp || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!ip) return true;
  const family = net.isIP(ip);
  if (family === 4) return isBlockedIpv4(ip);
  if (family !== 6) return true;

  if (ip === "::" || ip === "::1") return true;
  if (ip.startsWith("::ffff:")) {
    const tail = ip.slice(7);
    if (net.isIP(tail) === 4) return isBlockedIpv4(tail);
    const hexParts = tail.split(":");
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
        return isBlockedIpv4(ipv4);
      }
    }
    return true;
  }
  if (/^(fc|fd)/i.test(ip)) return true;                   // fc00::/7 (ULA private)
  if (/^fe[89ab]/i.test(ip)) return true;                  // fe80::/10 (link-local)
  if (/^ff/i.test(ip)) return true;                        // ff00::/8 (multicast)
  if (ip.startsWith("64:ff9b:")) return true;              // NAT64 well-known prefix
  if (ip.startsWith("2001:db8:") || ip.startsWith("2001:0db8:")) return true; // Documentation
  return false;
}

export function isBlockedHostname(hostname) {
  const h = String(hostname || "").trim().toLowerCase().replace(/\.$/, "");
  if (!h) return true;
  if (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "metadata.google.internal"
  ) {
    return true;
  }
  // Direct IP literal check
  const bare = h.replace(/^\[|\]$/g, "");
  if (net.isIP(bare)) {
    return isBlockedIp(bare);
  }
  return false;
}

export async function validatePublicUrl(rawUrl, lookupFn = dns.lookup) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || "").trim());
  } catch {
    return { ok: false, reason: "Invalid URL format." };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, reason: "Only http:// and https:// URLs are allowed." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "URLs containing credentials are not allowed." };
  }
  const hostname = parsed.hostname;
  if (isBlockedHostname(hostname)) {
    return { ok: false, reason: `Blocked hostname: ${hostname}` };
  }

  const bare = hostname.replace(/^\[|\]$/g, "");
  if (!net.isIP(bare)) {
    let records;
    try {
      records = await lookupFn(hostname, { all: true, verbatim: true });
    } catch {
      return { ok: false, reason: `DNS lookup failed for ${hostname}` };
    }
    if (!Array.isArray(records) || records.length === 0) {
      return { ok: false, reason: `No DNS records found for ${hostname}` };
    }
    for (const rec of records) {
      if (isBlockedIp(rec.address)) {
        return { ok: false, reason: `Blocked private or reserved IP address for ${hostname}` };
      }
    }
  }
  return { ok: true, url: parsed };
}

export function createRateLimiter({ limit = RATE_LIMIT, windowMs = RATE_WINDOW_MS } = {}) {
  const hits = new Map();
  return function check(ip, now = Date.now()) {
    const key = String(ip || "unknown");
    const cutoff = now - windowMs;
    const prev = (hits.get(key) || []).filter((t) => t > cutoff);
    if (prev.length >= limit) {
      hits.set(key, prev);
      return { allowed: false, remaining: 0, retryAfterSec: Math.ceil((prev[0] + windowMs - now) / 1000) };
    }
    prev.push(now);
    hits.set(key, prev);
    if (hits.size > 2000) {
      for (const [k, arr] of hits) {
        if (!arr.some((t) => t > cutoff)) hits.delete(k);
      }
    }
    return { allowed: true, remaining: limit - prev.length, retryAfterSec: 0 };
  };
}

async function readBodyCapped(response, maxBytes = MAX_BYTES) {
  const contentLen = Number(response.headers.get("content-length") || 0);
  if (contentLen > maxBytes) {
    throw new Error(`Response exceeds ${Math.round(maxBytes / (1024 * 1024))}MB limit.`);
  }
  if (!response.body) {
    const buf = Buffer.from(await response.arrayBuffer());
    if (buf.byteLength > maxBytes) {
      throw new Error(`Response exceeds ${Math.round(maxBytes / (1024 * 1024))}MB limit.`);
    }
    return buf.toString("utf8");
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error(`Response exceeds ${Math.round(maxBytes / (1024 * 1024))}MB limit.`);
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total).toString("utf8");
}

async function safeFetchText(rawUrl, { timeoutMs = TIMEOUT_MS, maxBytes = MAX_BYTES, lookupFn = dns.lookup, fetchFn = fetch } = {}) {
  let currentUrl = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const check = await validatePublicUrl(currentUrl, lookupFn);
    if (!check.ok) {
      return { ok: false, status: 0, error: check.reason, url: currentUrl };
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let res;
    try {
      res = await fetchFn(check.url.href, {
        method: "GET",
        redirect: "manual",
        signal: ctrl.signal,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml,text/plain,application/xml,application/json;q=0.9,*/*;q=0.5"
        }
      });
    } catch (err) {
      clearTimeout(timer);
      const msg = err?.name === "AbortError" ? `Timed out after ${timeoutMs}ms` : String(err?.message || err);
      return { ok: false, status: 0, error: msg, url: check.url.href };
    }

    try {
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        clearTimeout(timer);
        if (!location) {
          return { ok: false, status: res.status, error: "Redirect missing Location header.", url: check.url.href };
        }
        currentUrl = new URL(location, check.url).href;
        continue;
      }
      const text = await readBodyCapped(res, maxBytes);
      clearTimeout(timer);
      return {
        ok: res.ok,
        status: res.status,
        url: check.url.href,
        contentType: res.headers.get("content-type") || "",
        text
      };
    } catch (err) {
      clearTimeout(timer);
      const msg = err?.name === "AbortError" ? `Timed out after ${timeoutMs}ms` : String(err?.message || err);
      return { ok: false, status: res.status, error: msg, url: check.url.href };
    }
  }
  return { ok: false, status: 0, error: "Too many redirects.", url: currentUrl };
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders
  });
  res.end(body);
}

export function createFetchProxyHandler({ rateLimiter = createRateLimiter(), lookupFn = dns.lookup, fetchFn = fetch } = {}) {
  return async function handle(req, res) {
    const reqUrl = new URL(req.url || "/", `http://${HOST}:${PORT}`);

    if (reqUrl.pathname === "/health") {
      sendJson(res, 200, { ok: true, service: "moonlens-fetch-proxy" });
      return;
    }

    if (reqUrl.pathname !== "/api/audit-fetch" && reqUrl.pathname !== "/api/fetch") {
      sendJson(res, 404, { ok: false, error: "Not found. Use GET /api/audit-fetch?url=https://example.com" });
      return;
    }

    if (req.method !== "GET") {
      sendJson(res, 405, { ok: false, error: "Only GET is supported." });
      return;
    }

    const clientIp = req.socket?.remoteAddress || "unknown";
    const rate = rateLimiter(clientIp);
    if (!rate.allowed) {
      sendJson(
        res,
        429,
        { ok: false, error: `Rate limit exceeded (max ${RATE_LIMIT} requests per minute). Retry in ${rate.retryAfterSec}s.` },
        { "Retry-After": String(rate.retryAfterSec) }
      );
      return;
    }

    const targetParam = reqUrl.searchParams.get("url") || "";
    const validation = await validatePublicUrl(targetParam, lookupFn);
    if (!validation.ok) {
      sendJson(res, 400, { ok: false, error: validation.reason });
      return;
    }

    const targetUrl = validation.url.href;
    const origin = validation.url.origin;
    const opts = { lookupFn, fetchFn };

    const [htmlRes, robotsRes, sitemapRes, llmsRes, manifestRes] = await Promise.all([
      safeFetchText(targetUrl, opts),
      safeFetchText(`${origin}/robots.txt`, opts),
      safeFetchText(`${origin}/sitemap.xml`, opts),
      safeFetchText(`${origin}/llms.txt`, opts),
      safeFetchText(`${origin}/agent-manifest.json`, opts)
    ]);

    if (!htmlRes.ok) {
      sendJson(res, 502, {
        ok: false,
        url: htmlRes.url || targetUrl,
        status: htmlRes.status,
        error: htmlRes.error || `Target responded with HTTP ${htmlRes.status}`
      });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      url: htmlRes.url,
      origin: new URL(htmlRes.url).origin,
      status: htmlRes.status,
      html: htmlRes.text,
      robotsTxt: robotsRes.ok ? robotsRes.text : "",
      sitemapXml: sitemapRes.ok ? sitemapRes.text : "",
      llmsTxt: llmsRes.ok ? llmsRes.text : "",
      agentManifest: manifestRes.ok ? manifestRes.text : "",
      fetched: {
        html: htmlRes.ok,
        robotsTxt: robotsRes.ok,
        sitemapXml: sitemapRes.ok,
        llmsTxt: llmsRes.ok,
        agentManifest: manifestRes.ok
      },
      errors: {
        robotsTxt: robotsRes.ok ? null : (robotsRes.error || `HTTP ${robotsRes.status}`),
        sitemapXml: sitemapRes.ok ? null : (sitemapRes.error || `HTTP ${sitemapRes.status}`),
        llmsTxt: llmsRes.ok ? null : (llmsRes.error || `HTTP ${llmsRes.status}`),
        agentManifest: manifestRes.ok ? null : (manifestRes.error || `HTTP ${manifestRes.status}`)
      }
    });
  };
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  const server = http.createServer(createFetchProxyHandler());
  server.listen(PORT, HOST, () => {
    console.log(`MoonLens SEO fetch proxy listening on http://${HOST}:${PORT}/api/fetch?url=...`);
  });
}

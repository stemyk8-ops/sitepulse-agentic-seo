import test from "node:test";
import assert from "node:assert/strict";
import {
  isBlockedIp,
  isBlockedHostname,
  validatePublicUrl,
  createRateLimiter,
  createFetchProxyHandler
} from "../server/fetch-proxy.mjs";

test("SSRF guard blocks all loopback, private, link-local, and reserved IPs", () => {
  const blocked = [
    "127.0.0.1",
    "127.255.255.254",
    "10.0.0.1",
    "10.255.0.5",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.0.1",
    "192.168.100.20",
    "169.254.169.254",
    "0.0.0.0",
    "224.0.0.1",
    "240.0.0.1",
    "::1",
    "::",
    "::ffff:127.0.0.1",
    "::ffff:169.254.169.254",
    "fc00::1",
    "fd12:3456::1",
    "fe80::1",
    "ff02::1"
  ];
  for (const ip of blocked) {
    assert.equal(isBlockedIp(ip), true, `Expected IP to be blocked: ${ip}`);
  }

  const allowed = ["1.1.1.1", "8.8.8.8", "93.184.216.34", "2606:4700:4700::1111"];
  for (const ip of allowed) {
    assert.equal(isBlockedIp(ip), false, `Expected public IP to be allowed: ${ip}`);
  }
});

test("hostname and URL validation reject local names, bad schemes, and credentials", async () => {
  assert.equal(isBlockedHostname("localhost"), true);
  assert.equal(isBlockedHostname("sub.localhost"), true);
  assert.equal(isBlockedHostname("metadata.google.internal"), true);
  assert.equal(isBlockedHostname("printer.local"), true);
  assert.equal(isBlockedHostname("example.com"), false);

  const fakePublicLookup = async () => [{ address: "93.184.216.34", family: 4 }];
  const fakePrivateLookup = async () => [{ address: "10.0.0.5", family: 4 }];

  assert.equal((await validatePublicUrl("file:///etc/passwd", fakePublicLookup)).ok, false);
  assert.equal((await validatePublicUrl("ftp://example.com/", fakePublicLookup)).ok, false);
  assert.equal((await validatePublicUrl("https://user:pass@example.com/", fakePublicLookup)).ok, false);
  assert.equal((await validatePublicUrl("http://127.0.0.1:8080/", fakePublicLookup)).ok, false);
  assert.equal((await validatePublicUrl("https://evil.example/", fakePrivateLookup)).ok, false);
  assert.equal((await validatePublicUrl("https://example.com/", fakePublicLookup)).ok, true);
});

test("rate limiter enforces 15 requests per minute per IP", () => {
  const check = createRateLimiter({ limit: 15, windowMs: 60000 });
  const t0 = 1000000;
  for (let i = 0; i < 15; i++) {
    assert.equal(check("203.0.113.10", t0 + i * 100).allowed, true);
  }
  const blocked = check("203.0.113.10", t0 + 2000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
  // Different IP is unaffected
  assert.equal(check("203.0.113.11", t0 + 2000).allowed, true);
  // Window expiry resets allowance
  assert.equal(check("203.0.113.10", t0 + 61000).allowed, true);
});

test("proxy handler fetches all 5 public artifacts concurrently and blocks redirect to loopback", async () => {
  const fakePublicLookup = async () => [{ address: "93.184.216.34", family: 4 }];
  const makeResp = (status, body, headers = {}) =>
    new Response(body, { status, headers: { "content-type": "text/plain", ...headers } });

  const handler = createFetchProxyHandler({
    lookupFn: fakePublicLookup,
    fetchFn: async (url) => {
      if (url === "https://example.com/") return makeResp(200, "<html><head><title>OK</title></head></html>", { "content-type": "text/html" });
      if (url.endsWith("/robots.txt")) return makeResp(200, "User-agent: *\nAllow: /");
      if (url.endsWith("/sitemap.xml")) return makeResp(200, "<urlset></urlset>");
      if (url.endsWith("/llms.txt")) return makeResp(200, "# Example");
      if (url.endsWith("/agent-manifest.json")) return makeResp(404, "not found");
      if (url.startsWith("https://redir.example")) {
        return new Response(null, { status: 302, headers: { location: "http://127.0.0.1:8080/secret" } });
      }
      return makeResp(404, "missing");
    }
  });

  const invoke = async (reqPath) => {
    let statusCode = 0;
    let body = "";
    const req = { url: reqPath, method: "GET", socket: { remoteAddress: "127.0.0.1" } };
    const res = {
      writeHead(code) { statusCode = code; },
      end(chunk) { body = String(chunk || ""); }
    };
    await handler(req, res);
    return { statusCode, json: JSON.parse(body) };
  };

  const okRes = await invoke("/api/fetch?url=https%3A%2F%2Fexample.com%2F");
  assert.equal(okRes.statusCode, 200);
  assert.equal(okRes.json.ok, true);
  assert.equal(okRes.json.fetched.html, true);
  assert.equal(okRes.json.fetched.robotsTxt, true);
  assert.equal(okRes.json.fetched.sitemapXml, true);
  assert.equal(okRes.json.fetched.llmsTxt, true);
  assert.equal(okRes.json.fetched.agentManifest, false);

  const auditFetchRes = await invoke("/api/audit-fetch?url=https%3A%2F%2Fexample.com%2F");
  assert.equal(auditFetchRes.statusCode, 200);
  assert.equal(auditFetchRes.json.ok, true);
  assert.equal(auditFetchRes.json.fetched.html, true);
  assert.equal(auditFetchRes.json.fetched.robotsTxt, true);
  assert.equal(auditFetchRes.json.fetched.llmsTxt, true);
  assert.equal(auditFetchRes.json.fetched.sitemapXml, true);

  const ssrfRedir = await invoke("/api/audit-fetch?url=https%3A%2F%2Fredir.example%2F");
  assert.equal(ssrfRedir.statusCode, 502);
  assert.equal(ssrfRedir.json.ok, false);
  assert.match(ssrfRedir.json.error, /Blocked/i);

  const ssrfDirect = await invoke("/api/audit-fetch?url=http%3A%2F%2F127.0.0.1%3A8080%2F");
  assert.equal(ssrfDirect.statusCode, 400);
  assert.equal(ssrfDirect.json.ok, false);
});

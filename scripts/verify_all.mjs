import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const baseUrl = process.argv[2] || "http://127.0.0.1:8080";

const requiredFiles = [
  "index.html",
  "styles.css",
  "site.js",
  "site-actions.js",
  "agent-manifest.json",
  "sitepulse_seo.network.json",
  "links.json",
  "agent-mcp.json",
  ".well-known/nsdeploy.json",
  ".well-known/nsdeploy-agent.json",
  "bridge/action-bridge.html",
  "bridge/agent-manifest.json",
  "runtime/index.js",
  "runtime/sandbox-worker.js",
  "robots.txt",
  "llms.txt",
  "sitemap.xml"
];

function folderSize(dir) {
  let bytes = 0;
  let files = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = folderSize(full);
      bytes += sub.bytes;
      files += sub.files;
    } else if (entry.isFile()) {
      bytes += fs.statSync(full).size;
      files += 1;
    }
  }
  return { bytes, files };
}

function fmtBytes(b) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

let allOk = true;
console.log("=== Static Artifacts & HTTP/CORS Verification ===");
for (const rel of requiredFiles) {
  const full = path.join(root, rel);
  const exists = fs.existsSync(full);
  if (!exists) {
    console.log(`FAIL  missing file: ${rel}`);
    allOk = false;
    continue;
  }
  const url = `${baseUrl}/${rel}`;
  const res = await fetch(url, { headers: { Origin: "https://caller.example" } });
  const acao = res.headers.get("access-control-allow-origin") || "(none)";
  const size = fs.statSync(full).size;
  const needCors = rel.endsWith(".json") && !rel.startsWith("bridge/");
  const corsOk = !needCors || acao === "*" || acao === "https://caller.example";
  const ok = res.status === 200 && corsOk;
  if (!ok) allOk = false;
  console.log(`${ok ? "PASS" : "FAIL"}  ${rel}  [HTTP ${res.status}, ACAO: ${acao}, ${fmtBytes(size)}]`);
}

// Validate JSON files parse cleanly
for (const rel of [
  "agent-manifest.json",
  "sitepulse_seo.network.json",
  "links.json",
  "agent-mcp.json",
  ".well-known/nsdeploy.json",
  ".well-known/nsdeploy-agent.json",
  "bridge/agent-manifest.json"
]) {
  try {
    JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
  } catch (err) {
    console.log(`FAIL  invalid JSON ${rel}: ${err.message}`);
    allOk = false;
  }
}

const total = folderSize(root);
const runtimeSz = folderSize(path.join(root, "runtime"));
const appSz = total.bytes - runtimeSz.bytes;
console.log("");
console.log("=== Artifact Size Summary ===");
console.log(`Total bundle: ${fmtBytes(total.bytes)} (${total.files} files)`);
console.log(`App & spec files: ${fmtBytes(appSz)}`);
console.log(`Official runtime/: ${fmtBytes(runtimeSz.bytes)} (${runtimeSz.files} files)`);

process.exit(allOk ? 0 : 1);

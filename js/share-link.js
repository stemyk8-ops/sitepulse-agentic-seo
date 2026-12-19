// Share the target URL only. A fresh visit reruns the audit; no report HTML or secrets are encoded.
export function readSharedTarget(search) {
  const value = new URLSearchParams(search).get("url");
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (!/^https?:$/.test(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) return null;
    return parsed.href;
  } catch { return null; }
}

export function buildShareLink(pageUrl, targetUrl) {
  const target = readSharedTarget(`?url=${encodeURIComponent(targetUrl)}`);
  if (!target) return null;
  const page = new URL(pageUrl);
  if (!/^https?:$/.test(page.protocol)) return null;
  // Always open the real audit workbench, even if linked from a long-tail entry page.
  page.pathname = "/";
  page.search = "";
  page.hash = "";
  page.searchParams.set("url", target);
  return page.href;
}

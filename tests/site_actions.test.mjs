import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { App } from "../js/app.js";
import { registerActions } from "../site-actions.js";
import { AssistantMount } from "../site.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("agent-manifest.json and generated sitepulse_seo.network.json match actions", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "agent-manifest.json"), "utf8"));
  const network = JSON.parse(fs.readFileSync(path.join(root, "sitepulse_seo.network.json"), "utf8"));

  assert.equal(manifest.networks[0].name, "sitepulse_seo");
  assert.equal(manifest.networks[0].front_man, "sitepulse_assistant");
  assert.equal(manifest.deployment.mode, "static");

  const registered = new Map();
  registerActions({ register: (def) => registered.set(def.name, def) });

  assert.deepEqual([...registered.keys()].sort(), [...manifest.actions.agentTools].sort());
  assert.equal(registered.get("export_markdown_report").effect, "irreversible");
  assert.equal(registered.get("get_audit_report").effect, "read");

  const front = network.tools.find((t) => t.name === "sitepulse_assistant");
  assert.ok(front, "front agent must exist in compiled network JSON");
  for (const actionName of manifest.actions.agentTools) {
    assert.ok(front.tools.includes(`website_${actionName}`), `front agent missing website_${actionName}`);
  }
});

test("site actions validate inputs and refuse stale export versions", () => {
  const registered = new Map();
  registerActions({ register: (def) => registered.set(def.name, def) });

  const loaded = registered.get("load_sample_site").execute({ sampleId: "export_b2b" });
  assert.equal(loaded.ok, true);
  assert.equal(loaded.activeSampleId, "export_b2b");

  const badSample = registered.get("load_sample_site").execute({ sampleId: "nonexistent" });
  assert.equal(badSample.ok, false);

  const report = registered.get("get_audit_report").execute({});
  assert.equal(report.ok, true);

  const staleCheck = AssistantMount.reviewDetails("export_markdown_report", {
    expectedVersion: report.version + 99
  });
  assert.ok(staleCheck.refusal, "stale version must refuse before opening confirmation dialog");

  const okDetails = AssistantMount.reviewDetails("export_markdown_report", {
    expectedVersion: report.version
  });
  assert.equal(okDetails.refusal, undefined);
  assert.ok(okDetails.Filename.endsWith(".md"));

  const bundle = registered.get("generate_fix_bundle").execute({});
  assert.equal(bundle.ok, true);
  assert.match(bundle.llmsTxt, /PrecisionCraft/);

  // Restore default xylzy snapshot
  App.page.loadSample("xylzy");
});

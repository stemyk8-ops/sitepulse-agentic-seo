import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildEntryFromSnapshot,
  parseExistingEntries,
  mergeFeedEntries,
  generateFeed
} from "../scripts/generate_feed.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rankData = JSON.parse(fs.readFileSync(path.join(root, "data", "rank-data.json"), "utf8"));

test("CITATION.cff contains required Zenodo/GitHub metadata, real author Yan Ke / 晏柯, MIT license, and no forbidden brand", () => {
  const cff = fs.readFileSync(path.join(root, "CITATION.cff"), "utf8");
  assert.match(cff, /^cff-version:\s*1\.2\.0/m);
  assert.match(cff, /family-names:\s*"Yan"/);
  assert.match(cff, /given-names:\s*"Ke"/);
  assert.ok(cff.includes("晏柯"));
  assert.ok(cff.includes("https://github.com/stemyk8-ops/sitepulse-agentic-seo"));
  assert.ok(cff.includes("https://seo.xylzy.top"));
  assert.match(cff, /license:\s*"MIT"/);
  assert.ok(!cff.includes("月光AI工作室"));
});

test("generateFeed produces valid Atom 1.0 XML with stable GUIDs and appends new snapshot dates cleanly", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "moonlens-feed-"));
  try {
    const rank1Path = path.join(tmpDir, "rank1.json");
    const rank2Path = path.join(tmpDir, "rank2.json");
    const feedPath = path.join(tmpDir, "feed.xml");

    const snap1 = JSON.parse(JSON.stringify(rankData));
    snap1.generatedAt = "2026-12-21T10:40:27.745Z";
    snap1.snapshot_time = "2026-12-21T10:40:27.745Z";
    fs.writeFileSync(rank1Path, JSON.stringify(snap1), "utf8");

    // First run
    const r1 = generateFeed({ rankPath: rank1Path, feedPath });
    assert.equal(r1.entryCount, 1);
    assert.ok(r1.xml.includes('<feed xmlns="http://www.w3.org/2005/Atom">'));
    assert.ok(r1.xml.includes("<name>晏柯 · MoonLens SEO</name>"));
    assert.ok(r1.xml.includes("https://seo.xylzy.top"));
    assert.ok(!r1.xml.includes("月光AI工作室"));

    // Idempotent second run on same snapshot -> still 1 entry, identical GUID
    const r1Repeat = generateFeed({ rankPath: rank1Path, feedPath });
    assert.equal(r1Repeat.entryCount, 1);
    assert.equal(r1Repeat.latestEntry.id, r1.latestEntry.id);

    // New week snapshot -> prepends 2nd entry while keeping 1st entry intact
    const snap2 = JSON.parse(JSON.stringify(rankData));
    snap2.generatedAt = "2026-12-28T10:00:00.000Z";
    snap2.snapshot_time = "2026-12-28T10:00:00.000Z";
    fs.writeFileSync(rank2Path, JSON.stringify(snap2), "utf8");

    const r2 = generateFeed({ rankPath: rank2Path, feedPath });
    assert.equal(r2.entryCount, 2);
    const parsed = parseExistingEntries(r2.xml);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].id, "tag:seo.xylzy.top,2026-12-28:weekly-geo-2026-12-28");
    assert.equal(parsed[1].id, "tag:seo.xylzy.top,2026-12-21:weekly-geo-2026-12-21");

    // Verify mergeFeedEntries deduplicates cleanly
    const merged = mergeFeedEntries(parsed, buildEntryFromSnapshot(snap2));
    assert.equal(merged.length, 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("feed.xml exists in repository and is valid Atom feed", () => {
  const xml = fs.readFileSync(path.join(root, "feed.xml"), "utf8");
  assert.ok(xml.includes('<feed xmlns="http://www.w3.org/2005/Atom">'));
  assert.ok(xml.includes("晏柯 · MoonLens SEO"));
  assert.ok(xml.includes("https://seo.xylzy.top"));
  assert.ok(!xml.includes("月光AI工作室"));
});

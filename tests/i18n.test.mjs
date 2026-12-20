import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  LANG_STORAGE_KEY,
  ENTRY_FAQ,
  normalizeLanguage,
  getSavedLanguage,
  saveLanguagePreference,
  resolveInitialLanguage
} from "../js/i18n.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, String(value)); }
  };
}

test("language priority follows URL ?lang > localStorage > navigator.language", () => {
  const zhStorage = createMemoryStorage({ [LANG_STORAGE_KEY]: "zh" });
  const enStorage = createMemoryStorage({ [LANG_STORAGE_KEY]: "en" });

  // 1. URL parameter wins over everything
  assert.equal(resolveInitialLanguage({ search: "?lang=en", storage: zhStorage, navigatorLanguage: "zh-CN" }), "en");
  assert.equal(resolveInitialLanguage({ search: "?lang=zh", storage: enStorage, navigatorLanguage: "en-US" }), "zh");
  assert.equal(resolveInitialLanguage({ search: "?lang=EN", storage: zhStorage, navigatorLanguage: "zh-TW" }), "en");
  assert.equal(resolveInitialLanguage({ search: "?lang=ZH", storage: enStorage, navigatorLanguage: "fr-FR" }), "zh");

  // Invalid URL parameter falls through to localStorage
  assert.equal(resolveInitialLanguage({ search: "?lang=fr", storage: zhStorage, navigatorLanguage: "en-US" }), "zh");
  assert.equal(resolveInitialLanguage({ search: "?lang=jp", storage: enStorage, navigatorLanguage: "zh-CN" }), "en");

  // 2. Saved localStorage wins over navigator.language
  assert.equal(resolveInitialLanguage({ search: "", storage: enStorage, navigatorLanguage: "zh-CN" }), "en");
  assert.equal(resolveInitialLanguage({ search: "", storage: zhStorage, navigatorLanguage: "en-US" }), "zh");

  // Invalid localStorage falls through to navigator.language
  const badStorage = createMemoryStorage({ [LANG_STORAGE_KEY]: "es" });
  assert.equal(resolveInitialLanguage({ search: "", storage: badStorage, navigatorLanguage: "zh-CN" }), "zh");
  assert.equal(resolveInitialLanguage({ search: "", storage: badStorage, navigatorLanguage: "ja-JP" }), "en");

  // 3. Browser navigator.language fallback (zh* -> zh, all others -> en)
  const emptyStorage = createMemoryStorage();
  for (const zhLocale of ["zh", "zh-CN", "zh-TW", "zh-HK", "zh-SG", "ZH-Hans"]) {
    assert.equal(resolveInitialLanguage({ search: "", storage: emptyStorage, navigatorLanguage: zhLocale }), "zh");
  }
  for (const otherLocale of ["en", "en-US", "en-GB", "ja-JP", "ko-KR", "fr-FR", "de-DE", "", null]) {
    assert.equal(resolveInitialLanguage({ search: "", storage: emptyStorage, navigatorLanguage: otherLocale }), "en");
  }
});

test("language storage helpers validate values and handle throwing storage safely", () => {
  assert.equal(normalizeLanguage("zh"), "zh");
  assert.equal(normalizeLanguage(" EN "), "en");
  assert.equal(normalizeLanguage("fr"), null);

  const storage = createMemoryStorage();
  assert.equal(saveLanguagePreference("fr", storage), false);
  assert.equal(getSavedLanguage(storage), null);
  assert.equal(saveLanguagePreference("en", storage), true);
  assert.equal(getSavedLanguage(storage), "en");

  const brokenStorage = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); }
  };
  assert.equal(getSavedLanguage(brokenStorage), null);
  assert.equal(saveLanguagePreference("zh", brokenStorage), false);
  assert.equal(resolveInitialLanguage({ search: "", storage: brokenStorage, navigatorLanguage: "zh-CN" }), "zh");
  assert.equal(resolveInitialLanguage({ search: "", storage: brokenStorage, navigatorLanguage: "en-US" }), "en");
});

test("homepage, /llms-txt/, and /ai-crawler/ share the toggle controls and i18n helper", () => {
  for (const rel of ["index.html", "llms-txt/index.html", "ai-crawler/index.html"]) {
    const html = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(html, /class="lang-switch"/, `${rel} missing .lang-switch`);
    assert.match(html, /data-lang-btn="zh"/, `${rel} missing zh toggle button`);
    assert.match(html, /data-lang-btn="en"/, `${rel} missing en toggle button`);
  }

  for (const rel of ["js/app.js", "js/entry-page.js"]) {
    const source = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(source, /resolveInitialLanguage/, `${rel} should use resolveInitialLanguage`);
    assert.match(source, /saveLanguagePreference/, `${rel} should use saveLanguagePreference`);
    assert.doesNotMatch(source, /history\.(replaceState|pushState)/, `${rel} must not rewrite URL`);
  }
});

test("entry pages include bilingual FAQ sections matching head FAQPage JSON-LD", () => {
  const pages = [
    { rel: "llms-txt/index.html", key: "llms" },
    { rel: "ai-crawler/index.html", key: "crawler" }
  ];

  for (const { rel, key } of pages) {
    const faqData = ENTRY_FAQ[key];
    assert.ok(faqData, `missing ENTRY_FAQ.${key}`);
    for (const lang of ["zh", "en"]) {
      assert.ok(faqData[lang].title.length > 0, `${key}.${lang} missing title`);
      assert.equal(faqData[lang].items.length, 4, `${key}.${lang} must contain exactly 4 FAQ items`);
      for (const item of faqData[lang].items) {
        assert.ok(item.q.trim().length > 0 && item.a.trim().length > 0, `${key}.${lang} has empty FAQ item`);
      }
    }

    const html = fs.readFileSync(path.join(root, rel), "utf8");
    const headMatch = html.match(/<head>([\s\S]*?)<\/head>/i);
    assert.ok(headMatch, `${rel} missing <head>`);
    const jsonLdMatch = headMatch[1].match(/<script\s+id="faq-jsonld"\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    assert.ok(jsonLdMatch, `${rel} missing FAQPage JSON-LD in <head>`);

    const schema = JSON.parse(jsonLdMatch[1]);
    assert.equal(schema["@context"], "https://schema.org");
    assert.equal(schema["@type"], "FAQPage");
    assert.equal(schema.mainEntity.length, 4);

    const faqPos = html.indexOf('id="entry-faq"');
    const footerPos = html.indexOf("<footer");
    assert.ok(faqPos !== -1 && footerPos !== -1 && faqPos < footerPos, `${rel} FAQ must appear before <footer>`);

    const itemMatches = [...html.matchAll(/<details class="faq-item"(?: open)?>\s*<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/g)];
    assert.equal(itemMatches.length, 4, `${rel} must render 4 visible FAQ <details> items`);

    for (let i = 0; i < 4; i++) {
      const visibleQ = itemMatches[i][1].trim();
      const visibleA = itemMatches[i][2].trim();
      const expected = faqData.zh.items[i];
      const ldItem = schema.mainEntity[i];

      assert.equal(visibleQ, expected.q, `${rel} visible Q${i + 1} mismatch with i18n zh`);
      assert.equal(visibleA, expected.a, `${rel} visible A${i + 1} mismatch with i18n zh`);
      assert.equal(ldItem["@type"], "Question");
      assert.equal(ldItem.name, visibleQ, `${rel} JSON-LD Q${i + 1} mismatch with visible FAQ`);
      assert.equal(ldItem.acceptedAnswer["@type"], "Answer");
      assert.equal(ldItem.acceptedAnswer.text, visibleA, `${rel} JSON-LD A${i + 1} mismatch with visible FAQ`);
    }
  }

  const entryScript = fs.readFileSync(path.join(root, "js/entry-page.js"), "utf8");
  assert.match(entryScript, /ENTRY_FAQ/, "js/entry-page.js should import ENTRY_FAQ");
  assert.match(entryScript, /faq-jsonld/, "js/entry-page.js should keep FAQPage JSON-LD synced on language switch");
});

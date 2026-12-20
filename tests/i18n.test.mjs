import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  LANG_STORAGE_KEY,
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

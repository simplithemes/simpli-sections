import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import vm from "node:vm";
const source = readFileSync(
  new URL(
    "../extensions/simpli-sections/assets/adaptive-page.js",
    import.meta.url,
  ),
  "utf8",
);
function harness() {
  let Page,
    allowed = false,
    consentListener;
  const store = () => {
    const values = new Map();
    return {
      getItem: (k) => values.get(k),
      setItem: (k, v) => values.set(k, v),
      removeItem: (k) => values.delete(k),
      clear: () => values.clear(),
      values,
    };
  };
  const sessionStorage = store(),
    localStorage = store();
  vm.runInNewContext(source, {
    customElements: {
      get() {},
      define(_, p) {
        Page = p;
      },
    },
    HTMLElement: class {},
    sessionStorage,
    localStorage,
    URLSearchParams,
    location: { search: "?utm_campaign=rosemary" },
    window: {
      Shopify: {
        customerPrivacy: { preferencesProcessingAllowed: () => allowed },
      },
    },
    document: {
      addEventListener(_, cb) {
        consentListener = cb;
      },
      removeEventListener() {},
    },
  });
  const page = new Page();
  const panels = [
    "All visitors",
    "New visitors",
    "Returning visitors",
    "Campaign",
  ].map((audience) => ({ dataset: { audience, campaign: "rosemary" } }));
  page.querySelectorAll = () => panels;
  page.connectedCallback();
  return {
    sessionStorage,
    localStorage,
    show: () => panels.filter((x) => !x.hidden).map((x) => x.dataset.audience),
    allow(value) {
      allowed = value;
      consentListener();
    },
    refresh: page.refresh,
  };
}
test("missing consent renders default and writes no identifiers", () => {
  const h = harness();
  assert.deepEqual(h.show(), ["All visitors"]);
  assert.equal(h.localStorage.values.size + h.sessionStorage.values.size, 0);
});
test("new and returning visitors stay stable, withdrawal removes storage and targeted content", () => {
  const h = harness();
  h.allow(true);
  h.refresh();
  assert.deepEqual(h.show(), ["All visitors", "New visitors", "Campaign"]);
  h.sessionStorage.clear();
  h.refresh();
  assert.deepEqual(h.show(), [
    "All visitors",
    "Returning visitors",
    "Campaign",
  ]);
  h.allow(false);
  assert.deepEqual(h.show(), ["All visitors"]);
  assert.equal(h.localStorage.values.size + h.sessionStorage.values.size, 0);
});
test("packaged runtime fits 30 KiB gzip budget", () =>
  assert.ok(gzipSync(source).length <= 30720));

/*
  Japanese and Korean: nothing missing, and the numbers and blanks survive. Run with: node tests/i18n.test.js
*/
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const L = require("../js/lang.js");
const V = require("../js/visit.js");
const COLLECTION = require("../js/collection.js");
const STORIES = require("../js/stories.js");
const { GALLERIES } = require("../js/galleries.js");
const { DETAILS, sizeWords } = require("../js/details.js");
const ROOT = path.join(__dirname, "..");
const SCRIPT = { ja: /[\u3040-\u30ff\u4e00-\u9fff]/, ko: /[\uac00-\ud7af]/ };

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error(`✗ ${name}\n  ${e.message}`); process.exitCode = 1; } finally { L.set("en"); L.missing.clear(); }
}
for (const code of ["ja", "ko"]) {
  const pack = require(`../js/i18n/${code}.js`);
  const ours = (s, what) => assert.ok(SCRIPT[code].test(s || ""), `${what}: ${s}`);

  test(`${code}: every piece has its name, date, size, summary and story`, () => {
    L.set(code);
    COLLECTION.forEach(p => {
      const s = STORIES[p.id];
      [p.name, p.date, p.ex, p.line, s.intro, s.more, s.look].forEach(en => ours(L.t(en), p.id));
      const size = L.t(sizeWords(p.id, false));
      assert.ok(!/ (tall|wide|across|long)\b/.test(size), `${p.id}: ${size}`);
      DETAILS[p.id].size.filter(n => typeof n === "number").forEach(n => assert.ok(size.includes(String(n)), `${p.id}: ${n} in ${size}`));
      assert.ok(L.t(s.intro).startsWith(L.t(p.line)), `${p.id}: its summary is how its story starts`);
    });
    GALLERIES.forEach(g => { ours(L.t(g.name), g.id); ours(L.t(g.line), g.id); });
    assert.deepStrictEqual([...L.missing], []);
  });

  test(`${code}: every blank in the English is filled in the translation`, () => {
    Object.entries(pack.text).forEach(([en, own]) => (en.match(/\{\d\}/g) || []).forEach(b => assert.ok(own.includes(b) || /said twice/.test(own), `${en} → ${own}`)));
  });

  test(`${code}: every pair and label in the pages has its words`, () => {
    L.set(code);
    ["index.html", "discover.html", "guide.html"].forEach(f => {
      const html = fs.readFileSync(path.join(ROOT, f), "utf8");
      (html.match(/<[^>]*data-zh-label="[^>]*>/g) || []).forEach(tag => L.t((/[\s]aria-label="([^"]*)"/.exec(tag) || [])[1]));
      (html.match(/<span data-l="en">[^<]*<\/span>/g) || []).forEach(s => L.t(s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()));
    });
    assert.deepStrictEqual([...L.missing], []);
  });

  test(`${code}: starter plans and rough times`, () => {
    L.set(code);
    [60, 120, 240].forEach(m => ours(V.starterNote(m, V.starterPlan(m, COLLECTION, GALLERIES), COLLECTION, GALLERIES), m));
    [34, 60, 95].forEach(m => ours(V.formatDuration(m), m));
    assert.deepStrictEqual([...L.missing], []);
  });
}
console.log(`i18n: ${passed} passed`);

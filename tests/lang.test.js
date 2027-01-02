// node tests/lang.test.js — which language the site opens in, and the Chinese forms of its words
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const L = require("../js/lang.js");
const V = require("../js/visit.js");
const { GALLERIES } = require("../js/galleries.js");
const COLLECTION = require("../js/collection.js");
const STORIES = require("../js/stories.js");

const inChinese = fn => { L.set("zh"); try { return fn(); } finally { L.set("en"); } };
const piece = id => COLLECTION.find(p => p.id === id);

test("the link decides first, then your last choice, then the browser", () => {
  assert.equal(L.choose("?lang=zh", "en", ["en-US"]), "zh");
  assert.equal(L.choose("?lang=en", "zh", ["zh-TW"]), "en");
  assert.equal(L.choose("", "zh", ["en-US"]), "zh");
  assert.equal(L.choose("", "en", ["zh-TW"]), "en");
  assert.equal(L.choose("", null, ["zh-TW", "en"]), "zh");
  assert.equal(L.choose("", null, ["en-US", "zh-TW"]), "en");
});

test("anything unexpected falls back to English", () => {
  assert.equal(L.choose("?lang=fr", "nonsense", []), "en");
  assert.equal(L.choose("", null, undefined), "en");
  assert.equal(L.choose("?lang=<script>", null, ["fr"]), "en");
  assert.equal(L.choose("", null, ["ja-JP", "en"]), "ja");
  assert.equal(L.choose("?lang=ko", "zh", ["en"]), "ko");
});

test("the link's language comes off the address, and the rest stays", () => {
  assert.equal(L.withoutLang("?lang=zh"), "");
  assert.equal(L.withoutLang("?a=1&lang=zh"), "?a=1");
  assert.equal(L.withoutLang(""), "");
});

test("a piece is named in the page's language, with the other one under it", () => {
  const p = piece("mao-gong-ding");
  assert.deepEqual(L.names(p), { main: "Ding of Duke Mao", sub: "毛公鼎", subLang: "zh-Hant" });
  assert.deepEqual(inChinese(() => L.names(p)), { main: "毛公鼎", sub: "Ding of Duke Mao", subLang: "en" });
});

test("floors and rooms", () => {
  assert.equal(L.where(3, "305"), "3F · Room 305");
  assert.equal(inChinese(() => L.where(3, "305")), "3樓 · 305陳列室");
  assert.equal(inChinese(() => L.where(3, "305 · 307")), "3樓 · 305、307陳列室");
});

test("rough times", () => {
  inChinese(() => {
    assert.equal(V.formatDuration(34), "約35分鐘");
    assert.equal(V.formatDuration(60), "約1小時");
    assert.equal(V.formatDuration(95), "約1小時35分");
    assert.equal(V.formatDuration(0), "0分鐘");
  });
  assert.equal(V.formatDuration(34), "~35 min");
});

test("the two jade gui can be told apart in Chinese too", () => {
  inChinese(() => {
    const names = ["jade-gui", "eagle-gui"].map(id => V.displayName(piece(id), COLLECTION));
    assert.deepEqual(names, ["玉圭 · 神祖面紋", "玉圭 · 鷹紋"]);
    assert.equal(V.displayName(piece("mao-gong-ding"), COLLECTION), "毛公鼎");
  });
});

test("every starter plan's note is whole in Chinese", () => {
  inChinese(() => [60, 120, 240].forEach(m => {
    const note = V.starterNote(m, V.starterPlan(m, COLLECTION, GALLERIES), COLLECTION, GALLERIES);
    assert.match(note, /件/);
    assert.doesNotMatch(note, /[A-Za-z]|undefined/);
  }));
});

test("every piece has its name, date and story in Chinese", () => {
  COLLECTION.forEach(p => {
    const s = STORIES[p.id];
    [p.zh, p.dateZh, p.exZh, p.lineZh, s.introZh, s.moreZh, s.lookZh].forEach(v => assert.match(v || "", /[一-鿿]/, p.id));
    assert.match(s.urlZh, /^https:\/\//, p.id);
    assert.doesNotMatch(s.urlZh, /lang=2|[?&]l=2/, `${p.id}: the Chinese link opens the museum's English page`);
    // the site isn't the museum, so it never speaks as it
    assert.doesNotMatch([p.lineZh, s.introZh, s.moreZh, s.lookZh].join(""), /本院/, p.id);
  });
});

test("every page says everything in both languages", () => {
  ["index.html", "discover.html", "guide.html"].forEach(file => {
    const html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    const count = re => (html.match(re) || []).length;
    assert.ok(count(/data-l="en"/g) > 5, file);
    assert.match(html, /<title data-zh-text="[^"]*[一-鿿]/);
    // every label read aloud has a Chinese one beside it
    (html.match(/<[^>]*aria-label="[^>]*>/g) || []).forEach(tag => assert.match(tag, /data-zh-label=|data-l="/, tag));
    assert.match(html, /學生獨立製作/);
    assert.match(html, /independent student/i);
  });
});

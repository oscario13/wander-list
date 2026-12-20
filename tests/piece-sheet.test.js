/*
  "About this piece": every piece has its story, run with: node tests/piece-sheet.test.js
*/
const assert = require("assert");
const COLLECTION = require("../js/collection.js");
const STORIES = require("../js/stories.js");
const { neighbours, text } = require("../js/piece-sheet.js");
const { DETAILS, sizeWords, closeUp } = require("../js/details.js");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error(`✗ ${name}\n  ${e.message}`); process.exitCode = 1; }
}

test("68 pieces, each with a unique id", () => {
  assert.strictEqual(COLLECTION.length, 68);
  assert.strictEqual(new Set(COLLECTION.map(p => p.id)).size, 68);
});

test("every piece has its story, its story in Chinese and what to look for", () => {
  COLLECTION.forEach(p => {
    const s = STORIES[p.id];
    assert.ok(s, p.id);
    ["intro", "more", "look", "introZh", "moreZh", "lookZh"].forEach(k => assert.ok(s[k] && s[k].length > 10, `${p.id}.${k}`));
  });
});

test("no story is left over for a piece that isn't there", () => {
  const ids = new Set(COLLECTION.map(p => p.id));
  Object.keys(STORIES).forEach(id => assert.ok(ids.has(id), id));
});

test("every piece links to the museum's own page, in English and in Chinese", () => {
  COLLECTION.forEach(p => {
    const s = STORIES[p.id];
    assert.match(s.url, /^https:\/\/(theme\.npm\.edu\.tw|www\.npm\.gov\.tw)\//, p.id);
    assert.match(s.urlZh, /^https:\/\/(theme\.npm\.edu\.tw|www\.npm\.gov\.tw)\//, p.id);
    assert.notStrictEqual(s.url, s.urlZh, p.id);
  });
});

test("the English story is in English and the Chinese one in Chinese", () => {
  const han = /[一-鿿]/;
  COLLECTION.forEach(p => {
    const s = STORIES[p.id];
    assert.ok(han.test(s.introZh) && han.test(s.lookZh), p.id);
    assert.ok(/[a-z]{3}/.test(s.intro) && /[a-z]{3}/.test(s.look), p.id);
  });
});

test("every piece has its size, in both languages, and an Open Data record", () => {
  assert.deepStrictEqual(Object.keys(DETAILS).sort(), COLLECTION.map(p => p.id).sort());
  COLLECTION.forEach(p => {
    const d = DETAILS[p.id];
    const [h, w, kind] = d.size;
    assert.ok(h > 0 && h < 100 && (w === null || (w > 0 && w < 100)) && "tldrb".includes(kind), p.id);
    assert.match(sizeWords(p.id, false), /^[\d.]+ cm /, p.id);
    assert.match(sizeWords(p.id, true), /[\d.]+公分/, p.id);
    assert.ok(Number.isInteger(d.record) && /^[故中購贈]./.test(d.no), p.id);
    assert.match(closeUp(p.id), /^https:\/\/digitalarchive\.npm\.gov\.tw\/opendata\//, p.id);
  });
  assert.strictEqual(new Set(Object.values(DETAILS).map(d => d.record)).size, 68);
});

test("sizes read naturally for a round, flat or hanging piece", () => {
  assert.strictEqual(sizeWords("mao-gong-ding", false), "53.8 cm tall, 47 cm wide");
  assert.strictEqual(sizeWords("ya-qin-zun", true), "高28公分");
  assert.strictEqual(sizeWords("jade-gui", false), "24.6 cm long, 7 cm wide");
  assert.strictEqual(sizeWords("tlv-mirror", true), "直徑16.6公分");
  assert.match(sizeWords("ivory-ball", false), /ball is 10.1 cm across/);
  assert.match(sizeWords("zifan-bells", true), /（最大的一口）$/);
  assert.strictEqual(sizeWords("nothing", false), "");
});

test("the stories don't claim what only the museum can say: what is on display today, or a price", () => {
  Object.entries(STORIES).forEach(([id, s]) => assert.ok(!/on display today|NT\$|opening hours|今天展出/.test(Object.values(s).join(" ")), id));
});

test("each card's line is the start of its story", () => {
  COLLECTION.forEach(p => {
    assert.ok(STORIES[p.id].intro.startsWith(p.line), p.id);
    assert.ok(STORIES[p.id].introZh.startsWith(p.lineZh), p.id);
  });
});

test("the ring and the rest of the site call a piece the same thing, in the same room", () => {
  global.window = {};
  require("../js/pieces.js");
  window.PIECES.forEach(r => {
    const p = COLLECTION.find(x => x.id === r.id);
    ["name", "zh", "floor", "room"].forEach(k => assert.strictEqual(String(r[k]), String(p[k]), `${r.id}.${k}`));
  });
  delete global.window;
});
test("every photo has its edge colours, measured", () => {
  const EDGES = require("../js/photo-edges.js");
  COLLECTION.forEach(p => assert.match(EDGES[p.id] || "", /^(#[0-9a-f]{6} ?){6}$/, p.id));
});

test("text() picks the language", () => {
  assert.strictEqual(text("mao-gong-ding", "en").intro, STORIES["mao-gong-ding"].intro);
  assert.strictEqual(text("mao-gong-ding", "zh").look, STORIES["mao-gong-ding"].lookZh);
  assert.strictEqual(text("mao-gong-ding", "zh").url, STORIES["mao-gong-ding"].urlZh);
  assert.strictEqual(text("nothing", "en"), null);
});

test("next and previous stay in the piece's own gallery and go round", () => {
  const bronzes = COLLECTION.filter(p => p.ex === COLLECTION[0].ex);
  const first = neighbours(bronzes[0].id, COLLECTION);
  assert.strictEqual(first.prev.id, bronzes[bronzes.length - 1].id);
  assert.strictEqual(first.next.id, bronzes[1].id);
  assert.strictEqual(first.at, 1);
  assert.strictEqual(first.count, bronzes.length);
  const last = neighbours(bronzes[bronzes.length - 1].id, COLLECTION);
  assert.strictEqual(last.next.id, bronzes[0].id);
  COLLECTION.forEach(p => {
    const n = neighbours(p.id, COLLECTION);
    assert.strictEqual(n.prev.ex, p.ex);
    assert.strictEqual(n.next.ex, p.ex);
  });
});

test("neighbours() of an unknown piece is null", () => assert.strictEqual(neighbours("nothing", COLLECTION), null));

console.log(process.exitCode ? `${passed} passed, some failed` : `${passed} passed`);

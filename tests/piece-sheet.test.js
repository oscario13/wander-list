/*
  "About this piece": every piece has its story, run with: node tests/piece-sheet.test.js
*/
const assert = require("assert");
const COLLECTION = require("../js/collection.js");
const STORIES = require("../js/stories.js");
const { neighbours, text } = require("../js/piece-sheet.js");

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

test("six pieces have no open photo, and they're the six from v1", () => {
  const none = COLLECTION.filter(p => p.photo === false).map(p => p.id).sort();
  assert.deepStrictEqual(none, ["cloisonne-lotus-box", "coral-kuixing", "eight-trigram-vase", "hui-snake-ding", "lotus-leaf-wash", "red-glaze-zun"]);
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
  COLLECTION.filter(p => p.photo !== false).forEach(p => assert.match(EDGES[p.id] || "", /^(#[0-9a-f]{6} ?){6}$/, p.id));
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

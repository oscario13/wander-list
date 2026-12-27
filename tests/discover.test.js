/*
  Discover's matching, run with: node tests/discover.test.js
*/
const assert = require("assert");
const { search, surprise, parse, outOfScope } = require("../js/discover.js");
const COLLECTION = require("../js/collection.js");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error(`✗ ${name}\n  ${e.message}`); process.exitCode = 1; }
}
const ids = r => r.pieces.map(p => p.id);

test("every piece has a photo, in images/ or on the museum's image server, and tags", () => {
  const fs = require("fs"), path = require("path");
  const hosted = fs.readFileSync(path.join(__dirname, "../js/photo.js"), "utf8").match(/MUSEUM_HOSTED = [^;]*/)[0];
  COLLECTION.forEach(p => {
    const file = fs.existsSync(path.join(__dirname, "..", "images", `${p.id}.jpg`));
    assert.ok(file !== hosted.includes(`"${p.id}":`), p.id);   // one or the other, not both
    assert.ok(p.tags.length > 0, p.id);
  });
});
test("a room number finds what's in that room", () => {
  const in305 = COLLECTION.filter(p => p.room === "305").map(p => p.id).sort();
  ["305", "Room 305", "305陳列室", "305室"].forEach(q => assert.deepStrictEqual(ids(search(q)).sort(), in305, q));
  assert.strictEqual(search("dragons 205").pieces[0].room, "205");
  assert.strictEqual(outOfScope("302"), "famous");
  assert.deepStrictEqual(ids(search("999")), []);
});
test("jade finds only jades", () => {
  const r = search("jade");
  assert.ok(r.pieces.length >= 8);
  assert.ok(r.pieces.every(p => p.tags.includes("jade")));
});
test("Chinese 玉 finds the same jades as English jade", () => {
  assert.deepStrictEqual(ids(search("玉")).sort(), ids(search("jade")).sort());
});
test("象牙 means ivory, not elephant", () => {
  const r = search("象牙");
  assert.strictEqual(r.pieces[0].id, "ivory-ball");
  assert.ok(!ids(r).includes("elephant-zun"));
});
test("plurals and stop words fold away: 'show me tiny carvings'", () => {
  assert.deepStrictEqual(parse("show me tiny carvings").tags.sort(), ["carving", "tiny"]);
  const r = search("show me tiny carvings");
  assert.ok(["ivory-ball", "bamboo-monkey-horse"].includes(r.pieces[0].id));
});
test("'for kids' finds kid-friendly pieces", () => {
  const r = search("for kids");
  assert.ok(r.pieces.length >= 6);
  assert.ok(r.pieces.every(p => p.tags.includes("kids")));
});
test("pieces matching more of the words rank first", () => {
  const r = search("gold dragon");
  const top = r.pieces[0];
  assert.ok(top.tags.includes("gold") || top.tags.includes("dragon"));
  const both = r.pieces.filter(p => p.tags.includes("gold") && p.tags.includes("dragon"));
  both.forEach(p => assert.ok(ids(r).indexOf(p.id) < ids(r).indexOf(r.pieces.find(q => !(q.tags.includes("gold") && q.tags.includes("dragon"))).id)));
});
test("a word that's only in a name still matches", () => {
  assert.ok(ids(search("polo")).includes("tang-lady-polo"));
  assert.ok(ids(search("Mao")).includes("mao-gong-ding"));
  assert.ok(ids(search("毛公")).includes("mao-gong-ding"));
});
test("a typo gets nearby suggestions instead of nothing", () => {
  const r = search("dragn");
  assert.strictEqual(r.pieces.length, 0);
  assert.ok(r.suggestions.includes("dragon"));
});
test("empty and junk queries return nothing, without throwing", () => {
  assert.strictEqual(search("").pieces.length, 0);
  assert.strictEqual(search("   ").pieces.length, 0);
  assert.strictEqual(search("<zzqx>").pieces.length, 0);
  assert.strictEqual(search(null).pieces.length, 0);
});
test("a dynasty finds the pieces whose date names it, in English and Chinese", () => {
  const dated = re => COLLECTION.filter(p => re.test(p.date)).map(p => p.id).sort();
  [["Qing", /\bQing\b/], ["清", /\bQing\b/], ["Ming dynasty", /\bMing\b/], ["明朝", /\bMing\b/], ["Shang", /\bShang\b/], ["商", /\bShang\b/], ["宋", /\bSong\b/]]
    .forEach(([q, re]) => assert.deepStrictEqual(ids(search(q)).sort(), dated(re), q));
  assert.ok(!ids(search("周")).includes("bovet-watch"), "周圍 isn't the Zhou dynasty");
});
test("English matches whole words, and short names count", () => {
  assert.ok(!ids(search("Ming")).includes("qianlong-vase"), "swimming isn't Ming");
  assert.deepStrictEqual(ids(search("Ru")), ["ru-narcissus-bowl"]);
});
test("a piece that answers every word comes before one that answers some", () => {
  assert.strictEqual(ids(search("chicken cup"))[0], "doucai-chicken-cup");
  assert.strictEqual(ids(search("Tang horse"))[0], "tang-lady-polo");
});
test("Chinese words aren't split into unrelated characters", () => {
  ["白菜", "翠玉白菜", "肉形石", "山水畫"].forEach(q => assert.deepStrictEqual(ids(search(q)), [], q));
  assert.strictEqual(ids(search("金魚"))[0], "qianlong-vase");
  assert.ok(search("金魚").pieces.every(p => p.tags.includes("fish")));
  assert.ok(search("白瓷").pieces.every(p => p.tags.includes("white") && p.tags.includes("ceramics")));
});
test("surprise gives distinct pieces, the number asked for", () => {
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const s = surprise(7, rnd);
  assert.strictEqual(s.length, 7);
  assert.strictEqual(new Set(s.map(p => p.id)).size, 7);
});

test("the two famous pieces get pointed to the note about them, not 'nothing found'", () => {
  ["cabbage", "Jadeite Cabbage", "meat", "meat-shaped stone", "jadeite", "白菜", "翠玉白菜", "肉形石"].forEach(q =>
    assert.strictEqual(outOfScope(q), "famous", q));
});
test("paintings and calligraphy are said to be outside this guide", () => {
  ["painting", "paintings", "Song paintings", "calligraphy", "書畫", "書法", "繪畫"].forEach(q =>
    assert.strictEqual(outOfScope(q), "paintings", q));
});
test("ordinary searches aren't out of scope, even near those words", () => {
  ["jade", "dragons", "painted enamel", "畫琺瑯", "inscriptions", "", null].forEach(q =>
    assert.strictEqual(outOfScope(q), null, String(q)));
});
test("calligraphy no longer quietly turns into bronze inscriptions", () => {
  assert.ok(!parse("calligraphy").tags.includes("writing"));
  assert.ok(!parse("書法").tags.includes("writing"));
});

test("two words find only pieces that have both, the rest wait in partial", () => {
  assert.deepStrictEqual(ids(search("jade dragon")).sort(), ["dragon-phoenix-jade", "pig-dragon"]);
  assert.ok(search("jade dragon").partial.length > 0);
  assert.deepStrictEqual(ids(search("chicken cup")), ["doucai-chicken-cup"]);
  assert.deepStrictEqual(ids(search("revolving vase")), ["qianlong-vase"]);
});
test("blue and white is the porcelain, not anything blue or white", () => {
  assert.deepStrictEqual(ids(search("blue and white")), ["blue-white-flask"]);
  assert.deepStrictEqual(ids(search("青花")), ["blue-white-flask"]);
});
test("a word still being typed finds what it starts", () => {
  assert.deepStrictEqual(ids(search("drag")).sort(), ids(search("dragon")).sort());
  assert.strictEqual(ids(search("zon"))[0], "zhou-bell");
});
test("a word only in a piece's story still finds it", () => {
  assert.ok(ids(search("bear")).includes("pig-dragon"));
});

console.log(`${passed} passed${process.exitCode ? ", some failed" : ""}`);

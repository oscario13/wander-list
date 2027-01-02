// node tests/compat.test.js — nothing an older phone (iOS 14 or 15) can't read
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let passed = 0;
const test = (name, fn) => { fn(); passed++; };
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const scripts = ["js", "js/i18n"].flatMap(dir => fs.readdirSync(path.join(ROOT, dir)).filter(f => f.endsWith(".js")).map(f => `${dir}/${f}`));

// each of these is a syntax error there, which stops the whole file from running, or a missing method
const TOO_NEW = {
  "regex lookbehind (Safari 16.4)": /\(\?<[=!]/,
  "static class block (16.4)": /\bstatic\s*\{/,
  "Array.at (15.4)": /\.at\(-?\d/,
  "findLast (15.4)": /\.findLast(Index)?\(/,
  "structuredClone (15.4)": /\bstructuredClone\(/,
  "Object.hasOwn (15.4)": /\bObject\.hasOwn\(/,
  "toSorted and friends (16)": /\.to(Sorted|Reversed|Spliced)\(/,
  "Object.groupBy (17.4)": /\bObject\.groupBy\(/
};
test("no script uses syntax or methods an older phone lacks", () => {
  scripts.forEach(f => Object.entries(TOO_NEW).forEach(([what, pattern]) => assert.ok(!pattern.test(read(f)), `${f}: ${what}`)));
});

test("every page loads the stand-ins before any other script", () => {
  ["index.html", "discover.html", "guide.html"].forEach(f => {
    const first = read(f).match(/<script src="([^"]+)"/)[1];
    assert.strictEqual(first, "js/compat.js", f);
    assert.ok(read(f).includes('href="css/compat.css"'), f);
  });
});

test("a room number is still found, and only a whole one", () => {
  const { search } = require("../js/discover.js");
  const rooms = q => new Set(search(q).pieces.map(p => p.room));
  ["305", "room 305", "Room305", "305陳列室"].forEach(q => assert.deepStrictEqual([...rooms(q)], ["305"], q));
  assert.notDeepStrictEqual([...rooms("1305")], ["305"]);
});
test("no stylesheet uses inset or shares a rule with ::backdrop, which older phones drop", () => {
  fs.readdirSync(path.join(ROOT, "css")).forEach(f => {
    const css = read(`css/${f}`).replace(/\/\*[\s\S]*?\*\//g, "");
    assert.ok(!/(^|[\s;{])inset\s*:/.test(css), `${f}: inset`);
    (css.match(/[^{}]+(?=\{)/g) || []).filter(s => s.includes("::backdrop")).forEach(s =>
      assert.ok(s.split(",").every(one => one.includes("::backdrop")) || f === "glide.css", `${f}: ${s.trim()}`));
  });
});
console.log(`compat: ${passed} passed`);

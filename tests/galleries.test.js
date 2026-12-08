// node tests/galleries.test.js — the must-see lists point at real pieces
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const COLLECTION = require("../js/collection.js");
const { GALLERIES, MUST_COUNT, gallery, step, byRoom, pickedIn } = require("../js/galleries.js");

let passed = 0;
const test = (name, fn) => { fn(); passed++; };

test("there are four galleries", () => assert.strictEqual(GALLERIES.length, 4));

test("stepping past the last must-see comes back to the first", () => assert.strictEqual(step(4, 1, 5), 0));
test("stepping back from the first goes to the last", () => assert.strictEqual(step(0, -1, 5), 4));
test("stepping in the middle just moves one", () => assert.strictEqual(step(2, 1, 5), 3));

for (const g of GALLERIES) {
  test(`${g.id}: five must-sees, all real, one gallery`, () => {
    const info = gallery(g.id, COLLECTION);
    assert.strictEqual(info.mustPieces.length, MUST_COUNT, `${g.id} has ${info.mustPieces.length}`);
    const exs = new Set(info.mustPieces.map(p => p.ex));
    assert.strictEqual(exs.size, 1, `${g.id} mixes galleries: ${[...exs]}`);
    info.mustPieces.forEach(p => assert.ok(fs.existsSync(path.join(__dirname, "..", "images", `${p.id}.jpg`)), p.id));
  });
  test(`${g.id}: the rest is the same gallery, without the must-sees`, () => {
    const info = gallery(g.id, COLLECTION);
    assert.ok(info.rest.length > 0);
    info.rest.forEach(p => {
      assert.strictEqual(p.ex, info.mustPieces[0].ex);
      assert.ok(!g.must.includes(p.id));
    });
  });
}

test("every piece belongs to exactly one gallery", () => {
  const seen = GALLERIES.flatMap(g => { const i = gallery(g.id, COLLECTION); return [...i.mustPieces, ...i.rest].map(p => p.id); });
  assert.strictEqual(new Set(seen).size, seen.length);
  assert.strictEqual(seen.length, COLLECTION.length);
});

test("an unknown gallery gives nothing", () => assert.strictEqual(gallery("nope", COLLECTION), null));

// ---- picking inside a gallery ----

test("the rest of a gallery is grouped by room, rooms in order", () => {
  const rooms = byRoom(gallery("bronze", COLLECTION).rest);
  assert.deepStrictEqual(rooms.map(r => r.room), ["305", "307"]);
});
test("grouping by room keeps every piece once", () => {
  const rest = gallery("clay", COLLECTION).rest;
  const flat = byRoom(rest).flatMap(r => r.pieces);
  assert.strictEqual(flat.length, rest.length);
  assert.strictEqual(new Set(flat.map(p => p.id)).size, rest.length);
});
test("grouping by room leaves the list it was given alone", () => {
  const rest = gallery("bronze", COLLECTION).rest;
  const ids = rest.map(p => p.id);
  byRoom(rest);
  assert.deepStrictEqual(rest.map(p => p.id), ids);
});
test("nothing to group gives no rooms", () => assert.deepStrictEqual(byRoom([]), []));
test("picked counts only this gallery's pieces", () => {
  const g = gallery("jade", COLLECTION);
  const other = gallery("bronze", COLLECTION).mustPieces[0].id;
  const picked = [g.mustPieces[0].id, g.rest[0].id, other];
  assert.deepStrictEqual(pickedIn(g, picked), { must: 1, all: 2, total: g.mustPieces.length + g.rest.length });
});

console.log(`${passed} passed`);

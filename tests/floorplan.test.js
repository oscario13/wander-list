// node tests/floorplan.test.js — the Visual guide's floor plan is the museum's real one
const assert = require("assert");
const F = require("../js/floorplan.js");
const COLLECTION = require("../js/collection.js");
const { GALLERIES } = require("../js/galleries.js");

let passed = 0;
const test = (name, fn) => { fn(); passed++; };

// the rooms on the museum's Exhibition Floor Plan for Exhibition Hall I, checked 23 December 2026
const ROOMS = {
  1: "101 102 103 104 105 106 107 108",
  2: "201 202 203 204 205 206 207 208 210 212",
  3: "300 301 302 303 304 305 306 307 308"
};
// which rooms the museum lists for each permanent exhibition in this guide
const EXHIBITION_ROOMS = { bronze: "305 307", jade: "306 308", clay: "201 205 207", curio: "106" };

for (const f of F.FLOORS) {
  test(`${f}F is a full grid`, () => {
    const g = F.grid(f);
    assert.strictEqual(g.length, F.H);
    g.forEach((row, y) => assert.strictEqual(row.length, F.W, `row ${y}`));
  });
  test(`${f}F has exactly the museum's rooms`, () => assert.strictEqual(F.roomsOn(f).join(" "), ROOMS[f]));
  test(`${f}F has halls`, () => assert.ok(F.areas(f).hall));
  test(`${f}F: every room's number sits inside the room`, () => {
    for (const r of F.roomsOn(f)) {
      const a = F.areas(f)[r];
      assert.ok(a.cells.some(([x, y]) => x === a.label.x && y === a.label.y), r);
    }
  });
}

test("each gallery lists the rooms the museum gives its exhibition", () => {
  for (const g of GALLERIES) assert.strictEqual(F.roomsOf(g).join(" "), EXHIBITION_ROOMS[g.id], g.id);
});
test("each gallery's rooms are on its floor of the plan", () => {
  for (const g of GALLERIES) for (const r of F.roomsOf(g)) assert.ok(F.areas(g.floor)[r], `${g.id} ${r}`);
});
test("every piece's room is a gold room on its floor", () => {
  for (const p of COLLECTION) assert.ok(F.openRooms(p.floor, GALLERIES).has(p.room), `${p.id} in ${p.room}`);
});
test("gold rooms are only the permanent exhibitions'", () => {
  assert.deepStrictEqual([...F.openRooms(3, GALLERIES)].sort(), ["305", "306", "307", "308"]);
  assert.deepStrictEqual([...F.openRooms(2, GALLERIES)].sort(), ["201", "205", "207"]);
  assert.deepStrictEqual([...F.openRooms(1, GALLERIES)].sort(), ["106"]);
});

// the building as it is: the wings, and which side each exhibition is on
const mid = (f, r) => { const a = F.areas(f)[r]; return (a.x0 + a.x1) / 2; };
test("3F: bronzes on the east side, jades on the west", () => {
  assert.ok(mid(3, "305") > mid(3, "hall") && mid(3, "307") > mid(3, "hall"));
  assert.ok(mid(3, "306") < mid(3, "hall") && mid(3, "308") < mid(3, "hall"));
});
test("2F: the clay rooms on the east side", () => ["201", "205", "207"].forEach(r => assert.ok(mid(2, r) > mid(2, "hall"), r)));
test("1F: Room 106 on the west side", () => assert.ok(mid(1, "106") < mid(1, "hall")));
test("the long wings reach south past the halls", () => {
  for (const [f, r] of [[3, "305"], [3, "306"], [2, "205"], [2, "210"], [1, "105"]]) assert.ok(F.areas(f)[r].y1 > F.areas(f).hall.y1, `${f} ${r}`);
});

test("rooms kept as text or as a list read the same", () => {
  assert.deepStrictEqual(F.roomsOf({ rooms: "201 · 205 · 207" }), ["201", "205", "207"]);
  assert.deepStrictEqual(F.roomsOf({ rooms: ["106"] }), ["106"]);
});
test("run-length rows decode", () => assert.strictEqual(F.decodeRow("3a.2b", { a: "101", b: "hall" }).join(), "101,101,101,,hall,hall"));
test("a floor that isn't there gives nothing", () => { assert.strictEqual(F.grid(4), null); assert.deepStrictEqual(F.areas(4), {}); });


// landmarks: where the museum's plan draws its stairs, lifts, toilets and the Entrance Hall
const KINDS = ["entrance", "info", "stairs", "escalator", "lift", "wc", "cafe", "shop"];
for (const f of F.FLOORS) {
  test(`${f}F landmarks stand in halls or service areas, never in a room`, () => {
    const g = F.grid(f);
    for (const m of F.landmarks(f)) {
      const cell = g[Math.floor(m.y)][Math.floor(m.x)];
      assert.ok(cell === "hall" || cell === "svc", `${f}F ${m.kind} at ${m.x},${m.y} is on ${cell}`);
      assert.ok(KINDS.includes(m.kind), m.kind);
      assert.ok(m.en && m.zh, `${f}F ${m.kind} says what it is in both languages`);
    }
  });
  test(`${f}F has stairs, lifts and toilets`, () => {
    const kinds = F.landmarks(f).map(m => m.kind);
    for (const k of ["stairs", "lift", "wc"]) assert.ok(kinds.includes(k), `${f}F ${k}`);
  });
  test(`${f}F keeps both side towers, with their stairs and lifts`, () => {
    const lifts = F.landmarks(f).filter(m => m.kind === "lift" && /1F.3F|1樓至3樓/.test(m.en + m.zh));
    assert.strictEqual(lifts.length, 2, `${f}F 1F–3F lifts`);
    assert.ok(lifts.some(m => m.x < 40) && lifts.some(m => m.x > 85), `${f}F one west, one east`);
  });
}
test("only 1F has the Entrance Hall, the information desk and the way down to B1F", () => {
  assert.deepStrictEqual(F.FLOORS.filter(f => F.landmarks(f).some(m => m.kind === "entrance")), [1]);
  assert.deepStrictEqual(F.FLOORS.filter(f => F.landmarks(f).some(m => m.kind === "info")), [1]);
  assert.ok(F.landmarks(1).some(m => m.kind === "escalator" && /B1F/.test(m.en)));
});
test("the Entrance Hall is south of the halls' middle, between the wings", () => {
  const e = F.landmarks(1).find(m => m.kind === "entrance");
  assert.ok(e.y > F.areas(1)["107"].y0 && e.x > F.areas(1)["108"].x1 && e.x < F.areas(1)["107"].x0);
});
test("a missing floor has no landmarks", () => assert.deepStrictEqual(F.landmarks(9), []));

// the route map's clear middle of each room, where its stop numbers go
for (const f of F.FLOORS) {
  test(`${f}F: every room's clear middle is all that room and holds its number`, () => {
    for (const r of F.roomsOn(f)) {
      const rect = F.freeRect(f, r), a = F.areas(f)[r], g = F.grid(f);
      for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) assert.strictEqual(g[y][x], r, `${r} at ${x},${y}`);
      assert.ok(a.label.x >= rect.x && a.label.x < rect.x + rect.w && a.label.y >= rect.y && a.label.y < rect.y + rect.h, r);
    }
  });
}
test("every piece's room is on its floor's plan, so the route map can mark it", () => {
  for (const p of COLLECTION) assert.ok(F.freeRect(p.floor, p.room), `${p.id}: ${p.floor}F ${p.room}`);
});
test("a room that isn't on a floor has no clear middle", () => assert.strictEqual(F.freeRect(3, "999"), null));

console.log(`floorplan: ${passed} passed`);

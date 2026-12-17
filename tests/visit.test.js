// node tests/visit.test.js — the visit planner's pure logic: order, time, starter plans, share links
const assert = require("assert");
const COLLECTION = require("../js/collection.js");
const { GALLERIES } = require("../js/galleries.js");
const V = require("../js/visit.js");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error(`✗ ${name}\n  ${e.message}`); process.exitCode = 1; }
}
const byId = id => COLLECTION.find(p => p.id === id);
const ids = list => list.map(p => p.id);

// ---- keeping the list clean ----

test("sanitize keeps real ids once each, in order, and drops the rest", () => {
  assert.deepStrictEqual(
    V.sanitize(["pig-dragon", "nope", "pig-dragon", 42, null, "ivory-ball", "<script>"], COLLECTION),
    ["pig-dragon", "ivory-ball"]
  );
});
test("sanitize copes with things that aren't lists", () => {
  assert.deepStrictEqual(V.sanitize(null, COLLECTION), []);
  assert.deepStrictEqual(V.sanitize("pig-dragon", COLLECTION), []);
  assert.deepStrictEqual(V.sanitize({ length: 2 }, COLLECTION), []);
});
test("adding, removing and toggling return new lists and leave the old one alone", () => {
  const a = Object.freeze(["pig-dragon"]);
  const b = V.addId(a, "ivory-ball");
  assert.deepStrictEqual(b, ["pig-dragon", "ivory-ball"]);
  assert.deepStrictEqual(a, ["pig-dragon"]);
  assert.strictEqual(V.addId(b, "ivory-ball"), b, "adding what's there changes nothing");
  assert.deepStrictEqual(V.removeId(b, "pig-dragon"), ["ivory-ball"]);
  assert.deepStrictEqual(V.toggleId(b, "pig-dragon"), ["ivory-ball"]);
  assert.deepStrictEqual(V.toggleId(["ivory-ball"], "pig-dragon"), ["ivory-ball", "pig-dragon"]);
});

// ---- the route ----

test("the route goes top floor down", () => {
  const r = V.route(["ivory-ball", "ru-narcissus-bowl", "mao-gong-ding"], COLLECTION, GALLERIES);
  assert.deepStrictEqual(r.map(p => p.floor), [3, 2, 1]);
});
test("within a floor, rooms go up", () => {
  const in307 = COLLECTION.find(p => p.room === "307").id;
  const r = V.route([in307, "pig-dragon", "mao-gong-ding"], COLLECTION, GALLERIES);
  assert.deepStrictEqual(r.map(p => p.room), ["305", "306", "307"]);
});
test("within a room, the must-sees come in their gallery order, others after", () => {
  const other = COLLECTION.find(p => p.room === "305" && !GALLERIES[0].must.includes(p.id));
  const r = V.route([other.id, "zhou-bell", "mao-gong-ding", "sanshi-pan"], COLLECTION, GALLERIES);
  assert.deepStrictEqual(ids(r), ["mao-gong-ding", "sanshi-pan", "zhou-bell", other.id]);
});
test("the route ignores ids that aren't pieces", () => {
  assert.deepStrictEqual(ids(V.route(["nope", "pig-dragon"], COLLECTION, GALLERIES)), ["pig-dragon"]);
});

// ---- the rough time ----

test("one piece is just the time at it", () => {
  assert.strictEqual(V.plan(["pig-dragon"], COLLECTION, GALLERIES).minutes, V.TIME.PER_PIECE);
});
test("two pieces in one room add no walking", () => {
  assert.strictEqual(V.plan(["mao-gong-ding", "sanshi-pan"], COLLECTION, GALLERIES).minutes, 2 * V.TIME.PER_PIECE);
});
test("another room on the same floor adds a walk between rooms", () => {
  assert.strictEqual(V.plan(["mao-gong-ding", "pig-dragon"], COLLECTION, GALLERIES).minutes, 2 * V.TIME.PER_PIECE + V.TIME.BETWEEN_ROOMS);
});
test("another floor adds a floor change instead", () => {
  assert.strictEqual(V.plan(["pig-dragon", "ivory-ball"], COLLECTION, GALLERIES).minutes, 2 * V.TIME.PER_PIECE + V.TIME.FLOOR_CHANGE);
});
test("the plan numbers its stops and splits them by floor, and the floors add up to the total", () => {
  const p = V.plan(["ivory-ball", "pig-dragon", "mao-gong-ding", "ru-narcissus-bowl"], COLLECTION, GALLERIES);
  assert.deepStrictEqual(p.stops.map(s => s.n), [1, 2, 3, 4]);
  assert.deepStrictEqual(p.floors.map(f => f.floor), [3, 2, 1]);
  assert.deepStrictEqual(p.floors[0].stops.map(s => s.piece.id), ["mao-gong-ding", "pig-dragon"]);
  assert.deepStrictEqual(p.floors[0].rooms, ["305", "306"]);
  assert.strictEqual(p.floors.reduce((t, f) => t + f.minutes, 0), p.minutes);
});
test("an empty plan takes no time", () => {
  const p = V.plan([], COLLECTION, GALLERIES);
  assert.strictEqual(p.minutes, 0);
  assert.deepStrictEqual(p.floors, []);
});
test("times read roughly, in fives", () => {
  assert.strictEqual(V.formatDuration(0), "0 min");
  assert.strictEqual(V.formatDuration(4), "~5 min");
  assert.strictEqual(V.formatDuration(33), "~35 min");
  assert.strictEqual(V.formatDuration(60), "~1 h");
  assert.strictEqual(V.formatDuration(71), "~1 h 10");
  assert.strictEqual(V.formatDuration(102), "~1 h 40");
  assert.strictEqual(V.formatDuration(-3), "0 min");
  assert.strictEqual(V.formatDuration(NaN), "0 min");
});

// ---- starter plans ----

for (const minutes of [60, 120]) {
  test(`a ${minutes}-minute starter plan fits, and is all must-sees`, () => {
    const picked = V.starterPlan(minutes, COLLECTION, GALLERIES);
    const must = new Set(GALLERIES.flatMap(g => g.must));
    assert.ok(picked.length > 0);
    assert.ok(picked.every(id => must.has(id)));
    assert.strictEqual(new Set(picked).size, picked.length);
    assert.ok(V.plan(picked, COLLECTION, GALLERIES).minutes <= minutes);
  });
}
test("a starter plan starts with each gallery's best-known piece", () => {
  const picked = V.starterPlan(60, COLLECTION, GALLERIES);
  GALLERIES.forEach(g => assert.ok(picked.includes(g.must[0]), g.must[0]));
});
test("a longer visit gets more pieces", () => {
  const n = m => V.starterPlan(m, COLLECTION, GALLERIES).length;
  assert.ok(n(60) < n(120));
  assert.ok(n(120) <= n(240));
});
test("the three starter plans are really different: some, all, then more than the must-sees", () => {
  const must = GALLERIES.flatMap(g => g.must);
  const hour = V.starterPlan(60, COLLECTION, GALLERIES);
  const two = V.starterPlan(120, COLLECTION, GALLERIES);
  const half = V.starterPlan(240, COLLECTION, GALLERIES);
  assert.ok(hour.length < must.length, "an hour can't fit every must-see");
  assert.deepStrictEqual([...two].sort(), [...must].sort(), "two hours is exactly the must-sees");
  assert.ok(must.every(id => half.includes(id)), "half a day keeps every must-see");
  assert.ok(half.length > must.length + 10, "half a day adds a good number of other pieces");
  assert.ok(V.plan(half, COLLECTION, GALLERIES).minutes <= 240);
  assert.strictEqual(new Set(half).size, half.length);
});
test("half a day's extra pieces come from all four galleries, the famous ones first", () => {
  const must = new Set(GALLERIES.flatMap(g => g.must));
  const extras = V.starterPlan(240, COLLECTION, GALLERIES).filter(id => !must.has(id)).map(byId);
  const exs = new Set(GALLERIES.map(g => byId(g.must[0]).ex));
  exs.forEach(ex => assert.ok(extras.some(p => p.ex === ex), ex));
  COLLECTION.filter(p => !must.has(p.id) && p.tags.includes("famous"))
    .forEach(p => assert.ok(extras.includes(p), `${p.id} is famous, so it goes in`));
});
test("half a day reaches every room in the four galleries", () => {
  const rooms = new Set(V.starterPlan(240, COLLECTION, GALLERIES).map(id => byId(id).room));
  new Set(COLLECTION.map(p => p.room)).forEach(r => assert.ok(rooms.has(r), `room ${r}`));
});
test("a starter note says what the plan is and how long it takes", () => {
  const two = V.starterPlan(120, COLLECTION, GALLERIES);
  assert.strictEqual(V.starterNote(120, two, COLLECTION, GALLERIES),
    "A 2-hour starter: the 20 must-sees, ~1 h 35. Add or remove anything.");
  const hour = V.starterPlan(60, COLLECTION, GALLERIES);
  assert.match(V.starterNote(60, hour, COLLECTION, GALLERIES),
    new RegExp(`^A 1-hour starter: ${hour.length} of the 20 must-sees, the best known in each gallery, ~`));
  const half = V.starterPlan(240, COLLECTION, GALLERIES);
  assert.match(V.starterNote(240, half, COLLECTION, GALLERIES),
    new RegExp(`^A half-day starter: the 20 must-sees and ${half.length - 20} more pieces from the four galleries, ~`));
});
test("two pieces with the same name are told apart by something true about each", () => {
  const a = V.displayName(byId("jade-gui"), COLLECTION);
  const b = V.displayName(byId("eagle-gui"), COLLECTION);
  assert.notStrictEqual(a, b);
  assert.ok(a.startsWith("Jade Gui Tablet") && b.startsWith("Jade Gui Tablet"));
  assert.ok(!/BCE/.test(a + b), "not by near-identical dates");
  assert.strictEqual(V.displayName(byId("pig-dragon"), COLLECTION), "Jade Pig-dragon");
});
test("an odd or junk time gives no plan", () => {
  assert.deepStrictEqual(V.starterPlan(0, COLLECTION, GALLERIES), []);
  assert.deepStrictEqual(V.starterPlan("lots", COLLECTION, GALLERIES), []);
  assert.deepStrictEqual(V.starterPlan(-60, COLLECTION, GALLERIES), []);
});

// ---- share links ----

test("a share link round-trips", () => {
  const list = ["pig-dragon", "ivory-ball"];
  assert.strictEqual(V.formatShare(list), "#visit=pig-dragon,ivory-ball");
  assert.deepStrictEqual(V.parseShare(V.formatShare(list), COLLECTION), list);
});
test("a share link is never trusted: unknown, repeated and odd ids are dropped", () => {
  assert.deepStrictEqual(V.parseShare("#visit=pig-dragon,evil%3Cb%3E,pig-dragon,,ivory-ball", COLLECTION), ["pig-dragon", "ivory-ball"]);
  assert.deepStrictEqual(V.parseShare("#visit=%E0%A4%A", COLLECTION), []);
});
test("a hash that isn't a visit link gives null", () => {
  assert.strictEqual(V.parseShare("", COLLECTION), null);
  assert.strictEqual(V.parseShare("#discover", COLLECTION), null);
  assert.strictEqual(V.parseShare(undefined, COLLECTION), null);
});
test("a huge share link is cut down to the collection's size", () => {
  const hash = "#visit=" + Array(5000).fill("pig-dragon").join(",");
  assert.deepStrictEqual(V.parseShare(hash, COLLECTION), ["pig-dragon"]);
});

// ---- walking it: ticking pieces off ----

test("with nothing seen, the next stop is the first on the route and all the time is left", () => {
  const picks = ["ivory-ball", "mao-gong-ding", "pig-dragon"];
  const p = V.progress(picks, [], COLLECTION, GALLERIES);
  const plan = V.plan(picks, COLLECTION, GALLERIES);
  assert.strictEqual(p.total, 3);
  assert.strictEqual(p.seen, 0);
  assert.strictEqual(p.next.piece.id, plan.stops[0].piece.id);
  assert.strictEqual(p.next.n, 1);
  assert.strictEqual(p.minutesLeft, plan.minutes);
  assert.strictEqual(p.done, false);
});
test("ticking the first stop moves next on, and the time left shrinks", () => {
  const picks = ["ivory-ball", "mao-gong-ding", "pig-dragon"];
  const plan = V.plan(picks, COLLECTION, GALLERIES);
  const first = plan.stops[0].piece.id;
  const p = V.progress(picks, [first], COLLECTION, GALLERIES);
  assert.strictEqual(p.seen, 1);
  assert.strictEqual(p.next.n, 2);
  assert.ok(p.minutesLeft < plan.minutes);
  assert.strictEqual(p.minutesLeft, V.plan(picks.filter(id => id !== first), COLLECTION, GALLERIES).minutes);
});
test("next is the first stop not yet seen, even if a later one was ticked first", () => {
  const picks = ["ivory-ball", "mao-gong-ding", "pig-dragon"];
  const plan = V.plan(picks, COLLECTION, GALLERIES);
  const p = V.progress(picks, [plan.stops[1].piece.id], COLLECTION, GALLERIES);
  assert.strictEqual(p.next.n, 1);
});
test("seeing everything means done, nothing next and no time left", () => {
  const picks = ["ivory-ball", "pig-dragon"];
  const p = V.progress(picks, picks, COLLECTION, GALLERIES);
  assert.strictEqual(p.done, true);
  assert.strictEqual(p.next, null);
  assert.strictEqual(p.minutesLeft, 0);
});
test("ticks for pieces no longer in the visit, or not real, don't count", () => {
  const p = V.progress(["pig-dragon"], ["ivory-ball", "nope", "pig-dragon", "pig-dragon"], COLLECTION, GALLERIES);
  assert.strictEqual(p.seen, 1);
  assert.strictEqual(p.total, 1);
});
test("a room is finished once every stop in it is seen", () => {
  const picks = ["mao-gong-ding", "pig-dragon"];
  const [a, b] = picks.map(byId);
  assert.notStrictEqual(a.room, b.room, "the test needs two rooms");
  const p = V.progress(picks, ["mao-gong-ding"], COLLECTION, GALLERIES);
  assert.deepStrictEqual(p.roomsDone, [a.room]);
});
test("an empty visit is not done and has nothing next", () => {
  const p = V.progress([], [], COLLECTION, GALLERIES);
  assert.strictEqual(p.total, 0);
  assert.strictEqual(p.done, false);
  assert.strictEqual(p.next, null);
});

// ---- names ----

test("a name nobody else has stays as it is", () => {
  assert.strictEqual(V.displayName(byId("ivory-ball"), COLLECTION), byId("ivory-ball").name);
});

console.log(`${passed} passed${process.exitCode ? ", some failed" : ""}`);

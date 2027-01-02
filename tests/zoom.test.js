/*
  A closer look: how far in, and never past the photo's edges. Run with: node tests/zoom.test.js
*/
const assert = require("assert");
const { WHOLE, fit, maxZoom, limit, zoomAt } = require("../js/zoom.js");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; } catch (e) { console.error(`✗ ${name}\n  ${e.message}`); process.exitCode = 1; }
}
const STAGE = { w: 400, h: 500 };
const TALL = { w: 675, h: 900 }, WIDE = { w: 900, h: 675 };

test("the whole photo fits on the stage, in its own shape", () => {
  [TALL, WIDE].forEach(p => {
    const f = fit(p, STAGE);
    assert.ok(f.w <= STAGE.w + 1e-9 && f.h <= STAGE.h + 1e-9);
    assert.ok(Math.abs(f.w / f.h - p.w / p.h) < 1e-9);
  });
});
test("what's under the finger stays under it while zooming", () => {
  const v = zoomAt({ k: 1.5, x: 20, y: -10 }, 3, 60, 40);
  // the same point of the photo, before and after
  assert.ok(Math.abs((60 - 20) / 1.5 - (60 - v.x) / v.k) < 1e-9);
  assert.ok(Math.abs((40 + 10) / 1.5 - (40 - v.y) / v.k) < 1e-9);
});
test("dragging stops at the photo's edges, and the whole photo sits in the middle", () => {
  const f = fit(WIDE, STAGE);
  const v = limit({ k: 2, x: 9999, y: -9999 }, f, STAGE, 4);
  assert.strictEqual(v.x, (f.w * 2 - STAGE.w) / 2);
  assert.strictEqual(v.y, -Math.max(0, (f.h * 2 - STAGE.h) / 2));
  assert.deepStrictEqual(limit({ k: 0.4, x: 50, y: 50 }, f, STAGE, 4), { k: 1, x: 0, y: 0 });
  assert.strictEqual(WHOLE.k, 1);
});
test("always at least 2.5 times closer, and never more than 4", () => {
  assert.strictEqual(maxZoom(TALL, { w: 1200, h: 1600 }), 2.5);
  assert.strictEqual(maxZoom(TALL, { w: 100, h: 133 }), 4);
});
console.log(`zoom: ${passed} passed`);

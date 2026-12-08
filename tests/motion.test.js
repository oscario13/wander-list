// node tests/motion.test.js — the ring's motion: it comes to rest squarely on a piece
const assert = require("assert");
const { nearestSlot, spring, project } = require("../js/motion.js");

let passed = 0;
const test = (name, fn) => { fn(); passed++; };
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("an angle between two pieces settles on the nearer one", () => close(nearestSlot(31, 30), 30));
test("it settles past halfway on the next one", () => close(nearestSlot(46, 30), 60));
test("negative angles snap the same way", () => close(nearestSlot(-44, 30), -30));

test("the spring arrives at its goal and stays", () => {
  let s = { x: 0, v: 0 };
  for (let i = 0; i < 240; i++) s = spring(s, 30, 1 / 60);
  close(s.x, 30, 0.01);
  close(s.v, 0, 0.05);
});

test("the spring hardly overshoots, so a piece glides in without wobbling", () => {
  let s = { x: 0, v: 0 }, most = 0;
  for (let i = 0; i < 240; i++) { s = spring(s, 30, 1 / 60); most = Math.max(most, s.x); }
  assert.ok(most < 30 * 1.03, `overshot to ${most}`);
});

test("the spring works the same on a slow device", () => {
  let fast = { x: 0, v: 0 }, slow = { x: 0, v: 0 };
  for (let i = 0; i < 60; i++) fast = spring(fast, 30, 1 / 60);
  for (let i = 0; i < 15; i++) slow = spring(slow, 30, 1 / 15);
  close(fast.x, slow.x, 1.5);
});

test("the spring returns a new state and leaves the old one alone", () => {
  const s = { x: 0, v: 0 };
  spring(s, 30, 1 / 60);
  assert.deepStrictEqual(s, { x: 0, v: 0 });
});

test("a flick carries on in the direction you threw it", () => assert.ok(project(0, 200) > 0));
test("a harder flick carries further", () => assert.ok(project(0, 400) > project(0, 200)));
test("no flick, no carry", () => close(project(12, 0), 12));

console.log(`${passed} passed`);

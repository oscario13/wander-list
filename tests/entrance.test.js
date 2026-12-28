// node tests/entrance.test.js — the intro never leaves an empty screen
const assert = require("assert");
const { frameAt, fadeFrameAt, wantOpen, SETTLED, ROLL_END, LIFT_END, ZOOM_FROM } = require("../js/intro.js");

let passed = 0;
const test = (name, fn) => { fn(); passed++; };
const STEPS = 400;
const progress = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);

// how much there is to look at: the scroll while it's still opaque, or the ring once it's out and in focus
const worthLooking = f => Math.max(1 - f.gone, f.show);

test("at the very start the scroll hangs open alone, with the ring hidden behind it", () => {
  const f = frameAt(0);
  assert.strictEqual(f.roll, 0);
  assert.strictEqual(f.gone, 0);
  assert.strictEqual(f.zoom, ZOOM_FROM);
  assert.ok(f.zoom > 1, "it starts a little close up, to pull back as it comes in");
  assert.strictEqual(f.show, 0, "nothing muddy behind the scroll on the first screen");
  assert.strictEqual(f.front, 0, "the name waits until the ring is sharp");
});

test("at the end the scroll is gone and the gallery is settled", () => {
  const f = frameAt(1);
  assert.ok(f.hidden);
  assert.strictEqual(f.show, 1);
  assert.ok(Math.abs(f.zoom - 1) < 1e-9);
  assert.strictEqual(f.head, 1);
  assert.strictEqual(f.headZh, 1);
});

test("there is no blank stretch: something is always worth looking at", () => {
  progress.forEach(p => assert.ok(worthLooking(frameAt(p)) >= 0.5, `only ${worthLooking(frameAt(p)).toFixed(2)} at p=${p}`));
});

test("the front piece's name only comes in once the ring is in focus", () => {
  const first = progress.find(p => frameAt(p).front > 0);
  assert.ok(frameAt(first).show >= 0.95, `show ${frameAt(first).show.toFixed(3)} at p=${first}`);
});

test("the view only ever pulls back as you scroll down, smoothly, with no jumps", () => {
  progress.slice(1).forEach((p, i) => {
    const a = frameAt(progress[i]), b = frameAt(p);
    assert.ok(b.zoom <= a.zoom && a.zoom - b.zoom < 0.02, `p=${p}`);
  });
});

test("the closed scroll leaves at the speed the roller arrived with (matches the CSS 0.265 = 0.5 x 0.53)", () => {
  const ratio = (LIFT_END - ROLL_END) / ROLL_END;
  assert.ok(Math.abs(ratio - 0.53) < 0.01, `lift/roll = ${ratio}`);
});

test("winding and lifting only ever move forward as you scroll down", () => {
  progress.slice(1).forEach((p, i) => {
    const a = frameAt(progress[i]), b = frameAt(p);
    assert.ok(b.roll >= a.roll && b.lift >= a.lift && b.gone >= a.gone && b.show >= a.show, `p=${p}`);
  });
});

test("the headline arrives once the whole ring is in view", () => {
  const firstHead = progress.find(p => frameAt(p).head > 0);
  assert.ok(Math.abs(frameAt(firstHead).zoom - 1) < 1e-9, `zoom ${frameAt(firstHead).zoom} when the headline starts`);
});

test("reduced motion: the same opening, as plain fades with nothing rolling or zooming", () => {
  progress.forEach(p => {
    const f = fadeFrameAt(p);
    assert.strictEqual(f.roll, 0, `roll at ${p}`);
    assert.strictEqual(f.lift, 0, `lift at ${p}`);
    assert.strictEqual(f.zoom, 1, `zoom at ${p}`);
    assert.strictEqual(f.haze, 0, `haze at ${p}`);
  });
  assert.strictEqual(fadeFrameAt(0).gone, 0);
  assert.strictEqual(fadeFrameAt(0).show, 0);
  assert.strictEqual(fadeFrameAt(SETTLED).hidden, true);
  assert.strictEqual(fadeFrameAt(SETTLED).show, 1);
  assert.strictEqual(fadeFrameAt(SETTLED).front, 1);
});

test("reduced motion: the screen is never empty while it fades", () => {
  progress.forEach(p => {
    const f = fadeFrameAt(p);
    assert.ok((1 - f.gone) + f.show > 0.9, `at ${p}: scroll ${1 - f.gone}, gallery ${f.show}`);
  });
});

test("the scroll no longer asks how long you have", () => {
  const html = require("fs").readFileSync(require("path").join(__dirname, "..", "index.html"), "utf8");
  assert.ok(!/data-time=/.test(html));
});

// the opening plays by itself; on an 800px screen:
test("it stops where everything has arrived", () => {
  const f = frameAt(SETTLED);
  for (const k of ["show", "head", "headZh", "front", "zoom", "gone"]) assert.ok(Math.abs(f[k] - 1) < 1e-9, k);
  assert.ok(f.hidden);
});
test("a small scroll down opens it; a pixel or two doesn't", () => {
  assert.strictEqual(wantOpen(false, 2, 0, 800), false);
  assert.strictEqual(wantOpen(false, 20, 0, 800), true);
});
test("it stays open as you scroll about, and plays back only near the top", () => {
  assert.strictEqual(wantOpen(true, 400, 900, 800), true);
  assert.strictEqual(wantOpen(true, 100, 60, 800), true, "going down never plays it back");
  assert.strictEqual(wantOpen(true, 100, 400, 800), false);
});
test("once it's playing back, going on up doesn't open it again", () => {
  assert.strictEqual(wantOpen(false, 60, 100, 800), false);
  assert.strictEqual(wantOpen(false, 0, 60, 800), false);
});

console.log(`entrance: ${passed} passed`);

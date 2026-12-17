/*
  One pretend visitor driving the real page in headless Chrome.

  Everything goes through real input: taps and clicks land at a point on
  the screen (so a button hidden under something else can't be pressed),
  scrolling is a wheel or a finger swipe, typing is keystrokes. Nothing
  calls the site's own functions to cheat past a step.

  A visitor keeps notes as they go:
    good(text)  it worked and felt fine
    meh(text)   it worked, but it was awkward (feedback, not a failure)
    stuck(text) they couldn't do what they came for; the run stops here
*/
const cdp = require("./cdp.js");

class Stuck extends Error {}

function makeVisitor(client, device, shotDir, who) {
  const notes = [];
  const shots = [];
  const touch = Boolean(device.touch);

  const good = text => notes.push({ kind: "good", text });
  const meh = text => notes.push({ kind: "meh", text });
  const stuck = text => { notes.push({ kind: "stuck", text }); throw new Stuck(text); };
  const look = expr => client.eval(expr);
  const wait = ms => cdp.sleep(ms);

  // where an element sits on screen after bringing it into view, and what's on top of it there
  async function aim(selector) {
    const spot = await look(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return { missing: true };
      el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return { hidden: true };
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const top = document.elementFromPoint(x, y);
      const covered = !top || !(el === top || el.contains(top) || top.contains(el));
      const by = top ? (top.id ? "#" + top.id : top.tagName.toLowerCase() + (top.className && typeof top.className === "string" ? "." + top.className.split(" ")[0] : "")) : "nothing";
      return { x, y, w: r.width, h: r.height, covered, by };
    })()`);
    return spot;
  }

  // wait for it to stop moving (a smooth scroll, a panel sliding in), as a person would before tapping
  async function settle(selector, tries = 20) {
    let before = await aim(selector);
    for (let i = 0; i < tries; i++) {
      await wait(100);
      const now = await look(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      if (Math.abs(now.x - before.x) < 1 && Math.abs(now.y - before.y) < 1) return aim(selector);
      before = now;
    }
    return aim(selector);
  }

  async function pressAt(x, y) {
    if (touch) {
      await client.send("Input.synthesizeTapGesture", { x, y, gestureSourceType: "touch" });
    } else {
      await client.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      await client.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
      await client.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    }
    await wait(250);
  }

  // rest the mouse pointer somewhere, without clicking
  async function hover(x, y) {
    await client.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  }

  // tap/click the thing a person would aim at; stuck if it isn't there or something covers it
  async function tap(selector, what) {
    const spot = await aim(selector);
    if (spot.missing) stuck(`I couldn't find ${what}.`);
    if (spot.hidden) stuck(`${what} is there but takes up no space, so I can't press it.`);
    const again = await settle(selector);
    if (again.covered) stuck(`${what} is covered by ${again.by}, so my ${touch ? "tap" : "click"} hit that instead.`);
    if (touch && Math.min(again.w, again.h) < 32) meh(`${what} is small for a finger (${Math.round(again.w)}×${Math.round(again.h)}px).`);
    await pressAt(again.x, again.y);
  }

  // scroll the way a person does: wheel notches on a laptop, a swipe on a phone
  async function scroll(px) {
    const { width, height } = device;
    if (touch) {
      await client.send("Input.synthesizeScrollGesture", {
        x: width / 2, y: height * 0.6, yDistance: -px, speed: 1600, gestureSourceType: "touch", preventFling: false
      });
    } else {
      const notches = Math.max(1, Math.round(Math.abs(px) / 100));
      for (let i = 0; i < notches; i++) {
        await client.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: width / 2, y: height / 2, deltaX: 0, deltaY: Math.sign(px) * 100 });
        await wait(16);
      }
    }
    await wait(350);
  }

  // keep scrolling until something is on screen; how many goes it took is part of the feedback
  async function scrollUntil(selector, what, max = 30) {
    for (let i = 0; i <= max; i++) {
      const seen = await look(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false;
        const r = el.getBoundingClientRect(); return r.height > 0 && r.top < innerHeight * 0.85 && r.bottom > innerHeight * 0.1; })()`);
      if (seen) return i;
      await scroll(device.height * 0.7);
    }
    stuck(`I scrolled ${max} times and never reached ${what}.`);
  }

  const key = (name, opts) => cdp.key(client, name, opts);
  const type = text => cdp.typeText(client, text);

  async function shot(name) {
    const r = await client.send("Page.captureScreenshot", { format: "png" });
    const file = `${shotDir}/${who}-${name}.png`;
    require("fs").writeFileSync(file, Buffer.from(r.data, "base64"));
    shots.push(file);
  }

  // what's focused right now, in words, and whether you can see that it's focused
  const focused = () => look(`(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return { name: "nothing", visible: false, ring: false };
    const r = a.getBoundingClientRect();
    const s = getComputedStyle(a);
    const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none");
    const name = (a.getAttribute("aria-label") || a.textContent || a.id || a.tagName).trim().replace(/\\s+/g, " ").slice(0, 50);
    return { name, id: a.id, cls: typeof a.className === "string" ? a.className : "", visible: r.width > 0 && r.height > 0, ring };
  })()`);

  return { notes, shots, good, meh, stuck, look, wait, tap, pressAt, hover, aim, scroll, scrollUntil, key, type, shot, focused, device };
}

module.exports = { makeVisitor, Stuck };

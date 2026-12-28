/*
  The ring: the pieces hung in a circle in 3D space under a spotlight.
  It spins slowly round on its own, all the time you're not holding it,
  once the opening scroll has rolled up and gone (while the scroll is
  still open on the first screen, it holds still). It stops once you've
  scrolled on down the page and picks up again when you come back.
  Drag it and it follows your hand; let go and it carries on with your
  flick, which slows back into the same easy spin, in whichever direction
  you sent it. Scrolling on from the opening turns it too, about a piece
  for each notch of the wheel; then the ring opens out a little and
  fades as you go on to the page below. That glides after the scroll
  rather than jumping with each notch. The ring leans a little toward the pointer.

  The piece facing you is lit and sharp; the ones round the back sink into
  shadow and out of focus, and a sheen slides across each glass as it
  turns. The motion itself is in js/motion.js. For anyone who asks their
  device for less motion it turns just the same, slowly and with its pause
  button, but doesn't lean toward the pointer or open out as you leave.

  Tapping the front piece (a press that hardly moves) opens "About this
  piece" (js/piece-sheet.js). Under the caption is a slot for the
  front piece's "Want to see" button: js/visit-view.js fills it, told
  which piece is in front by the "wander:front" event.

  Under that are three buttons: back, pause and forward. Back and forward
  turn it one piece and leave it paused there; the left and right arrow
  keys do the same while one of the three has the focus. A screen reader
  hears the new name only when you turned it yourself, never from the slow
  spin.
*/
(function () {
  const L = window.WanderLang;   // English or Chinese
  const ring = document.getElementById("ring");
  const viewport = document.getElementById("viewport");
  const stage = viewport.parentElement;
  const caption = document.getElementById("caption");
  const pieces = window.PIECES;
  const { nearestSlot, spring, project, walked, leaving } = window.WanderMotion;
  const n = pieces.length;
  const STEP = 360 / n;

  const DRAG = 0.28;           // degrees per pixel dragged
  const TILT = 5;              // how far it leans toward the pointer, in degrees
  const MAX_DT = 0.1;          // seconds: longer gaps (a hidden tab) count as this
  const TAP_PX = 6;            // a press that moves less than this is a tap, not a drag
  const SPIN = 5;              // degrees per second it spins by itself (a new piece every ~6 s)
  const EASE = 2.2;            // per second: how quickly a flick (or a standstill) eases into that spin
  const WALK_REST_MS = 450;    // scrolling stopped this long ago: settle on the piece in front, then spin on
  const WALK_AHEAD = 3;        // pieces: a hard flick turns it briskly, never in a blur
  const THROUGH_HIDDEN = 0.45; // by here the ring's words and buttons have faded out
  const THROUGH_SPREAD = 0.55; // how much wider the ring opens as you leave it: a breath out, not a burst
  const PAST_END = 0.3;        // scrolled past the ring by more than this much of a screen: it holds still

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // ---- hang the pieces ----

  const frames = pieces.map((p, i) => {
    const fig = document.createElement("figure");
    fig.className = "piece";
    const img = document.createElement("img");
    img.src = window.WanderPhoto.src(p.id);
    img.addEventListener("error", () => img.replaceWith(window.WanderPhoto.none(p)), { once: true });
    img.alt = "";
    img.decoding = "async";
    img.draggable = false;
    fig.append(img);
    ring.append(fig);
    return { fig, angle: i * STEP, piece: p };
  });

  // the ring's size follows the screen: the frames sit edge to edge round the circle
  let radius = 0;
  function layout() {
    radius = Math.min(640, Math.max(170, Math.min(window.innerWidth * 0.44, window.innerHeight * 0.4)));
    const width = 2 * radius * Math.tan(Math.PI / n) * 0.86;
    ring.style.setProperty("--w", `${width}px`);
  }

  // how close up the ring is seen: about 2.6 on the first screen, 1 once
  // it's settled. js/intro.js sets it as you scroll in; without it, 1.
  const zoomed = () => (window.WanderIntro ? window.WanderIntro.zoom : 1);
  // whether the opening scroll has rolled up and gone; without js/intro.js, yes
  const scrollGone = () => !window.WanderIntro || window.WanderIntro.scrollGone !== false;

  // ---- the caption: the name of the piece facing you ----

  // the slot for its "Want to see", kept outside the caption so the
  // caption's spoken announcement stays just the name
  const wantSlot = document.createElement("div");
  wantSlot.className = "ring-want";
  wantSlot.id = "ring-want";
  caption.after(wantSlot);
  window.WanderRing = { front: null };

  // ---- back, pause and forward, and what a screen reader hears ----

  const SPEAK_MS = 350;        // wait for it to settle, so passing pieces aren't all read out
  const say = document.createElement("p");
  say.className = "sr-only";
  say.setAttribute("role", "status");
  let byHand = false;          // whether the visitor, not the slow spin, is turning it
  let sayTimer = 0;
  function announce(p) {
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { say.textContent = L.t(`${p.name}, ${p.floor}F, Room ${p.room}`, `${p.zh}，${L.floor(p.floor)}${L.room(p.room)}`); }, SPEAK_MS);
  }

  let paused = false;
  function control(label, text, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ring-btn";
    b.setAttribute("aria-label", label);
    const mark = document.createElement("span");
    mark.textContent = text;
    mark.setAttribute("aria-hidden", "true");
    b.append(mark);
    b.addEventListener("click", onClick);
    return b;
  }
  const pauseButton = control(L.t("Pause the ring", "暫停轉動"), "", () => setPaused(!paused));
  const controls = document.createElement("div");
  controls.className = "ring-controls";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", L.t("Turn the ring", "轉動文物"));
  controls.append(control(L.t("Previous piece", "上一件"), "←", () => stepBy(-1)), pauseButton, control(L.t("Next piece", "下一件"), "→", () => stepBy(1)), say);
  controls.addEventListener("keydown", e => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    stepBy(e.key === "ArrowLeft" ? -1 : 1);
  });
  wantSlot.after(controls);

  function setPaused(on) {
    paused = on;
    if (!on) byHand = false;
    pauseButton.classList.toggle("paused", on);
    pauseButton.setAttribute("aria-label", on ? L.t("Play: let the ring turn", "繼續轉動") : L.t("Pause the ring", "暫停轉動"));
  }
  // one piece along, and it stays there
  function stepBy(by) {
    setPaused(true);
    byHand = true;
    goal = nearestSlot(spinning ? turn.x : goal, STEP) - by * STEP;
    spinning = false;
  }

  function showCaption(p) {
    const name = document.createElement("strong");
    const { main, sub, subLang } = L.names(p);
    name.textContent = main;
    const under = document.createElement("span");
    under.lang = subLang;
    under.textContent = sub;
    const hook = document.createElement("em");
    hook.textContent = L.t(p.hook, p.hookZh);
    const where = document.createElement("small");
    where.textContent = L.where(p.floor, p.room);
    caption.replaceChildren(name, under, hook, where);
    // play the arrival again for the new name
    caption.classList.remove("swap");
    void caption.offsetWidth;
    caption.classList.add("swap");
  }

  // ---- turning ----

  let turn = { x: 0, v: 0 };   // the ring's angle and how fast it's turning
  let goal = 0;                // the piece angle it's heading for
  let dragging = false;
  let lastFront = -1;
  let spinning = false;        // whether it's spinning by itself right now
  let way = -1;                // which way it spins: the way you last flicked it
  let past = { x: 0, v: 0 };   // how far you've left it behind, 0 to 1, gliding after the scroll
  let tilt = { x: 0, y: 0 }, tiltGoal = { x: 0, y: 0 };

  function paint() {
    const angle = turn.x;
    // leaving: the ring opens out a little and fades, and its words go ahead of it
    const through = Math.max(0, Math.min(1, past.x));
    // with reduced motion it only fades as you leave: it doesn't open out
    const r = radius * (1 + (still.matches ? 0 : through * THROUGH_SPREAD));
    stage.style.setProperty("--through", through.toFixed(3));
    // faded out (css/style.css, css/visit.css): not there to tab to either
    const faded = through > THROUGH_HIDDEN;
    wantSlot.inert = controls.inert = faded;
    wantSlot.style.visibility = controls.style.visibility = faded ? "hidden" : "";   // for phones that don't know inert
    ring.style.transform =
      `translateZ(${-radius * 0.9}px) rotateX(${-4 + tilt.x}deg) rotateY(${angle + tilt.y}deg)`;
    // the close-up is a camera zoom on the whole picture, so the circle keeps
    // its shape (scaling the ring itself would stretch it sideways but not in depth)
    const z = zoomed();
    viewport.style.transform = z > 1.0005 ? `scale(${z.toFixed(4)})` : "";
    let front = 0, best = -2;
    frames.forEach((f, i) => {
      const rad = (f.angle + angle) * Math.PI / 180;
      // how squarely this frame faces you: 1 straight on, -1 behind
      const facing = Math.cos(rad);
      const near = Math.max(0, facing);
      // the back of the ring stays in shadow, so you see the whole circle without it competing
      const lit = facing > 0 ? 0.28 + 0.72 * Math.pow(near, 1.5) : 0.1 + 0.16 * (1 + facing);
      const s = f.fig.style;
      s.setProperty("--lit", lit.toFixed(3));
      s.setProperty("--blur", ((1 - near) * 2.2).toFixed(2) + "px");
      // the sheen slides across the glass as the frame turns past
      s.setProperty("--side", Math.sin(rad).toFixed(3));
      s.setProperty("--face", Math.pow(near, 6).toFixed(3));
      // the piece facing you steps forward a little out of the ring
      s.transform = `rotateY(${f.angle}deg) translateZ(${r + Math.pow(near, 6) * radius * 0.08}px)`;
      s.zIndex = String(Math.round(facing * 100) + 100);
      if (facing > best) { best = facing; front = i; }
    });
    if (front !== lastFront) {
      lastFront = front;
      showCaption(frames[front].piece);
      if (byHand) announce(frames[front].piece);
      frames.forEach((f, i) => f.fig.classList.toggle("front", i === front));
      window.WanderRing = { front: frames[front].piece.id };
      document.dispatchEvent(new CustomEvent("wander:front", { detail: { id: frames[front].piece.id } }));
    }
  }

  let running = false;
  let last = 0;
  let onScreen = true;
  function tick(now) {
    const dt = Math.min(MAX_DT, Math.max(0, (now - last) / 1000));
    last = now;
    if (!spin(dt) && !dragging) turn = spring(turn, goal, dt);
    past = spring(past, leaving(screensDown(), sceneEnd()), dt);
    tilt = { x: tilt.x + (tiltGoal.x - tilt.x) * Math.min(1, dt * 4), y: tilt.y + (tiltGoal.y - tilt.y) * Math.min(1, dt * 4) };
    paint();
    if (onScreen && !document.hidden) requestAnimationFrame(tick);
    else running = false;
  }
  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }

  // stop turning when nobody can see it
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) start(); }).observe(viewport);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });

  // throw it toward a piece: carry on with that speed, then settle on where it lands
  function fling(v) {
    turn = { x: turn.x, v };
    if (Math.abs(v) > SPIN) way = Math.sign(v);
    goal = nearestSlot(project(turn.x, v), STEP);
  }

  // ---- turning by itself, while you're just looking ----

  const scene = document.getElementById("scene");
  // well past the end of the pinned scene means you've moved on
  // down the page (a wheel or a flick often carries a little past, which doesn't count)
  const movedOn = () => scene &&
    window.scrollY > scene.offsetTop + scene.offsetHeight - window.innerHeight * (1 - PAST_END);

  // Keyboard focus holds it; a mouse click's leftover focus doesn't, or the
  // ring would stop for good after one "Want to see" click.
  const keyboardIn = () => {
    const a = document.activeElement;
    if (!a || !wantSlot.contains(a)) return false;
    // Safari before 15.4 throws on :focus-visible; this runs every frame, so that would stop the ring
    try { return a.matches(":focus-visible"); } catch (e) { return false; }
  };
  // A mouse resting on the button or the name holds it. Only a real mouse: a
  // phone goes on calling the last thing you tapped :hover, so one tap would
  // stop the ring for good.
  let mouseOver = null;
  [wantSlot, caption].forEach(node => {
    node.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") mouseOver = node; });
    node.addEventListener("pointerleave", () => { if (mouseOver === node) mouseOver = null; });
  });
  // a panel open in front holds it too, or the button that opened it would be gone by the time you close it
  const held = () => Boolean(document.querySelector("dialog[open]")) || mouseOver !== null || keyboardIn();

  // spin slowly round whenever nobody's holding it; a flick eases back into
  // the spin. When it may not spin, it settles on the piece just ahead.
  // Returns whether it spun this frame.
  function spin(dt) {
    // scrolling is turning it: it follows the scroll, then settles on a piece
    if (walking) {
      if (performance.now() - walkedAt < WALK_REST_MS) return false;
      walking = false;
      goal = nearestSlot(goal, STEP);
    }
    // reaching for its buttons holds it on the piece in front, so "Want to
    // see" can't change to the next piece under the pointer or the focus
    if (!dragging && held()) {
      if (spinning) goal = nearestSlot(turn.x, STEP);
      spinning = false;
      return false;
    }
    const free = !dragging && !paused && scrollGone() && !movedOn();
    if (!free) {
      if (spinning && !dragging) goal = nearestSlot(turn.x - STEP * 0.3, STEP);
      spinning = false;
      return false;
    }
    spinning = true;
    const v = turn.v + (way * SPIN - turn.v) * Math.min(1, dt * EASE);
    turn = { x: turn.x + v * dt, v };
    goal = turn.x;
    // your flick has died away into the slow spin: from here on it turns by itself
    if (Math.abs(v - way * SPIN) < 1) byHand = false;
    return true;
  }

  // ---- scrolling on walks you round it ----

  // how far down the pinned scene you are, and where it lets go, in screens
  const screensDown = () => (scene ? (window.scrollY - scene.offsetTop) / window.innerHeight : 0);
  const sceneEnd = () => (scene ? scene.offsetHeight / window.innerHeight - 1 : 0);
  let walking = false;
  let walkedAt = 0;
  let lastWalk = walked(screensDown(), sceneEnd());
  window.addEventListener("scroll", () => {
    const now = walked(screensDown(), sceneEnd());
    const by = now - lastWalk;
    lastWalk = now;
    if (!by || dragging || !scrollGone() || document.querySelector("dialog[open]")) return;
    if (!walking) goal = spinning ? turn.x : goal;
    walking = true;
    spinning = false;
    byHand = false;
    walkedAt = performance.now();
    goal = Math.max(turn.x - WALK_AHEAD * STEP, Math.min(turn.x + WALK_AHEAD * STEP, goal - by * STEP));
  }, { passive: true });

  // reaching for its buttons, or tabbing to them, stops a walk on the piece in front
  const stopWalk = () => {
    if (!walking) return;
    walking = false;
    goal = nearestSlot(turn.x, STEP);
  };
  [wantSlot, caption].forEach(node => node.addEventListener("pointerenter", stopWalk));
  wantSlot.addEventListener("focusin", stopWalk);

  // drag it round; let go and it carries on with your flick
  let lastX = 0, lastT = 0, velocity = 0;
  let downAt = null;           // where the press began, to tell a tap from a drag
  viewport.addEventListener("pointerdown", e => {
    dragging = true;
    byHand = true;
    spinning = false;
    walking = false;
    downAt = { x: e.clientX, y: e.clientY };
    lastX = e.clientX;
    lastT = performance.now();
    velocity = 0;
    viewport.setPointerCapture(e.pointerId);
    document.body.classList.add("turned");
  });
  viewport.addEventListener("pointermove", e => {
    if (!dragging) return;
    const now = performance.now();
    const dx = e.clientX - lastX;
    const dt = Math.max(1, now - lastT) / 1000;
    lastX = e.clientX;
    lastT = now;
    turn = { x: turn.x + dx * DRAG, v: 0 };
    // smoothed, so one jittery last move doesn't decide the throw
    velocity = velocity * 0.6 + (dx * DRAG / dt) * 0.4;
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    // a hand held still before letting go means no throw
    fling(performance.now() - lastT > 80 ? 0 : velocity);
  };
  // a tap on the front piece opens its story
  function tapped(e) {
    const start = downAt;
    downAt = null;
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) >= TAP_PX) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const fig = hit && hit.closest(".piece");
    const f = fig && frames.find(x => x.fig === fig);
    if (!f || lastFront < 0 || f !== frames[lastFront]) return;
    if (window.WanderPiece && window.WanderPiece.open) window.WanderPiece.open(f.piece.id, null, false, f.fig);
  }
  viewport.addEventListener("pointerup", e => { release(); tapped(e); });
  viewport.addEventListener("pointercancel", () => { downAt = null; release(); });

  // it leans a little toward the pointer, as if you were walking round it
  if (window.matchMedia("(hover: hover)").matches) {
    stage.addEventListener("pointermove", e => {
      if (still.matches) return;
      const r = stage.getBoundingClientRect();
      tiltGoal = {
        x: ((e.clientY - r.top) / r.height - 0.5) * -TILT,
        y: ((e.clientX - r.left) / r.width - 0.5) * TILT
      };
    });
    stage.addEventListener("pointerleave", () => { tiltGoal = { x: 0, y: 0 }; });
  }

  window.addEventListener("resize", layout);
  past = { x: leaving(screensDown(), sceneEnd()), v: 0 };   // reloaded partway down: already there
  layout();
  paint();
  start();
})();

/*
  The ring: the pieces hung in a circle in 3D space under a spotlight.
  It spins slowly round on its own, all the time you're not holding it,
  once the opening scroll has rolled up and gone (while the scroll is
  still open on the first screen, it holds still). It stops once you've
  scrolled on toward Discover and picks up again when you come back.
  Drag it and it follows your hand; let go and it carries on with your
  flick, which slows back into the same easy spin, in whichever direction
  you sent it. Scrolling itself never turns it. The ring leans a little
  toward the pointer.

  The piece facing you is lit and sharp; the ones round the back sink into
  shadow and out of focus, and a sheen slides across each glass as it
  turns. The motion itself is in js/motion.js. For anyone who asks their
  device for less motion, it never turns by itself.

  Tapping the front piece (a press that hardly moves) opens it in its
  gallery (Galleries.openPiece). Under the caption is a slot for the
  front piece's "Want to see" button: js/visit-view.js fills it, told
  which piece is in front by the "wander:front" event.
*/
(function () {
  const ring = document.getElementById("ring");
  const viewport = document.getElementById("viewport");
  const stage = viewport.parentElement;
  const caption = document.getElementById("caption");
  const pieces = window.PIECES;
  const { nearestSlot, spring, project } = window.WanderMotion;
  const n = pieces.length;
  const STEP = 360 / n;

  const DRAG = 0.28;           // degrees per pixel dragged
  const TILT = 5;              // how far it leans toward the pointer, in degrees
  const MAX_DT = 0.1;          // seconds: longer gaps (a hidden tab) count as this
  const TAP_PX = 6;            // a press that moves less than this is a tap, not a drag
  const SPIN = 5;              // degrees per second it spins by itself (a new piece every ~6 s)
  const EASE = 2.2;            // per second: how quickly a flick (or a standstill) eases into that spin
  const PAST_END = 0.3;        // scrolled past the ring by more than this much of a screen: it holds still

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // ---- hang the pieces ----

  const frames = pieces.map((p, i) => {
    const fig = document.createElement("figure");
    fig.className = "piece";
    const img = document.createElement("img");
    img.src = p.photo;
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

  function showCaption(p) {
    const name = document.createElement("strong");
    name.textContent = p.name;
    const zh = document.createElement("span");
    zh.lang = "zh-Hant";
    zh.textContent = p.zh;
    const hook = document.createElement("em");
    hook.textContent = p.hook || "";
    const where = document.createElement("small");
    where.textContent = `${p.floor}F · Room ${p.room}`;
    caption.replaceChildren(name, zh, hook, where);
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
  let tilt = { x: 0, y: 0 }, tiltGoal = { x: 0, y: 0 };

  function paint() {
    const angle = turn.x;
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
      s.transform = `rotateY(${f.angle}deg) translateZ(${radius + Math.pow(near, 6) * radius * 0.08}px)`;
      s.zIndex = String(Math.round(facing * 100) + 100);
      if (facing > best) { best = facing; front = i; }
    });
    if (front !== lastFront) {
      lastFront = front;
      showCaption(frames[front].piece);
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
    if (!spin(dt) && !dragging) turn = still.matches ? { x: goal, v: 0 } : spring(turn, goal, dt);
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
  // well past the end of the pinned scene means you've moved on toward
  // Discover (a wheel or a flick often carries a little past, which doesn't count)
  const movedOn = () => scene &&
    window.scrollY > scene.offsetTop + scene.offsetHeight - window.innerHeight * (1 - PAST_END);

  // spin slowly round whenever nobody's holding it; a flick eases back into
  // the spin. When it may not spin, it settles on the piece just ahead.
  // Returns whether it spun this frame.
  function spin(dt) {
    const free = !dragging && !still.matches && scrollGone() && !movedOn();
    if (!free) {
      if (spinning && !dragging) goal = nearestSlot(turn.x - STEP * 0.3, STEP);
      spinning = false;
      return false;
    }
    spinning = true;
    const v = turn.v + (way * SPIN - turn.v) * Math.min(1, dt * EASE);
    turn = { x: turn.x + v * dt, v };
    goal = turn.x;
    return true;
  }


  // drag it round; let go and it carries on with your flick
  let lastX = 0, lastT = 0, velocity = 0;
  let downAt = null;           // where the press began, to tell a tap from a drag
  viewport.addEventListener("pointerdown", e => {
    dragging = true;
    spinning = false;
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
  // a tap on the front piece opens it in its gallery
  function tapped(e) {
    const start = downAt;
    downAt = null;
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) >= TAP_PX) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const fig = hit && hit.closest(".piece");
    const f = fig && frames.find(x => x.fig === fig);
    if (!f || lastFront < 0 || f !== frames[lastFront]) return;
    if (window.Galleries && window.Galleries.openPiece) window.Galleries.openPiece(f.piece.id);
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
  layout();
  paint();
  start();
})();

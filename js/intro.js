/*
  The opening plays by itself. The first small scroll down starts it: the
  introduction rolls away and the gallery behind it comes into focus, at
  its own calm pace however hard you scroll. Scrolling back to the top
  plays it backwards.

  On the first screen the scroll hangs alone under a soft light, with
  nothing behind it. As it winds up and lifts away, the ring comes in
  behind it, a little close up and soft, and pulls back into focus. Once
  the scroll has gone it starts turning slowly by itself (js/ring.js).

  How far through it is, 0 to 1, drives everything on screen:

    0    to 0.40  the roller winds the scroll up, gathering speed
    0.40 to 0.61  the wound scroll carries on at that same speed, slowing
                  as it dissolves away
    0.18 to 0.56  the gallery comes from soft focus to sharp
    0.20 to 0.60  the view pulls back from close up to the whole ring
    0.50 to 0.64  the front piece's name comes in, once it's sharp
    0.60 to 0.76  the headline rises in
    0.76          the gallery, settled (it stops here)

  While it plays the page is held still, for PLAY_MS at most, so the rest
  of a swipe can't carry you past it. Only a wheel, a swipe or a scrolling
  key is held: links, the scrollbar and find-in-page go straight through.
  If you keep pushing, it hurries up. The scene is taller than the screen
  and pinned (css/scroll.css): scrolling on walks you round the ring, a
  piece at a time, then through it to the page below (js/ring.js).

  The same values drive both scrolls: the handscroll on wide screens and
  the hanging scroll on tall ones (only one is shown). The ring reads how
  close up it is from window.WanderIntro.zoom. With reduced motion it
  plays the same way as a plain fade from the scroll to the ring, with no
  rolling, zooming or blurring (fadeFrameAt).
*/
(function (root) {
  const ROLL_END = 0.40;     // fully wound here
  // The lift lasts 0.53 of the roll so the closed scroll leaves at the
  // speed the roller arrived with (the 0.265 = 0.5 x 0.53 in the CSS).
  const LIFT_END = 0.612;    // and gone by here
  const FADE_LAG = 0.04;     // it starts to fade a little after it starts to move
  const SHOW_FROM = 0;       // on the first screen the scroll is alone: none of the gallery shows
  const SHOW = [0.36, 0.58]; // it comes in, into focus, as the scroll lifts away
  const HAZE = [0.36, 0.60]; // the warm haze swells and lifts
  const HAZE_PEAK = 0.5;
  const ZOOM_FROM = 1.35;    // how close up the ring starts (its size, 1 = where it settles)
  const ZOOM = [0.36, 0.60]; // pulling back to the whole ring
  const FRONT = [0.58, 0.68]; // the front piece's name and its button
  const HEAD = [0.60, 0.72];
  const HEAD_ZH = [0.64, 0.76];
  const FRONT_READY = 0.5;   // the gallery can be used once its name and buttons are this visible
  const CUE_GONE = 0.05;     // the "Scroll" cue leaves as soon as you start

  const clamp = x => Math.max(0, Math.min(1, x));
  const between = (p, a, b) => clamp((p - a) / (b - a));
  const smooth = t => t * t * (3 - 2 * t);
  // winding starts slowly and ends at full speed...
  const easeIn = t => 1 - Math.cos(t * Math.PI / 2);
  // ...and the lift starts at that speed and slows, so the hand-off has no stop
  const easeOut = t => Math.sin(t * Math.PI / 2);

  // everything on screen at progress p, as plain numbers
  function frameAt(p) {
    return {
      roll: easeIn(between(p, 0, ROLL_END)),
      lift: easeOut(between(p, ROLL_END, LIFT_END)),
      gone: smooth(between(p, ROLL_END + FADE_LAG, LIFT_END)),
      hidden: p >= LIFT_END,
      show: SHOW_FROM + (1 - SHOW_FROM) * smooth(between(p, SHOW[0], SHOW[1])),
      haze: HAZE_PEAK * Math.sin(Math.PI * between(p, HAZE[0], HAZE[1])),
      head: smooth(between(p, HEAD[0], HEAD[1])),
      headZh: smooth(between(p, HEAD_ZH[0], HEAD_ZH[1])),
      zoom: ZOOM_FROM - (ZOOM_FROM - 1) * smooth(between(p, ZOOM[0], ZOOM[1])),
      front: smooth(between(p, FRONT[0], FRONT[1])),
      cue: 1 - between(p, 0, CUE_GONE)
    };
  }

  /*
    Reduced motion: the same opening, played as plain fades. Nothing rolls,
    zooms or blurs: the scroll fades away where it hangs, and the gallery
    fades in behind it, already in focus, so every phone gets the same
    page whatever its motion setting.
  */
  const FADE_OUT = [0.15, 0.55];   // the scroll fades where it hangs...
  const FADE_IN = FADE_OUT;        // ...as the gallery fades in behind it, so one takes the other's place
  function fadeFrameAt(p) {
    const f = frameAt(p);
    return {
      ...f,
      roll: 0,
      lift: 0,
      gone: smooth(between(p, FADE_OUT[0], FADE_OUT[1])),
      hidden: p >= FADE_OUT[1],
      show: smooth(between(p, FADE_IN[0], FADE_IN[1])),
      haze: 0,
      zoom: 1
    };
  }

  const SETTLED = 0.76;       // everything has arrived by here (HEAD_ZH)
  const START_PX = 4;         // scrolling down this far starts it
  const REST_SCREENS = 0.5;   // where the page rests, still pinned, once it has played
  const REWIND_SCREENS = 0.25; // scrolling back up above this plays it backwards

  // whether the opening should be open (the gallery) or not (the scroll), from where the page moved
  function wantOpen(open, y, lastY, screen) {
    if (!open) return y > START_PX && y > lastY;
    return !(y < lastY && y < screen * REWIND_SCREENS);
  }

  const api = { frameAt, fadeFrameAt, wantOpen, SETTLED, ROLL_END, LIFT_END, ZOOM_FROM };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  if (typeof document === "undefined") return;

  const scene = document.getElementById("scene");
  const scrolls = [document.getElementById("hanging"), document.getElementById("hand")].filter(Boolean);
  const gallery = document.getElementById("gallery");
  const cue = document.getElementById("cue");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const PLAY_MS = 2800;      // the opening, from the hanging scroll to the settled gallery
  const REWIND_MS = 1600;    // and back
  const HURRY = 2.2;         // how much faster it plays if you keep pushing
  const PUSH_GAP_MS = 90;    // a trackpad's run-on comes closer together than this; a new push doesn't
  const PUSHES = 3;          // this many new pushes while it plays means you'd like to get on
  const MAX_STEP_MS = 100;   // a long pause (a background tab) doesn't jump
  const INPUT_MS = 400;      // a scroll this soon after a wheel, swipe or key is the visitor's own

  root.WanderIntro = { zoom: 1, scrollGone: false };

  const fix = x => x.toFixed(4);

  function paint(f) {
    scrolls.forEach(el => {
      el.style.setProperty("--roll", fix(f.roll));
      el.style.setProperty("--lift", fix(f.lift));
      el.style.setProperty("--gone", fix(f.gone));
      el.style.visibility = f.hidden ? "hidden" : "";
    });
    gallery.style.setProperty("--show", fix(f.show));
    gallery.style.setProperty("--haze", fix(f.haze));
    gallery.style.setProperty("--head", fix(f.head));
    gallery.style.setProperty("--head-zh", fix(f.headZh));
    root.WanderIntro.zoom = f.zoom;
    // js/ring.js only spins by itself once the scroll has gone
    root.WanderIntro.scrollGone = f.hidden;
    // the piece's name and its button come in once the ring is sharp
    gallery.style.setProperty("--front", fix(f.front));
    // until you can see its buttons, they can't be clicked or tabbed to either
    const ready = f.front >= FRONT_READY;
    gallery.inert = !ready;
    // the same for phones that don't know inert (iOS before 15.5)
    gallery.style.pointerEvents = ready ? "" : "none";
    gallery.style.visibility = f.show > 0 ? "" : "hidden";
    cue.style.opacity = String(f.cue);
  }

  const paintAt = p => paint(still.matches ? fadeFrameAt(p) : frameAt(p));

  // ---- playing it ----

  const page = document.documentElement;
  // reloaded or linked partway down: it has already played
  let open = window.scrollY > window.innerHeight * REWIND_SCREENS;
  let shown = open ? SETTLED : 0;
  let running = false;
  let last = 0;
  function frame(now) {
    const dt = Math.max(0, Math.min(now - last, MAX_STEP_MS));
    last = now;
    const pace = pushes >= PUSHES ? HURRY : 1;
    const step = open ? SETTLED * dt * pace / PLAY_MS : -SETTLED * dt / REWIND_MS;
    shown = Math.max(0, Math.min(SETTLED, shown + step));
    paintAt(shown);
    arriveAtRing();
    if (shown !== (open ? SETTLED : 0)) { requestAnimationFrame(frame); return; }
    running = false;
    release();
  }
  function play() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  // ---- holding the page still while it plays ----

  let held = false;
  let holdTimer = 0;
  let pushes = 0;
  let lastPush = 0;
  const stay = e => {
    if (e.cancelable) e.preventDefault();
    const now = performance.now();
    if (now - lastPush > PUSH_GAP_MS) pushes++;
    lastPush = now;
  };
  // older Safari doesn't know "instant"
  function jumpTo(y) {
    try { window.scrollTo({ top: y, behavior: "instant" }); } catch (e) { window.scrollTo(0, y); }
  }
  function hold(y) {
    jumpTo(y);   // the scene is pinned, so this doesn't show
    clearTimeout(holdTimer);
    holdTimer = setTimeout(release, PLAY_MS + INPUT_MS);   // whatever happens, it lets go
    if (held) return;
    held = true;
    pushes = 0;
    lastPush = performance.now();
    page.classList.add("opening");
    window.addEventListener("wheel", stay, { passive: false });
    window.addEventListener("touchmove", stay, { passive: false });
  }
  function release() {
    if (!held) return;
    held = false;
    clearTimeout(holdTimer);
    page.classList.remove("opening");
    window.removeEventListener("wheel", stay);
    window.removeEventListener("touchmove", stay);
    lastY = window.scrollY;
  }

  // ---- what starts it ----

  // the menu, a piece's story or "My visit" open in front
  const panelOpen = () => Boolean(document.querySelector("dialog[open]"));

  const SCROLL_KEYS = ["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Home"];
  let lastInput = -Infinity;
  let lastY = window.scrollY;
  const touched = () => { lastInput = performance.now(); };
  window.addEventListener("wheel", touched, { passive: true });
  window.addEventListener("touchmove", touched, { passive: true });
  window.addEventListener("keydown", e => { if (SCROLL_KEYS.includes(e.key)) touched(); });
  // a link pressed while it plays goes where it says
  window.addEventListener("click", () => { lastInput = -Infinity; release(); }, true);

  window.addEventListener("scroll", () => {
    if (held) return;
    const y = window.scrollY;
    if (panelOpen()) { lastY = y; return; }   // scrolling in a panel is about the panel
    const next = wantOpen(open, y, lastY, window.innerHeight);
    lastY = y;
    if (next === open) return;
    open = next;
    play();
    const inScene = y < scene.offsetTop + scene.offsetHeight - window.innerHeight;
    const own = performance.now() - lastInput < INPUT_MS;
    if (own && inScene) hold(open ? window.innerHeight * REST_SCREENS : 0);
  }, { passive: true });
  /*
    Phones: Safari only lets a page stop a swipe from its very first
    movement, so waiting for the scroll event lets the first swipe carry you
    straight past the opening. Instead a finger moving up the first screen
    is claimed at once, and starts the opening when it has gone a little way.
  */
  const SWIPE_PX = 6;          // a finger this far up the screen is a scroll down
  const ZOOMED = 1.01;         // pinched in further than this, a finger is moving round the page, not scrolling it
  const zoomedIn = () => Boolean(window.visualViewport) && window.visualViewport.scale > ZOOMED;
  let touchFrom = null;
  window.addEventListener("touchstart", e => {
    const alone = e.touches.length === 1 && !panelOpen() && !zoomedIn();
    touchFrom = alone ? { x: e.touches[0].clientX, y: e.touches[0].clientY, onLink: Boolean(e.target.closest && e.target.closest("a, button")) } : null;
  }, { passive: true });
  window.addEventListener("touchmove", e => {
    if (touchFrom === null || open || held || !e.cancelable) return;
    if (e.touches.length !== 1 || window.scrollY > START_PX) return;
    const up = touchFrom.y - e.touches[0].clientY;
    if (up <= 0 || up < Math.abs(e.touches[0].clientX - touchFrom.x)) return;
    // a slightly shaky tap on a link is still a tap
    if (up < SWIPE_PX && touchFrom.onLink) return;
    e.preventDefault();
    if (up < SWIPE_PX) return;
    touchFrom = null;
    lastInput = performance.now();
    open = true;
    play();
    hold(window.innerHeight * REST_SCREENS);
  }, { passive: false });

  // ---- straight to the ring, for the keyboard and screen readers ----

  // Until the opening has played the gallery can't be reached with Tab, so
  // this button, seen only when it has the focus, plays it and goes there.
  const toRing = document.getElementById("to-ring");
  let goingToRing = false;
  function arriveAtRing() {
    if (!goingToRing || gallery.inert) return;
    goingToRing = false;
    const first = gallery.querySelector(".ring-want button, .ring-btn");
    if (first) first.focus({ preventScroll: true });
  }
  toRing.addEventListener("click", () => {
    goingToRing = true;
    jumpTo(window.innerHeight * REST_SCREENS);
    arriveAtRing();
  });

  still.addEventListener("change", () => { release(); play(); });
  paintAt(shown);
})(typeof globalThis !== "undefined" ? globalThis : this);

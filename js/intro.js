/*
  The introduction rolls away as you scroll, and the gallery behind it
  comes into focus. How far you've scrolled through the scene (0 to 1)
  drives everything, so scrolling back up plays it backwards.

  On the first screen the scroll hangs alone under a soft light, with
  nothing behind it. As it winds up and lifts away, the ring comes in
  behind it, a little close up and soft, and pulls back into focus. Once
  the scroll has gone it starts turning slowly by itself (js/ring.js).
  As the scroll winds up and leaves, the view pulls back until the whole
  ring stands in the middle, sharp.

    0    to 0.40  the roller winds the scroll up, gathering speed
    0.40 to 0.61  the wound scroll carries on at that same speed, slowing
                  as it dissolves away
    0.18 to 0.56  the gallery comes from soft focus to sharp
    0.20 to 0.60  the view pulls back from close up to the whole ring
    0.50 to 0.64  the front piece's name comes in, once it's sharp
    0.60 to 0.76  the headline rises in
    0.76 to 1     the gallery, settled: turn the ring, then on to Discover

  The scene is 340svh tall. The same values drive both scrolls: the
  handscroll on wide screens and the hanging scroll on tall ones (only
  one is shown). The ring reads how close up it is from
  window.WanderIntro.zoom.

  The progress glides toward where you've scrolled, so a mouse wheel's
  steps turn into one smooth motion. With reduced motion nothing is tied
  to scrolling: the scroll hangs open on the first screen and the gallery
  sits, already settled, on the next (css/scroll.css).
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

  // reduced motion: the scroll stays open, the gallery is already settled
  const STILL_FRAME = Object.freeze({ roll: 0, lift: 0, gone: 0, hidden: false, show: 1, haze: 0, head: 1, headZh: 1, zoom: 1, front: 1, cue: 1 });

  const api = { frameAt, STILL_FRAME, ROLL_END, LIFT_END, ZOOM_FROM };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  if (typeof document === "undefined") return;

  const scene = document.getElementById("scene");
  const scrolls = [document.getElementById("hanging"), document.getElementById("hand")].filter(Boolean);
  const gallery = document.getElementById("gallery");
  const cue = document.getElementById("cue");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const GLIDE_MS = 180;     // how long the progress takes to catch up (time constant)
  const MAX_STEP_MS = 100;  // a long pause (a background tab) doesn't jump

  root.WanderIntro = { zoom: 1, scrollGone: false };

  function target() {
    const travel = scene.offsetHeight - window.innerHeight;
    return travel > 0 ? clamp(window.scrollY / travel) : 1;
  }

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
    cue.style.opacity = String(f.cue);
  }

  const paintAt = p => paint(still.matches ? STILL_FRAME : frameAt(p));

  let shown = target();
  let running = false;
  let last = 0;
  function frame(now) {
    const goal = target();
    const gap = goal - shown;
    // by time, not by frame, so a slow device catches up just as fast
    const k = 1 - Math.exp(-Math.max(0, Math.min(now - last, MAX_STEP_MS)) / GLIDE_MS);
    last = now;
    shown = Math.abs(gap) < 0.0005 || still.matches ? goal : shown + gap * k;
    paintAt(shown);
    if (shown !== goal) requestAnimationFrame(frame);
    else running = false;
  }
  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", wake);
  still.addEventListener("change", wake);
  paintAt(shown);
})(typeof globalThis !== "undefined" ? globalThis : this);

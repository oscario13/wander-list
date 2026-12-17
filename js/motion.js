/*
  The ring's motion (js/ring.js), kept apart so it can be tested.

  The ring always comes to rest squarely on a piece. It glides there on a
  critically damped spring: the fastest way to arrive without wobbling
  past. The spring is solved exactly rather than stepped, so it moves the
  same on a slow phone as on a fast laptop.

  Scrolling on from the settled ring walks you round it: walked() says how
  far, in pieces, and leaving() how far you've passed through it to the
  page below.
*/
(function (root) {
  const STIFF = 7.5;      // how briskly the spring pulls (per second)
  const COAST_S = 0.32;   // how long a flick keeps carrying (seconds)

  // the piece angle nearest to this one
  const nearestSlot = (angle, step) => Math.round(angle / step) * step;

  // one moment of the spring pulling { x, v } toward goal, dt seconds long
  function spring(state, goal, dt) {
    const c1 = state.x - goal;
    const c2 = state.v + STIFF * c1;
    const e = Math.exp(-STIFF * dt);
    return {
      x: goal + (c1 + c2 * dt) * e,
      v: (c2 - STIFF * (c1 + c2 * dt)) * e
    };
  }

  // where a flick at velocity v (per second) would carry x to if left alone
  const project = (x, v) => x + v * COAST_S;

  // heights are in screens, counted down the pinned scene
  const WALK_FROM = 0.5;         // where the page rests once the opening has played (js/intro.js)
  const WALK_TO_END = 0.35;      // walking stops this far before the scene lets go...
  const LEAVE_PAST = 0.45;       // ...and you're through the ring this far after it
  const SCREEN_PER_PIECE = 0.11; // about one notch of a mouse wheel a piece

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  // how many pieces round the ring this much scrolling has taken you (y and end in screens)
  const walked = (y, end) => (clamp(y, WALK_FROM, Math.max(WALK_FROM, end - WALK_TO_END)) - WALK_FROM) / SCREEN_PER_PIECE;
  // 0 at the ring, 1 once you've passed through it
  function leaving(y, end) {
    const t = clamp((y - (end - WALK_TO_END)) / (WALK_TO_END + LEAVE_PAST), 0, 1);
    return t * t * (3 - 2 * t);
  }

  const api = { nearestSlot, spring, project, walked, leaving };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WanderMotion = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

/*
  The ring's motion (js/ring.js), kept apart so it can be tested.

  The ring always comes to rest squarely on a piece. It glides there on a
  critically damped spring: the fastest way to arrive without wobbling
  past. The spring is solved exactly rather than stepped, so it moves the
  same on a slow phone as on a fast laptop.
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

  const api = { nearestSlot, spring, project };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.WanderMotion = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

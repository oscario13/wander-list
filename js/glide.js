/*
  The small movements that join one thing to the next, used by both pages:

  fly(picture, to)   a picture travels from where you tapped it to where it
                     ends up: into the tray when you pick a piece, or up to
                     the large photo when you open "About this piece"
  rise(elements)     things below the fold come up as you reach them
  pictureFor(node)   the picture that goes with a button

  Everything still works, straight away, without any of it: nothing waits
  for a movement to finish, and with reduced motion none of it runs. The
  looks are in css/glide.css.
*/
(function (root) {
  if (typeof document === "undefined") return;
  const EASE = "cubic-bezier(0.32, 0.72, 0.12, 1)";
  const AFTER_MS = 80;              // a hidden tab may never report the end: tidy up anyway, this long after
  const MIN_PX = 24;                // smaller than this isn't worth sending anywhere
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => query.matches || !Element.prototype.animate;

  const HOLDERS = ".spot-piece, .pick-item, .work, .stop, .sheet-photo";
  // the photo beside a button, or the ring's front piece for the buttons under the ring
  function pictureFor(node) {
    const holder = node && node.closest && node.closest(HOLDERS);
    if (holder) return holder.querySelector("img");
    const underRing = node && node.closest && node.closest("#ring-want, .piece");
    return underRing ? document.querySelector(".piece.front img") : null;
  }

  // where it is, if you can see enough of it for the movement to make sense
  function placeOf(node) {
    if (!node) return null;
    const r = node.getBoundingClientRect();
    const seen = r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
    return seen && r.width >= MIN_PX && r.height >= MIN_PX ? r : null;
  }

  const middle = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

  /*
    Send `what` (a copy, not on the page yet) from one place to another.
    It's laid out at the larger of the two, so it stays sharp. Sideways and
    up-and-down run on different curves, which bends the path into an arc.
    done() runs once, when it lands.
  */
  function fly(what, from, to, { into = document.body, ms = 560, arc = false, round = false } = {}, done = () => {}) {
    const big = from.width > to.width ? from : to;
    const a = middle(from), b = middle(to);
    const box = document.createElement("div");
    box.className = "flying";
    box.setAttribute("aria-hidden", "true");
    Object.assign(box.style, { left: `${b.x - big.width / 2}px`, top: `${b.y - big.height / 2}px`, width: `${big.width}px`, height: `${big.height}px` });
    what.classList.add("flying-what");
    box.append(what);
    into.append(box);

    const opts = { duration: ms, easing: EASE, fill: "both" };
    box.animate([{ transform: `translateX(${a.x - b.x}px)` }, { transform: "none" }], arc ? { ...opts, easing: "cubic-bezier(0.3, 0, 0.3, 1)" } : opts);
    const moving = what.animate([
      { transform: `translateY(${a.y - b.y}px) scale(${from.width / big.width})`, borderRadius: "2px" },
      { transform: `scale(${to.width / big.width})`, borderRadius: round ? "50%" : "2px" }
    ], arc ? { ...opts, easing: "cubic-bezier(0.5, -0.12, 0.5, 1)" } : opts);

    let landed = false;
    const land = () => {
      if (landed) return;
      landed = true;
      box.remove();
      done();
    };
    moving.onfinish = land;
    setTimeout(land, ms + AFTER_MS);
  }

  // ---- things come up as you reach them ----

  const watcher = "IntersectionObserver" in window && !still()
    ? new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.replace("rise-wait", "risen");
      watcher.unobserve(e.target);
    }), { rootMargin: "0px 0px -8% 0px" })
    : null;
  // only what's still out of sight waits; anything already on the screen stays as it is
  function rise(nodes) {
    if (!watcher) return;
    nodes.forEach(node => {
      if (node.getBoundingClientRect().top < window.innerHeight) return;
      node.classList.add("rise-wait");
      watcher.observe(node);
    });
  }

  root.WanderGlide = { still, pictureFor, placeOf, fly, rise, EASE };
  rise(document.querySelectorAll("[data-rise]"));
})(typeof globalThis !== "undefined" ? globalThis : this);

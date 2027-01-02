/*
  A closer look: any large photo of a piece opens full screen, where you
  can zoom in and look around, with what to look for beside it. Every photo
  that does this carries a "Zoom in" tag (or a magnifier, where it's small),
  and the whole photo is the button.

  Tap to zoom in on a spot and tap again to come back out; pinch, scroll,
  or use + and −; drag to look around; ← → or a swipe for the next piece in
  its gallery. Our photos are 900 pixels, so past a point there's nothing
  more to see: a link goes on to the museum's own high-resolution ones.

  fit(), limit(), zoomAt() and maxZoom() are pure, so tests/zoom.test.js
  runs them in Node. A view is { k, x, y }: how many times larger than
  fitting the screen, and how far the photo's centre is from the stage's.
*/
(function (root) {
  const WHOLE = Object.freeze({ k: 1, x: 0, y: 0 });
  const LEAST_MAX = 2.5, MOST_MAX = 4;   // how far in you can go, whatever the photo and the screen
  const PAST_SHARP = 1.5;                // a photo may be drawn this much over its own pixels before it's only blur

  // the size the whole photo has on the stage
  function fit(photo, stage) {
    const s = Math.min(stage.w / photo.w, stage.h / photo.h);
    return { w: photo.w * s, h: photo.h * s };
  }
  const maxZoom = (photo, fitted) => Math.min(MOST_MAX, Math.max(LEAST_MAX, photo.w / fitted.w * PAST_SHARP));
  // never past the photo's edges, and centred in a direction where all of it fits
  function limit(view, fitted, stage, max) {
    const k = Math.min(max, Math.max(1, view.k));
    const keep = (at, size, room) => { const most = Math.max(0, (size * k - room) / 2); return Math.min(most, Math.max(-most, at)); };
    return { k, x: keep(view.x, fitted.w, stage.w), y: keep(view.y, fitted.h, stage.h) };
  }
  // k times as large, with what's under (px, py), counted from the stage's centre, staying there
  const zoomAt = (view, k, px, py) => ({ k, x: px - (px - view.x) * k / view.k, y: py - (py - view.y) * k / view.k });

  const api = { WHOLE, fit, maxZoom, limit, zoomAt };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  if (typeof document === "undefined") return;

  const L = root.WanderLang;
  const STEP = 1.6;            // each press of + or −
  const TAP_ZOOM = 2.5;        // where a tap takes you
  const TAP_PX = 8;            // a finger that moved less than this was a tap
  const SWIPE_PX = 50;
  const WHEEL = 0.002, PINCH_WHEEL = 0.01;   // a trackpad's pinch arrives as small wheel steps with ctrl
  const BACK_WAIT_MS = 700;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  const GLASS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.3 15.3L20 20M10.5 7.8v5.4M7.8 10.5h5.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const nameOf = p => (root.WanderVisit ? root.WanderVisit.name(p) : L.names(p).main);

  /** @returns {Element} goes last inside a photo's frame, and covers it. small: the magnifier alone */
  function button(p, small) {
    const b = el("button", small ? "zoom-btn small" : "zoom-btn");
    b.type = "button";
    b.dataset.zoom = p.id;
    b.setAttribute("aria-label", `${L.t("Zoom in: ", "放大細看：")}${nameOf(p)}`);
    const tag = el("span", "zoom-tag");
    tag.innerHTML = GLASS;
    if (!small) tag.append(el("span", null, L.t("Zoom in", "放大細看")));
    b.append(tag);
    return b;
  }

  function control(cls, text, label, run) {
    const b = el("button", cls, text);
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.addEventListener("click", run);
    return b;
  }

  const dialog = el("dialog", "zoom");
  dialog.id = "zoom";
  dialog.setAttribute("aria-labelledby", "zoom-title");
  const title = el("h2", "zoom-name");
  title.id = "zoom-title";
  title.tabIndex = -1;
  const sub = el("p", "zoom-sub");
  const close = control("sheet-close zoom-close", "×", L.t("Close", "關閉"), () => leave());
  const stage = el("div", "zoom-stage");
  const photo = el("img", "zoom-photo");
  photo.draggable = false;
  const hint = el("p", "zoom-hint", L.t("Tap the photo to zoom in, then drag to look around", "點一下圖片放大，再拖曳看細節"));
  const less = control("zoom-step", "−", L.t("Zoom out", "縮小"), () => zoomBy(1 / STEP));
  const more = control("zoom-step", "+", L.t("Zoom in", "放大"), () => zoomBy(STEP));
  const prev = control("zoom-turn prev", "←", "", () => turn(-1));
  const next = control("zoom-turn next", "→", "", () => turn(1));
  const at = el("span", "zoom-at");
  const words = el("div", "zoom-words");
  const bar = el("div", "zoom-bar");
  const steps = el("div", "zoom-steps");
  steps.append(less, more);
  const turns = el("div", "zoom-turns");
  turns.append(prev, at, next);
  bar.append(turns, steps);
  stage.append(photo, hint);
  const side = el("div", "zoom-side");
  side.append(title, sub, words);
  dialog.append(close, stage, bar, side);
  document.body.append(dialog);

  let piece = null;       // the one on show
  let view = WHOLE;
  let opener = null;
  let pushed = false;     // whether opening it added a step to the browser's history
  let after = null;       // what to do once the browser has finished stepping back

  // ---- drawing ----

  const room = () => ({ w: stage.clientWidth, h: stage.clientHeight });
  const size = () => ({ w: photo.naturalWidth || 1, h: photo.naturalHeight || 1 });
  function draw(wanted, smooth) {
    const fitted = fit(size(), room());
    const max = maxZoom(size(), fitted);
    view = limit(wanted, fitted, room(), max);
    photo.style.width = `${fitted.w}px`;
    photo.style.height = `${fitted.h}px`;
    photo.style.marginLeft = `${-fitted.w / 2}px`;
    photo.style.marginTop = `${-fitted.h / 2}px`;
    photo.classList.toggle("smooth", Boolean(smooth));
    photo.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`;
    stage.classList.toggle("in", view.k > 1);
    less.disabled = view.k <= 1;
    more.disabled = view.k >= max - 0.001;
    if (view.k > 1) dialog.classList.add("tried");   // the hint has done its job
  }
  const zoomBy = by => draw(zoomAt(view, view.k * by, 0, 0), true);

  function look(p) {
    const story = root.WanderPiece.text(p.id, L.code());
    const d = root.WanderDetails.DETAILS[p.id];
    const about = control("zoom-about", L.t("Read its story", "看它的故事"), `${L.t("Read its story: ", "看它的故事：")}${nameOf(p)}`, () => {
      const from = opener;
      leave(() => root.WanderPiece.open(p.id, from));
    });
    const out = el("a", "sheet-page", d.photos > 1 ? L.t(`Even closer: the museum's ${d.photos} high-resolution photos`, `看得更近：故宮的${d.photos}張高解析圖片`)
      : d.photos ? L.t("Even closer: the museum's high-resolution photo", "看得更近：故宮的高解析圖片")
      : L.t("The museum's Open Data record", "故宮 Open Data 典藏資料"));
    const arrow = el("span", null, "↗");
    arrow.setAttribute("aria-hidden", "true");
    out.append(arrow, el("span", "sr-only", L.t("(opens in a new tab)", "（在新分頁開啟）")));
    out.href = root.WanderDetails.closeUp(p.id);
    out.target = "_blank";
    out.rel = "noopener";
    words.replaceChildren(
      el("h3", "sheet-look-head", L.t("Look for", "找找看")),
      el("p", "zoom-look", story ? story.look : L.t(p.line, p.lineZh)),
      about, out,
      root.WanderPiece.credit(p, "p")
    );
  }

  function show(p) {
    piece = p;
    const names = L.names(p);
    title.textContent = nameOf(p);
    sub.textContent = names.sub;
    sub.lang = names.subLang;
    photo.classList.remove("ready");
    photo.alt = L.t(p.name, p.zh);
    photo.src = root.WanderPhoto.src(p.id);
    view = WHOLE;
    const n = root.WanderPiece.neighbours(p.id, root.COLLECTION);
    at.textContent = `${n.at} / ${n.count}`;
    prev.setAttribute("aria-label", `${L.t("Previous: ", "上一件：")}${nameOf(n.prev)}`);
    next.setAttribute("aria-label", `${L.t("Next: ", "下一件：")}${nameOf(n.next)}`);
    look(p);
    side.scrollTop = 0;
    if (photo.complete && photo.naturalWidth) loaded();
    [n.prev, n.next].forEach(q => { new Image().src = root.WanderPhoto.src(q.id); });
  }
  function loaded() {
    draw(view);
    photo.classList.add("ready");
  }
  photo.addEventListener("load", loaded);
  // no signal: its name stands in, as everywhere else (js/photo.js)
  photo.addEventListener("error", () => {
    const missing = root.WanderPhoto.none(piece);
    missing.classList.add("zoom-none");
    stage.append(missing);
  });
  function turn(by) {
    const n = root.WanderPiece.neighbours(piece.id, root.COLLECTION);
    clearMissing();
    show(by < 0 ? n.prev : n.next);
  }
  const clearMissing = () => stage.querySelectorAll(".zoom-none").forEach(x => x.remove());

  // ---- opening and closing ----

  function open(id, from) {
    const p = root.COLLECTION.find(x => x.id === id);
    if (!p || dialog.open) return false;
    opener = from || document.activeElement;
    // a step in the history, so a phone's Back button closes this and not the page
    try { history.pushState({ zoom: id }, ""); pushed = true; } catch (e) { pushed = false; }
    dialog.showModal();
    document.body.classList.add("zoom-open");
    clearMissing();
    show(p);
    title.focus({ preventScroll: true });
    return true;
  }
  /*
    Closing takes that step back, which finishes a moment later. Anything
    that changes the address (opening a piece's story) has to wait for it.
  */
  function leave(then) {
    after = then || null;
    dialog.close();
  }
  function finish() {
    const run = after;
    after = null;
    // you walked on to another piece in here: the panel behind follows
    const sheet = document.querySelector("#piece-sheet[open]");
    if (run) run();
    else if (sheet && piece && sheet.dataset.piece !== piece.id) root.WanderPiece.open(piece.id);
    const back = sheet ? sheet.querySelector(".zoom-btn") : opener;
    if (!run && back && back.isConnected) back.focus({ preventScroll: true });
  }
  dialog.addEventListener("close", () => {
    document.body.classList.remove("zoom-open");
    if (!pushed) { finish(); return; }
    pushed = false;
    let done = false;
    const once = () => { if (done) return; done = true; window.removeEventListener("popstate", once); finish(); };
    window.addEventListener("popstate", once);
    setTimeout(once, BACK_WAIT_MS);   // if the browser never reports it
    history.back();
  });
  window.addEventListener("popstate", () => {
    if (!dialog.open) return;
    pushed = false;        // Back was pressed: the step is already gone
    dialog.close();
  });

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-zoom]");
    if (b) open(b.dataset.zoom, b);
  });

  // ---- fingers, mouse and keys ----

  const fingers = new Map();
  let start = null;       // { x, y, moved, many } of this touch
  const middle = () => { const r = stage.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const spread = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 });

  stage.addEventListener("pointerdown", e => {
    if (e.button > 0) return;
    if (!fingers.size) start = { x: e.clientX, y: e.clientY, moved: false, many: false };
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size > 1) start = { ...start, many: true };
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* already lifted */ }
  });
  stage.addEventListener("pointermove", e => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const before = [...fingers.values()];
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > TAP_PX) start = { ...start, moved: true };
    if (fingers.size === 2) {
      const a = spread(before), b = spread([...fingers.values()]), c = middle();
      const zoomed = zoomAt(view, Math.max(1, view.k * b.d / a.d), a.x - c.x, a.y - c.y);
      draw({ ...zoomed, x: zoomed.x + b.x - a.x, y: zoomed.y + b.y - a.y });
    } else if (fingers.size === 1 && view.k > 1 && start.moved) {
      draw({ ...view, x: view.x + e.clientX - was.x, y: view.y + e.clientY - was.y });
    }
  });
  function lift(e) {
    if (!fingers.delete(e.pointerId) || fingers.size || e.type === "pointercancel" || start.many) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!start.moved) {
      const c = middle();
      draw(view.k > 1 ? WHOLE : zoomAt(view, TAP_ZOOM, e.clientX - c.x, e.clientY - c.y), true);
    } else if (view.k === 1 && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? -1 : 1);
  }
  stage.addEventListener("pointerup", lift);
  stage.addEventListener("pointercancel", lift);
  stage.addEventListener("wheel", e => {
    e.preventDefault();
    const c = middle();
    const k = Math.max(1, view.k * Math.exp(-e.deltaY * (e.ctrlKey ? PINCH_WHEEL : WHEEL)));
    draw(zoomAt(view, k, e.clientX - c.x, e.clientY - c.y));
  }, { passive: false });
  dialog.addEventListener("keydown", e => {
    const run = { ArrowLeft: () => turn(-1), ArrowRight: () => turn(1), "+": () => zoomBy(STEP), "=": () => zoomBy(STEP), "-": () => zoomBy(1 / STEP) }[e.key];
    if (!run || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    run();
  });
  window.addEventListener("resize", () => { if (dialog.open && photo.naturalWidth) draw(view); });

  root.WanderZoom = { ...api, button, open, view: () => view };
})(typeof globalThis !== "undefined" ? globalThis : this);

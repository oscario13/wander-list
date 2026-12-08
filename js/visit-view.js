/*
  My visit, on the page: the tray along the bottom that collects your
  picks, the route view that sorts them into a walk (top floor down), the
  front piece's "Want to see" under the ring's caption, starter plans
  ("wander:start", from the empty route view's time buttons), and share links.
  The list itself is js/visit.js (window.WanderVisit).

  The times are a rough model by this guide (see TIME in js/visit.js),
  and the floor diagram is a schematic: rooms in number order, not the
  museum's real floor plan.
*/
(function (root) {
  const V = root.WanderVisit;
  const tray = document.getElementById("visit-tray");
  const dialog = document.getElementById("visit-route");
  if (!V || !tray || !dialog) return;

  const COLLECTION = root.COLLECTION || [];
  const TRAY_THUMBS = 5;                           // thumbnails before "+N"
  const COACH_KEY = "wander-list:coach:v1";
  // the entrance's time buttons, in words
  const START_LABELS = Object.freeze({ 60: "an hour", 120: "two hours", 240: "half a day" });
  // the empty route view offers them too, worded as on the scroll
  const START_CHOICES = Object.freeze([[60, "1 hour"], [120, "2 hours"], [240, "Half a day"]]);
  const PULSE_MS = 900;
  const COACH_MS = 9000;                           // the tip tidies itself away if not dismissed
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // every floor and room the collection has, for the schematic (not a real plan)
  const FLOORS = [...new Set(COLLECTION.map(p => p.floor))].sort((a, b) => b - a)
    .map(floor => ({ floor, rooms: [...new Set(COLLECTION.filter(p => p.floor === floor).map(p => p.room))].sort() }));

  // ---- small helpers ----

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function zh(tag, cls, text) {
    const node = el(tag, cls, text);
    node.lang = "zh-Hant";
    return node;
  }
  const thumb = (p, cls) => root.WanderPhoto.thumb(p, cls);
  function button(cls, text, onClick) {
    const b = el("button", cls, text);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }
  const plural = n => `${n} ${n === 1 ? "piece" : "pieces"}`;
  function remember(key) {
    try { root.localStorage.setItem(key, "1"); } catch (e) { /* not saved: it may show once more next visit, which is harmless */ }
  }
  function remembered(key) {
    try { return root.localStorage.getItem(key) === "1"; } catch (e) { return false; }
  }

  // ---- the tray ----

  const trayThumbs = el("div", "tray-thumbs");
  trayThumbs.setAttribute("aria-hidden", "true");
  const trayText = el("p", "tray-text");
  trayText.setAttribute("aria-live", "polite");
  const trayGo = button("tray-go", "See my route →", () => openRoute());
  const COACH_TIP = "Your picks collect here. They'll be sorted by floor.";
  const coach = el("div", "tray-coach");
  coach.hidden = true;
  const coachText = el("p", "", COACH_TIP);
  coach.append(coachText, button("tray-coach-x", "×", hideCoach));
  coach.lastChild.setAttribute("aria-label", "Dismiss tip");
  const trayInner = el("div", "tray-inner");
  trayInner.append(trayThumbs, trayText, trayGo);
  tray.append(coach, trayInner);

  function hideCoach() {
    coach.hidden = true;
    document.body.classList.remove("coaching");
  }
  let coachTimer = 0;
  function showCoach(text) {
    coachText.textContent = text;
    coach.hidden = false;
    document.body.classList.add("coaching");
    clearTimeout(coachTimer);
    coachTimer = setTimeout(hideCoach, COACH_MS);
  }
  function maybeCoach(before, after) {
    if (before || !after || remembered(COACH_KEY)) return;
    remember(COACH_KEY);
    showCoach(COACH_TIP);
  }

  function paintTray() {
    const ids = V.list();
    const up = ids.length > 0;
    tray.classList.toggle("up", up);
    tray.setAttribute("aria-hidden", String(!up));
    tray.inert = !up;
    document.body.classList.toggle("has-tray", up);
    if (!up) { hideCoach(); return; }
    const shown = ids.slice(-TRAY_THUMBS).reverse();
    const byId = new Map((root.COLLECTION || []).map(p => [p.id, p]));
    trayThumbs.replaceChildren(...shown.map(id => byId.get(id)).filter(Boolean).map(p => thumb(p, "tray-thumb")));
    if (ids.length > TRAY_THUMBS) trayThumbs.append(el("span", "tray-more", `+${ids.length - TRAY_THUMBS}`));
    const strong = el("strong", "", plural(ids.length));
    trayText.replaceChildren(strong, el("span", "tray-sep", " · "), document.createTextNode(V.formatDuration(V.plan().minutes)));
  }
  function pulseTray() {
    if (still.matches) return;
    tray.classList.remove("pulse");
    void tray.offsetWidth;
    tray.classList.add("pulse");
    setTimeout(() => tray.classList.remove("pulse"), PULSE_MS);
  }

  // ---- the nav button the entrance draws (it may not be there yet) ----

  function paintNav() {
    const count = document.getElementById("nav-visit-count");
    const n = V.list().length;
    if (count) count.textContent = String(n);
    // quiet (gold outline) while empty, so the first screen has one cinnabar accent, the seal
    const nav = document.getElementById("nav-visit");
    if (nav) nav.classList.toggle("empty", !n);
  }
  document.addEventListener("click", e => {
    const nav = e.target.closest && e.target.closest("#nav-visit");
    if (nav) { e.preventDefault(); openRoute(nav); }
  });

  // ---- the route view ----

  let notice = null;            // a one-off message at the top: a shared link, a starter plan
  let returnTo = null;          // where focus goes back to when it closes
  let confirmingClear = false;

  function header(plan) {
    const head = el("header", "route-head");
    const title = el("h2", "route-title", "Your visit");
    title.id = "route-title";
    const close = button("route-close", "×", closeRoute);
    close.setAttribute("aria-label", "Close my visit");
    head.append(title, close);
    if (!plan.stops.length) return head;
    const sum = el("div", "route-sum");
    sum.append(el("span", "route-chip", `≈ ${V.formatDuration(plan.minutes).replace("~", "")}`),
      el("span", "route-count", plural(plan.stops.length)),
      el("p", "route-rough", `A rough estimate by this guide, not museum data: about ${V.TIME.PER_PIECE} min at each piece, ${V.TIME.BETWEEN_ROOMS} min between rooms and ${V.TIME.FLOOR_CHANGE} min to change floors.`));
    head.append(sum);
    return head;
  }

  function noticeBox() {
    if (!notice) return null;
    const box = el("div", "route-notice");
    box.setAttribute("role", "status");
    box.append(el("p", "", notice.text));
    if (notice.action) box.append(button("route-btn", notice.action.label, notice.action.run));
    return box;
  }

  // the floors stacked, the rooms in number order, lit where you're going: a schematic
  function schematic(plan) {
    const fig = el("figure", "route-map");
    const stopsIn = room => plan.stops.filter(s => s.piece.room === room);
    FLOORS.forEach(({ floor, rooms }) => {
      const row = el("div", "map-floor");
      row.append(el("span", "map-label", `${floor}F`));
      const roomsBox = el("div", "map-rooms");
      rooms.forEach(room => {
        const here = stopsIn(room);
        const box = el("div", `map-room${here.length ? " lit" : ""}`);
        box.append(el("span", "map-room-n", room));
        const seals = el("span", "map-seals");
        here.forEach(s => seals.append(el("span", "seal", String(s.n))));
        box.append(seals);
        roomsBox.append(box);
      });
      row.append(roomsBox);
      fig.append(row);
    });
    fig.append(el("figcaption", "map-note", "Schematic, not to scale: the rooms in number order, not the museum's floor plan."));
    fig.setAttribute("aria-label", "Which rooms you'll visit on each floor (schematic)");
    return fig;
  }

  function stopItem(stop) {
    const p = stop.piece;
    const li = el("li", "stop");
    li.dataset.piece = p.id;
    const words = el("div", "stop-words");
    words.append(el("span", "stop-name", V.name(p)), zh("span", "stop-zh", p.zh), el("span", "stop-room", `Room ${p.room} · About ›`));
    // the picture and name open "About this piece" (js/piece-sheet.js): what to look for, standing in front of it
    const open = el("button", "stop-open");
    open.type = "button";
    open.dataset.about = p.id;
    open.setAttribute("aria-label", `About ${V.name(p)}, Room ${p.room}`);
    open.append(thumb(p, "stop-thumb"), words);
    const remove = button("stop-remove", "Remove", () => removeStop(p.id));
    remove.setAttribute("aria-label", `Remove ${V.name(p)} from my visit`);
    li.append(el("span", "seal stop-seal", String(stop.n)), open, remove);
    return li;
  }

  function floorList(plan) {
    const box = el("div", "route-floors");
    plan.floors.forEach(f => {
      const sec = el("section", "route-floor");
      sec.append(el("h3", "route-floor-head", `Floor ${f.floor} · ${plural(f.stops.length)} · ${V.formatDuration(f.minutes)}`));
      const ol = el("ol", "stops");
      f.stops.forEach(s => ol.append(stopItem(s)));
      sec.append(ol);
      box.append(sec);
    });
    return box;
  }

  function emptyState() {
    const box = el("div", "route-empty");
    box.append(el("p", "route-empty-big", "Nothing picked yet."),
      el("p", "", "Start with the must-sees: open a gallery and tap “+ Want to see” on anything you'd walk across a room for."),
      button("route-btn", "Go to the must-sees ↓", goToMustSees));
    // a ready-made plan for the time you have
    const starts = el("div", "route-starts");
    starts.append(el("p", "", "Or let this guide start one for the time you have:"),
      ...START_CHOICES.map(([minutes, label]) => button("route-btn quiet", label, () => startFromRoute(minutes))));
    box.append(starts);
    return box;
  }
  // draw again once the plan and its note are both set, and keep focus inside the dialog
  function startFromRoute(minutes) {
    document.dispatchEvent(new CustomEvent("wander:start", { detail: { minutes } }));
    render(".route-close");
  }
  function goToMustSees() {
    closeRoute();
    const halls = document.getElementById("halls");
    if (halls) halls.scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "center" });
  }

  function footer(plan) {
    const foot = el("footer", "route-foot");
    if (!plan.stops.length) return foot;
    const status = el("p", "route-share-status");
    status.setAttribute("role", "status");
    const share = button("route-btn", "Copy share link", () => copyLink(status));
    const saved = el("p", "route-saved", V.saved()
      ? "Saved on this device. The link holds only which pieces, nothing about you."
      : "Couldn't save on this device (storage is blocked). Copy the share link to keep your picks.");
    foot.append(share, clearControl(), status, saved);
    return foot;
  }

  // "Clear" asks once before it empties the list
  function clearControl() {
    const box = el("div", "route-clear");
    if (!confirmingClear) {
      box.append(button("route-btn quiet", "Clear", () => { confirmingClear = true; render(".route-clear .danger"); }));
      return box;
    }
    box.append(el("span", "route-clear-q", `Remove all ${plural(V.list().length)}?`),
      button("route-btn danger", "Yes, clear", () => { confirmingClear = false; notice = null; V.set([]); render(".route-close"); }),
      button("route-btn quiet", "Keep them", () => { confirmingClear = false; render(".route-clear .route-btn"); }));
    return box;
  }

  async function copyLink(status) {
    const url = V.shareUrl();
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error("Clipboard not available here");
      await navigator.clipboard.writeText(url);
      status.textContent = "Link copied. Anyone who opens it sees these pieces, sorted into the same route.";
    } catch (e) {
      // no clipboard: show the link, selected, to copy by hand
      const field = el("input", "route-share-field");
      field.readOnly = true;
      field.value = url;
      field.setAttribute("aria-label", "Share link");
      status.replaceChildren(el("span", "", "Couldn't copy automatically. Copy the link from here: "), field);
      field.focus();
      field.select();
    }
  }

  function removeStop(id) {
    const items = [...dialog.querySelectorAll(".stop")];
    const at = items.findIndex(li => li.dataset.piece === id);
    V.remove(id);
    // keep focus near where it was: the next stop's Remove, or the previous one's
    const left = [...dialog.querySelectorAll(".stop-remove")];
    const next = left[Math.min(at, left.length - 1)] || dialog.querySelector(".route-btn, .route-close");
    if (next) next.focus();
  }

  function render(focusSelector) {
    const plan = V.plan();
    const body = el("div", "route-body");
    if (plan.stops.length) body.append(schematic(plan), floorList(plan));
    else body.append(emptyState());
    const parts = [header(plan), noticeBox(), body, footer(plan)].filter(Boolean);
    dialog.replaceChildren(...parts);
    if (focusSelector) {
      const target = dialog.querySelector(focusSelector);
      if (target) target.focus();
    }
  }

  function openRoute(from) {
    returnTo = from || document.activeElement;
    confirmingClear = false;
    render();
    if (!dialog.open) {
      try { dialog.showModal(); } catch (e) { dialog.setAttribute("open", ""); }
    }
    document.body.classList.add("route-open");
    const first = dialog.querySelector(".route-title");
    if (first) { first.tabIndex = -1; first.focus(); }
  }
  function closeRoute() {
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener("close", () => {
    document.body.classList.remove("route-open");
    notice = null;
    const back = returnTo && returnTo.isConnected ? returnTo : trayGo;
    if (back && back.focus) back.focus();
  });
  // a click on the dimmed backdrop (outside the panel) closes it too
  dialog.addEventListener("click", e => { if (e.target === dialog) closeRoute(); });
  // keep Tab inside the panel
  dialog.addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    const focusable = [...dialog.querySelectorAll("button, input, [href]")].filter(x => !x.disabled);
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // ---- the ring's front piece gets a "Want to see" too ----

  function paintRingWant(id) {
    const slot = document.getElementById("ring-want");
    const piece = id && V.piece(id);
    if (!slot) return;
    slot.replaceChildren(...(piece ? [V.wantButton(piece, "want-ring")] : []));
  }
  document.addEventListener("wander:front", e => paintRingWant(e.detail && e.detail.id));

  // ---- starter plans, from the route view's "for the time you have" buttons ----

  document.addEventListener("wander:start", e => {
    const minutes = Number(e.detail && e.detail.minutes);
    if (!START_LABELS[minutes]) {
      console.warn("Wander List: ignoring a starter plan for an unexpected length of time.", e.detail);
      return;
    }
    if (V.list().length) { pulseTray(); return; }
    const picked = V.starter(minutes);
    V.set(picked);
    notice = { text: V.starterNote(minutes, picked) };
    // say what you got right where it landed, not only inside the route view
    showCoach(notice.text);
    pulseTray();
  });

  // ---- a shared link: #visit=id,id,… ----

  function readSharedLink() {
    const shared = V.readShare(location.hash);
    if (shared === null) return;
    // take the ids out of the address bar, so a reload doesn't apply them again
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { console.warn(e); }
    if (!shared.length) {
      notice = { text: "That share link didn't hold any pieces this guide knows, so nothing was changed." };
      openRoute();
      return;
    }
    const mine = V.list();
    const same = mine.length === shared.length && shared.every(id => mine.includes(id));
    if (same) return;
    V.set(shared);
    notice = mine.length
      ? { text: `You opened a shared visit, ${plural(shared.length)}. It replaced your own picks on this device.`,
          action: { label: `Put back my ${plural(mine.length)}`, run: () => { notice = null; V.set(mine); render(".route-close"); } } }
      : { text: `You opened a shared visit: ${plural(shared.length)}, sorted top floor down.` };
    openRoute();
  }

  // ---- keep everything in step ----

  let count = V.list().length;
  V.onChange(ids => {
    maybeCoach(count, ids.length);
    count = ids.length;
    paintTray();
    paintNav();
    if (dialog.open) render();
  });

  paintTray();
  paintNav();
  window.addEventListener("load", paintNav);
  if (root.WanderRing && root.WanderRing.front) paintRingWant(root.WanderRing.front);
  readSharedLink();
})(typeof globalThis !== "undefined" ? globalThis : this);

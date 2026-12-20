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
  const L = root.WanderLang;   // English or Chinese
  const tray = document.getElementById("visit-tray");
  const dialog = document.getElementById("visit-route");
  if (!V || !tray || !dialog) return;

  const COLLECTION = root.COLLECTION || [];
  const TRAY_THUMBS = 5;                           // thumbnails before "+N"
  const COACH_KEY = "wander-list:coach:v1";
  // the entrance's time buttons, in words
  const START_LABELS = Object.freeze({ 60: "an hour", 120: "two hours", 240: "half a day" });
  // the empty route view offers them too
  const START_CHOICES = Object.freeze([[60, L.t("1 hour", "1小時")], [120, L.t("2 hours", "2小時")], [240, L.t("Half a day", "半天")]]);
  const STRIP_AFTER_PX = 24;                       // scrolled this far, × gets its strip (css/visit.css)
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
  // the name in the other language, small under the first
  function sub(tag, cls, p) {
    const node = el(tag, cls, L.names(p).sub);
    node.lang = L.names(p).subLang;
    return node;
  }
  const thumb = (p, cls) => root.WanderPhoto.thumb(p, cls);
  function button(cls, text, onClick) {
    const b = el("button", cls, text);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }
  const plural = L.pieces;
  const left = minutes => L.t(`${V.formatDuration(minutes)} left`, `還要${V.formatDuration(minutes)}`);
  const seenOf = pr => L.t(`${pr.seen} of ${pr.total} seen`, `已看${pr.seen}／${pr.total}件`);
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
  // what changed, said once. It's outside the tray, which is hidden from screen readers until it has something in it
  const say = el("p", "sr-only");
  say.setAttribute("role", "status");
  tray.after(say);
  // and in the route view, for while that's open: it stays there when the rest is drawn again
  const sayInRoute = el("p", "sr-only");
  sayInRoute.setAttribute("role", "status");
  const SAY_MS = 150;      // a moment after it's on the page, or screen readers miss it
  function tell(node, text) {
    node.textContent = "";
    setTimeout(() => { node.textContent = text; }, SAY_MS);
  }
  const trayGo = button("tray-go", L.t("See my route →", "看我的路線 →"), () => openRoute());
  const COACH_TIP = L.t("Your picks collect here. They'll be sorted by floor.", "你選的文物會收在這裡，並依樓層排好。");
  const coach = el("div", "tray-coach");
  coach.hidden = true;
  const coachText = el("p", "", COACH_TIP);
  coach.append(coachText, button("tray-coach-x", "×", hideCoach));
  coach.lastChild.setAttribute("aria-label", L.t("Dismiss tip", "關閉提示"));
  const trayInner = el("div", "tray-inner");
  trayInner.append(trayThumbs, trayText, trayGo);
  tray.append(coach, trayInner);

  function hideCoach() {
    coach.hidden = true;
    document.body.classList.remove("coaching");
  }
  let coachTimer = 0;
  let coachSaid = "";
  function showCoach(text) {
    coachText.textContent = text;
    coachSaid = text;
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
    const pr = V.progress();
    const strong = el("strong", "", pr.seen ? seenOf(pr) : plural(ids.length));
    const time = pr.done ? L.t("all done", "全部看完") : pr.seen ? left(pr.minutesLeft) : V.formatDuration(V.plan().minutes);
    trayText.replaceChildren(strong, el("span", "tray-sep", " · "), document.createTextNode(time));
  }
  // ---- what you picked goes into the tray ----

  const glide = root.WanderGlide || null;          // the small movements (js/glide.js); fine without
  const moves = () => Boolean(glide) && !glide.still();
  // the button being pressed right now, noted before its click does anything
  let pressed = null;
  document.addEventListener("click", e => {
    pressed = (e.target.closest && e.target.closest("button.want, button.pick")) || null;
    setTimeout(() => { pressed = null; }, 0);
  }, true);

  // where a thumbnail will be once the tray is all the way up
  function settled(node) {
    const r = node.getBoundingClientRect();
    const rising = tray.getBoundingClientRect().top - (window.innerHeight - tray.offsetHeight);
    return new DOMRect(r.left, r.top - rising, r.width, r.height);
  }
  function catchPicks(added) {
    if (!added.length || !moves() || document.querySelector("dialog[open]")) return;
    const thumbs = [...trayThumbs.querySelectorAll(".tray-thumb")].slice(0, added.length);
    const land = t => { t.classList.remove("away"); t.classList.add("caught"); };
    const picture = added.length === 1 && pressed ? glide.pictureFor(pressed) : null;
    const from = glide.placeOf(picture);
    if (!from || !thumbs[0]) {
      thumbs.forEach((t, i) => { t.style.setProperty("--n", String(i)); land(t); });
      return;
    }
    const copy = el("img");
    copy.src = picture.currentSrc || picture.src;
    copy.alt = "";
    thumbs[0].classList.add("away");
    glide.fly(copy, from, settled(thumbs[0]), { ms: 620, arc: true, round: true }, () => land(thumbs[0]));
  }
  function bumpCount() {
    const n = document.getElementById("nav-visit-count");
    if (!n) return;
    n.classList.remove("bump");
    void n.offsetWidth;
    n.classList.add("bump");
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
  let told = null;              // the message screen readers have been told
  let confirmingClear = false;

  function header(plan) {
    const head = el("header", "route-head");
    const title = el("h2", "route-title", L.t("Your visit", "我的行程"));
    title.id = "route-title";
    title.tabIndex = -1;     // so focus can land here when it opens, or when what had it is gone
    const close = button("route-close", "×", closeRoute);
    close.setAttribute("aria-label", L.t("Close my visit", "關閉我的行程"));
    head.append(title, close);
    if (!plan.stops.length) return head;
    const sum = el("div", "route-sum");
    sum.append(el("span", "route-chip", L.t(`≈ ${V.formatDuration(plan.minutes).replace("~", "")}`, V.formatDuration(plan.minutes))),
      el("span", "route-count", plural(plan.stops.length)),
      el("p", "route-rough", L.t(
        `A rough estimate by this guide, not museum data: about ${V.TIME.PER_PIECE} min at each piece, ${V.TIME.BETWEEN_ROOMS} min between rooms and ${V.TIME.FLOOR_CHANGE} min to change floors.`,
        `這是本導覽的粗略估計，不是故宮的資料：每件約${V.TIME.PER_PIECE}分鐘，換陳列室約${V.TIME.BETWEEN_ROOMS}分鐘，換樓層約${V.TIME.FLOOR_CHANGE}分鐘。`)));
    head.append(sum);
    return head;
  }

  /*
    Walking it, in the galleries: how far along you are, about how long is
    left, and the next stop, with a way to jump to it. Ticks live on this
    device only (js/visit.js), never in a share link.
  */
  function walking() {
    const pr = V.progress();
    const box = el("div", `route-walk${pr.done ? " done" : ""}`);
    if (pr.done) {
      box.append(el("p", "route-walk-line", L.t(`All ${plural(pr.total)} seen. That's your visit.`, `${pr.total}件全部看完了！`)),
        button("route-btn quiet small", L.t("Clear ticks", "清除勾選"), clearTicks));
      return box;
    }
    if (pr.seen) {
      const bar = el("div", "route-walk-bar");
      bar.setAttribute("role", "progressbar");
      bar.setAttribute("aria-label", L.t("Pieces seen", "已看的文物"));
      bar.setAttribute("aria-valuemin", "0");
      bar.setAttribute("aria-valuemax", String(pr.total));
      bar.setAttribute("aria-valuenow", String(pr.seen));
      bar.style.setProperty("--done", String(pr.seen / pr.total));
      box.append(bar, el("p", "route-walk-line",
        `${seenOf(pr)} · ${left(pr.minutesLeft)}`));
    } else {
      box.append(el("p", "route-walk-line hint", L.t("At the museum? Tap a stop's number once you've seen it, and this keeps your place.", "到故宮了嗎？看完一件就點一下它的編號，這裡會幫你記住看到哪裡。")));
    }
    const p = pr.next.piece;
    const next = el("p", "route-walk-next");
    next.append(el("span", "route-walk-label", L.t("Next", "下一件")), el("span", "seal small", String(pr.next.n)),
      el("span", "route-walk-name", L.t(`${V.name(p)}, ${p.floor}F Room ${p.room}`, `${V.name(p)}，${L.floor(p.floor)}${L.room(p.room)}`)));
    box.append(next, button("route-btn small", L.t("Go to it ↓", "跳到這件 ↓"), () => goToStop(p.id)));
    if (pr.seen) box.append(button("route-btn quiet small", L.t("Clear ticks", "清除勾選"), clearTicks));
    return box;
  }
  function goToStop(id) {
    const li = dialog.querySelector(`.stop[data-piece="${CSS.escape(id)}"]`);
    if (!li) return;
    li.scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "center" });
    const tick = li.querySelector(".stop-tick");
    if (tick) tick.focus({ preventScroll: true });
  }
  function clearTicks() {
    gliding(() => {
      V.clearSeen();
      render(".route-title");
    });
  }
  function toggleTick(id) {
    gliding(() => {
      V.toggleSeen(id);
      render(`.stop[data-piece="${CSS.escape(id)}"] .stop-tick`);
    });
    const seal = dialog.querySelector(`.stop[data-piece="${CSS.escape(id)}"] .stop-seal`);
    if (seal) seal.classList.add("stamped");
  }

  /*
    Every change draws the route again from scratch, so on its own nothing
    would move, it would only jump. This notes where each stop was and how
    full the bar was, makes the change, and slides them on from there.
  */
  const SLIDE_MAX_PX = 400;        // further than this reads as a new page, not a move
  const stopsNow = () => [...dialog.querySelectorAll(".stop")];
  const barNow = () => dialog.querySelector(".route-walk-bar");
  const fullness = bar => (bar ? Number(bar.style.getPropertyValue("--done")) || 0 : 0);
  function gliding(change) {
    if (!moves()) { change(); return; }
    const was = new Map(stopsNow().map(li => [li.dataset.piece, li.getBoundingClientRect().top]));
    const wasFull = fullness(barNow());
    change();
    stopsNow().forEach(li => {
      const by = was.has(li.dataset.piece) ? was.get(li.dataset.piece) - li.getBoundingClientRect().top : 0;
      if (Math.abs(by) < 1 || Math.abs(by) > SLIDE_MAX_PX) return;
      li.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 360, easing: glide.EASE });
    });
    const bar = barNow();
    if (bar && fullness(bar) !== wasFull) {
      bar.animate([{ width: `${wasFull * 100}%` }, { width: `${fullness(bar) * 100}%` }], { duration: 600, easing: glide.EASE, pseudoElement: "::before" });
    }
  }

  function noticeBox() {
    if (!notice) return null;
    const box = el("div", "route-notice");
    box.append(el("p", "", notice.text));
    if (notice.action) box.append(button("route-btn", notice.action.label, notice.action.run));
    return box;
  }

  // the floors stacked, the rooms in number order, lit where you're going: a schematic
  function schematic(plan) {
    const fig = el("figure", "route-map");
    const stopsIn = room => plan.stops.filter(s => s.piece.room === room);
    const pr = V.progress();
    const nextId = pr.seen && pr.next ? pr.next.piece.id : null;
    FLOORS.forEach(({ floor, rooms }) => {
      const row = el("div", "map-floor");
      row.append(el("span", "map-label", L.floor(floor)));
      const roomsBox = el("div", "map-rooms");
      rooms.forEach(room => {
        const here = stopsIn(room);
        const done = here.length && pr.roomsDone.includes(room);
        const box = el("div", `map-room${here.length ? " lit" : ""}${done ? " done" : ""}`);
        box.append(el("span", "map-room-n", done ? `${room} ✓` : room));
        const seals = el("span", "map-seals");
        here.forEach(s => {
          const id = s.piece.id;
          seals.append(el("span", `seal${V.isSeen(id) ? " seen" : ""}${id === nextId ? " next" : ""}`, String(s.n)));
        });
        box.append(seals);
        roomsBox.append(box);
      });
      row.append(roomsBox);
      fig.append(row);
    });
    fig.append(el("figcaption", "map-note", L.t("Schematic, not to scale: the rooms in number order, not the museum's floor plan.", "示意圖，未按比例：陳列室依編號排列，不是故宮的平面圖。")));
    fig.setAttribute("aria-label", L.t("Which rooms you'll visit on each floor (schematic)", "各樓層會去的陳列室（示意圖）"));
    return fig;
  }

  function stopItem(stop, nextId) {
    const p = stop.piece;
    const li = el("li", "stop");
    li.dataset.piece = p.id;
    const words = el("div", "stop-words");
    const room = el("span", "stop-room", L.room(p.room));
    room.append(el("span", "stop-more", ` · ${L.t("About", "介紹")} ›`));
    words.append(el("span", "stop-name", V.name(p)), sub("span", "stop-zh", p), room);
    // the museum's own page gives no room for this one just now (js/collection.js)
    if (p.roomUnlisted) words.append(el("span", "stop-check", L.t("The museum's page lists no room right now. Ask if you can't find it.", "故宮網頁目前沒有標示陳列室，找不到時請詢問服務台。")));
    // the picture and name open "About this piece" (js/piece-sheet.js): what to look for, standing in front of it
    const open = el("button", "stop-open");
    open.type = "button";
    open.dataset.about = p.id;
    open.setAttribute("aria-label", L.t(`${V.name(p)}, Room ${p.room}, About`, `${V.name(p)}，${L.room(p.room)}，介紹`));
    open.append(thumb(p, "stop-thumb"), words);
    const remove = button("stop-remove", "", () => removeStop(p.id));
    remove.append(el("span", "stop-remove-word", L.t("Remove", "移除")), el("span", "stop-remove-x", "×"));
    remove.lastChild.setAttribute("aria-hidden", "true");
    remove.setAttribute("aria-label", L.t(`Remove ${V.name(p)} from my visit`, `移除：${V.name(p)}`));
    // the stop's number is also its tick: tap it once you've seen the piece
    const seen = V.isSeen(p.id);
    if (seen) li.classList.add("seen");
    if (p.id === nextId) li.classList.add("next");
    const tick = button("stop-tick", "", () => toggleTick(p.id));
    tick.append(el("span", `seal stop-seal${seen ? " seen" : ""}`, seen ? "✓" : String(stop.n)));
    tick.setAttribute("aria-pressed", String(seen));
    tick.setAttribute("aria-label", L.t(`Stop ${stop.n}: seen`, `第${stop.n}站：已看`));
    tick.title = seen ? L.t("Seen. Tap to untick", "已看過，再點一下取消") : L.t("Tap once you've seen it", "看完後點一下");
    // only on paper (css/print.css): what to look for, so the printout is a guide too
    const story = (root.STORIES || {})[p.id];
    const look = el("p", "stop-look", story ? L.t(story.look, story.lookZh) : "");
    li.append(tick, open, remove, look);
    return li;
  }

  function floorList(plan) {
    const box = el("div", "route-floors");
    const pr = V.progress();
    // ring the next stop only once the walk has begun, so a fresh plan stays calm
    const nextId = pr.seen && pr.next ? pr.next.piece.id : null;
    plan.floors.forEach(f => {
      const sec = el("section", "route-floor");
      const seenHere = f.stops.filter(s => V.isSeen(s.piece.id)).length;
      const tally = seenHere === f.stops.length ? L.t(" · all seen", " · 全部看完") : seenHere ? L.t(` · ${seenHere} seen`, ` · 已看${seenHere}件`) : "";
      sec.append(el("h3", "route-floor-head", `${L.t(`Floor ${f.floor}`, L.floor(f.floor))} · ${plural(f.stops.length)} · ${V.formatDuration(f.minutes)}${tally}`));
      const ol = el("ol", "stops");
      f.stops.forEach(s => ol.append(stopItem(s, nextId)));
      sec.append(ol);
      box.append(sec);
    });
    return box;
  }

  function emptyState() {
    const box = el("div", "route-empty");
    box.append(el("p", "route-empty-big", L.t("Nothing picked yet.", "還沒選任何文物。")),
      el("p", "", L.t("Start with the must-sees: open a gallery and tap “+ Want to see” on anything you'd walk across a room for.", "先從必看開始：打開一個展覽，看到喜歡的就點「＋ 想看」。")),
      button("route-btn", L.t("Go to the must-sees →", "前往必看文物 →"), goToMustSees));
    // a ready-made plan for the time you have
    const starts = el("div", "route-starts");
    starts.append(el("p", "", L.t("Or let this guide start one for the time you have:", "或依你有的時間，先幫你排好一份：")),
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
    const halls = document.getElementById("halls");
    if (!halls) { location.href = L.href("discover.html"); return; }   // the front page: they're on their own page
    closeRoute();
    halls.scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "center" });
  }

  function footer(plan) {
    const foot = el("footer", "route-foot");
    if (!plan.stops.length) return foot;
    const status = el("p", "route-share-status");
    status.setAttribute("role", "status");
    const share = button("route-btn", L.t("Copy share link", "複製分享連結"), () => copyLink(status));
    const saved = el("p", "route-saved", V.saved()
      ? L.t("Saved on this device. The link holds only which pieces, nothing about you.", "已存在這台裝置上。連結裡只有文物清單，沒有你的個人資料。")
      : L.t("Couldn't save on this device (storage is blocked). Copy the share link to keep your picks.", "無法存在這台裝置上（儲存功能被封鎖）。請複製分享連結來保留清單。"));
    // on paper, or saved as a PDF: there's little signal inside the galleries (css/print.css)
    const print = button("route-btn quiet", L.t("Print or save as PDF", "列印或存成 PDF"), () => root.print());
    foot.append(el("p", "route-paper", L.t("Wander List is an independent student guide, not affiliated with the National Palace Museum. Rooms were last checked on 19 December 2026 and displays change: check npm.gov.tw before you go. Photos: National Palace Museum, Taipei, Open Data, CC BY 4.0 @ www.npm.gov.tw.", "漫遊清單是學生獨立製作的導覽，與國立故宮博物院無關。陳列室最後核對日期：2026年12月19日，展件可能更動，出發前請查看 npm.gov.tw。圖片：國立故宮博物院，臺北，Open Data，CC BY 4.0 @ www.npm.gov.tw。")), share, print, clearControl(), status, saved);
    return foot;
  }

  // "Clear" asks once before it empties the list
  function clearControl() {
    const box = el("div", "route-clear");
    if (!confirmingClear) {
      box.append(button("route-btn quiet", L.t("Clear", "清空"), () => { confirmingClear = true; render(".route-clear .danger"); }));
      return box;
    }
    box.append(el("span", "route-clear-q", L.t(`Remove all ${plural(V.list().length)}?`, `要移除全部${V.list().length}件嗎？`)),
      button("route-btn danger", L.t("Yes, clear", "清空"), () => { confirmingClear = false; notice = null; V.set([]); render(".route-close"); }),
      button("route-btn quiet", L.t("Keep them", "保留"), () => { confirmingClear = false; render(".route-clear .route-btn"); }));
    return box;
  }

  async function copyLink(status) {
    const url = V.shareUrl();
    try {
      if (!navigator.clipboard || !window.isSecureContext) throw new Error("Clipboard not available here");
      await navigator.clipboard.writeText(url);
      status.textContent = L.t("Link copied. Anyone who opens it sees these pieces, sorted into the same route.", "已複製連結。打開的人會看到同樣的文物和路線。");
    } catch (e) {
      // no clipboard: show the link, selected, to copy by hand
      const field = el("input", "route-share-field");
      field.readOnly = true;
      field.value = url;
      field.setAttribute("aria-label", L.t("Share link", "分享連結"));
      status.replaceChildren(el("span", "", L.t("Couldn't copy automatically. Copy the link from here: ", "無法自動複製，請從這裡複製連結：")), field);
      field.focus();
      field.select();
    }
  }

  function removeStop(id) {
    const items = [...dialog.querySelectorAll(".stop")];
    const at = items.findIndex(li => li.dataset.piece === id);
    gliding(() => V.remove(id));
    // keep focus near where it was: the next stop's Remove, or the previous one's
    const left = [...dialog.querySelectorAll(".stop-remove")];
    const next = left[Math.min(at, left.length - 1)] || dialog.querySelector(".route-btn, .route-close");
    if (next) next.focus();
  }

  function render(focusSelector) {
    const plan = V.plan();
    const body = el("div", "route-body");
    if (plan.stops.length) body.append(walking(), schematic(plan), floorList(plan));
    else body.append(emptyState());
    const hadFocus = dialog.contains(document.activeElement);
    const strip = el("p", "route-strip", L.t("Your visit", "我的行程"));   // on a phone, behind × once you've scrolled
    strip.setAttribute("aria-hidden", "true");
    const parts = [strip, header(plan), noticeBox(), body, footer(plan), sayInRoute].filter(Boolean);
    if (notice && notice.text !== told) { told = notice.text; tell(sayInRoute, told); }
    delete dialog.dataset.turn;
    dialog.replaceChildren(...parts);
    [".stop", ".map-seals .seal"].forEach(s => dialog.querySelectorAll(s).forEach((node, i) => node.style.setProperty("--n", String(i))));
    measureHead();
    if (focusSelector) {
      const target = dialog.querySelector(focusSelector);
      if (target) target.focus();
    } else if (hadFocus) dialog.querySelector(".route-title").focus({ preventScroll: true });
  }

  // the floor diagram stays in view below the pinned heading, however tall that is
  function measureHead() {
    const head = dialog.querySelector(".route-head");
    if (dialog.open && head) dialog.style.setProperty("--head-h", `${head.offsetHeight}px`);
  }
  window.addEventListener("resize", measureHead);

  function openRoute(from) {
    returnTo = from || document.activeElement;
    confirmingClear = false;
    render();
    dialog.dataset.turn = "open";      // the stops come in one after another, this once
    if (!dialog.open) {
      try { dialog.showModal(); } catch (e) { dialog.setAttribute("open", ""); }
    }
    document.body.classList.add("route-open");
    measureHead();
    const first = dialog.querySelector(".route-title");
    if (first) first.focus();
  }
  function closeRoute() {
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener("close", () => {
    document.body.classList.remove("route-open");
    notice = null;
    told = null;
    const back = returnTo && returnTo.isConnected ? returnTo : trayGo;
    if (back && back.focus) back.focus();
  });
  dialog.addEventListener("scroll", () => {
    dialog.classList.toggle("past", dialog.scrollTop > STRIP_AFTER_PX);
  }, { passive: true });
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
    if (!piece) { slot.replaceChildren(); return; }
    // and "About", like everywhere else a piece appears (js/piece-sheet.js)
    const about = button("ring-about", L.t("About", "介紹"), () => {});
    about.dataset.about = piece.id;
    about.setAttribute("aria-label", L.t(`About ${V.name(piece)}`, `介紹：${V.name(piece)}`));
    slot.replaceChildren(V.wantButton(piece, "want-ring"), about);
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
      notice = { text: L.t("That share link didn't hold any pieces this guide knows, so nothing was changed.", "這個分享連結裡沒有本導覽認得的文物，所以沒有任何變更。") };
      openRoute();
      return;
    }
    const mine = V.list();
    const mySeen = V.seen();
    const same = mine.length === shared.length && shared.every(id => mine.includes(id));
    if (same) {
      notice = { text: L.t("This link holds the same pieces you've already picked.", "這個連結裡的文物和你已選的一樣。") };
      openRoute();
      return;
    }
    V.set(shared);
    notice = mine.length
      ? { text: L.t(`You opened a shared visit, ${plural(shared.length)}. It replaced your own picks on this device.`, `你打開了別人分享的行程，共${shared.length}件，取代了這台裝置上原本的清單。`),
          action: { label: L.t(`Put back my ${plural(mine.length)}`, `換回我的${mine.length}件`), run: () => { notice = null; V.set(mine); V.setSeen(mySeen); render(".route-close"); } } }
      : { text: L.t(`You opened a shared visit: ${plural(shared.length)}, sorted top floor down.`, `你打開了別人分享的行程：共${shared.length}件，從最高樓層往下排。`) };
    openRoute();
  }

  // ---- keep everything in step ----

  let before = V.list();
  V.onChange(ids => {
    const added = ids.filter(id => !before.includes(id));
    maybeCoach(before.length, ids.length);
    before = ids;
    paintTray();
    paintNav();
    catchPicks(added);
    tell(say, ids.length ? [trayText.textContent, coach.hidden ? "" : coachSaid].filter(Boolean).join(L.t(". ", "。")) : L.t("Nothing in your visit.", "行程是空的。"));
    if (added.length) bumpCount();
    if (dialog.open) render();
  });

  tray.classList.add("already");
  paintTray();
  void tray.offsetWidth;        // settle it in place before it may slide again
  tray.classList.remove("already");
  paintNav();
  window.addEventListener("load", paintNav);
  if (root.WanderRing && root.WanderRing.front) paintRingWant(root.WanderRing.front);
  readSharedLink();
  // a share link pasted or pressed while the site is already open in this tab
  window.addEventListener("hashchange", readSharedLink);
})(typeof globalThis !== "undefined" ? globalThis : this);

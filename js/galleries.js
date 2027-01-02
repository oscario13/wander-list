/*
  The must-sees, gallery by gallery. Four of the museum's permanent galleries
  come up as you reach them. Open one and its must-sees come one at a time,
  large, the best known first: step through them with the numbered row,
  the arrows, the arrow keys or a swipe. A gold tick on the row marks the
  ones already in your visit, and one button adds all five. Under them,
  everything else in the gallery hangs as a wall of pictures, room by
  room: tap a picture to add it. Piece details come from js/collection.js.

  Picking goes through the shared visit store (js/visit.js), so a piece
  picked here is picked everywhere.
*/
(function (root) {
  const GALLERIES = [
    {
      id: "bronze", floor: 3, rooms: "305 · 307",
      name: "Rituals Cast in Brilliance", zh: "吉金耀采",
      line: "Bronzes made for ancestors and kings, some with whole stories cast inside.",
      lineZh: "為祖先與君王鑄造的青銅器，有些在器內鑄下整段故事。",
      must: ["mao-gong-ding", "sanshi-pan", "zhou-bell", "zifan-bells", "xi-zun"]
    },
    {
      id: "jade", floor: 3, rooms: "306 · 308",
      name: "Art in Quest of Heaven and Truth", zh: "敬天格物",
      line: "Jade across more than five thousand years, from ritual objects to animals you could hold in one hand.",
      lineZh: "跨越五千多年的玉器，從禮器到一手可握的小動物。",
      must: ["pig-dragon", "jade-cong", "dragon-phoenix-jade", "bi-xie", "jade-duck"]
    },
    {
      id: "clay", floor: 2, rooms: "201 · 205 · 207",
      name: "The Magic of Kneaded Clay", zh: "摶泥幻化",
      line: "Clay turned into some of the most prized things ever made, from Tang figures to imperial porcelain.",
      lineZh: "從唐代陶俑到御窯瓷器，泥土化成最珍貴的器物。",
      must: ["ru-narcissus-bowl", "doucai-chicken-cup", "baby-pillow", "qianlong-vase", "tang-lady-polo"]
    },
    {
      id: "curio", floor: 1, rooms: "106",
      name: "A Garland of Treasures", zh: "集瓊藻",
      line: "Small, clever things made to amaze: carvings, curios and a Swiss pocket watch.",
      lineZh: "讓人驚奇的小巧珍玩：雕刻、文玩，還有一只瑞士懷錶。",
      must: ["ivory-ball", "bamboo-monkey-horse", "silver-raft-cup", "bovet-watch", "duck-censer"]
    }
  ];

  const MUST_COUNT = 5;
  const NAME_GAP = 10;     // closer to the top bar than the rest, so the line above the name is gone whole

  // a gallery's must-sees in order, then everything else shown in it
  function gallery(id, collection) {
    const g = GALLERIES.find(x => x.id === id);
    if (!g) return null;
    const byId = new Map(collection.map(p => [p.id, p]));
    const must = g.must.map(m => byId.get(m)).filter(Boolean);
    const ex = must.length ? must[0].ex : null;
    const rest = collection.filter(p => p.ex === ex && !g.must.includes(p.id));
    return { ...g, mustPieces: must, rest };
  }

  // the next one along, going round: past the last comes the first again
  const step = (at, by, count) => ((at + by) % count + count) % count;

  // pieces grouped by the room they're in, rooms in order; a new list
  function byRoom(pieces) {
    const rooms = [...new Set(pieces.map(p => p.room))].sort();
    return rooms.map(room => ({ room, pieces: pieces.filter(p => p.room === room) }));
  }

  // how much of a gallery is already in your visit
  function pickedIn(g, ids) {
    const picked = new Set(ids);
    const must = g.mustPieces.filter(p => picked.has(p.id)).length;
    const rest = g.rest.filter(p => picked.has(p.id)).length;
    return { must, all: must + rest, total: g.mustPieces.length + g.rest.length };
  }

  const api = { GALLERIES, MUST_COUNT, gallery, step, byRoom, pickedIn };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.Galleries = api;
  if (typeof document === "undefined") return;
  const L = root.WanderLang;   // English or Chinese

  // ---- the page ----

  const halls = document.getElementById("halls");
  const must = document.getElementById("must");
  const COLLECTION = root.COLLECTION || [];
  if (!halls || !must || !COLLECTION.length) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SWIPE_PX = 40;      // a sideways drag this long turns to the next piece
  const LEAVE_MS = 450;     // how long the old piece takes to fade out

  const visit = root.WanderVisit || null;
  const pickedNow = () => (visit ? visit.list() : []);

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  // the name in the other language, small under the first; one gallery or piece, whichever it is
  function subEl(tag, cls, p) {
    const { sub, subLang } = L.names(p);
    const node = el(tag, cls, sub);
    node.lang = subLang;
    return node;
  }
  const two = n => String(n).padStart(2, "0");
  const Photo = root.WanderPhoto;

  // a small "About" button: opens the panel with a little more about the piece (js/piece-sheet.js)
  function aboutButton(p, cls, label) {
    const b = el("button", cls, label);
    b.type = "button";
    b.dataset.about = p.id;
    b.setAttribute("aria-label", `${label}${L.t(": ", "：")}${nameOf(p)}`);
    return b;
  }

  // one gallery: its best-known piece on the cover
  function hall(g, i) {
    const info = gallery(g.id, COLLECTION);
    const b = el("button", "hall");
    b.type = "button";
    b.dataset.gallery = g.id;
    b.style.setProperty("--i", String(i));
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", "must");

    const cover = el("span", "hall-cover");
    cover.append(Photo.thumb(info.mustPieces[0]));

    const text = el("span", "hall-text");
    text.append(
      el("span", "hall-where", L.where(g.floor, g.rooms)),
      el("span", "hall-name", L.names(g).main),
      subEl("span", "hall-zh", g),
      el("span", "hall-count", L.t(`${info.mustPieces.length} must-sees`, `${info.mustPieces.length}件必看`))
    );
    b.append(cover, text);
    return b;
  }

  // the shared "Want to see" (js/visit.js); nothing if the planner didn't load
  const wantButton = (p, cls) => (root.WanderVisit ? root.WanderVisit.wantButton(p, cls) : document.createTextNode(""));
  const nameOf = p => (root.WanderVisit ? root.WanderVisit.name(p) : L.names(p).main);

  // one must-see, large, with its label beside it
  function spotPiece(p, n, count) {
    // the same first lines as "About this piece" (js/stories.js): both languages on the English page, Chinese alone on the Chinese one
    const story = (root.STORIES || {})[p.id] || {};
    const lineZh = story.introZh || p.lineZh;
    const both = el("p", "spot-line zh", lineZh);
    both.lang = "zh-Hant";
    const fig = el("figure", "spot-piece");
    const frame = el("div", "spot-photo");
    frame.append(...Photo.framed(p, (L.code() === "en" ? `${p.name} (${p.zh})` : L.t(p.name, p.zh)), true));
    if (root.WanderZoom) frame.append(root.WanderZoom.button(p));

    const cap = el("figcaption", "spot-label");
    const num = el("p", "spot-n");
    num.append(el("span", null, two(n)), el("span", "spot-of", ` / ${two(count)}`));
    cap.append(
      num,
      el("h3", "spot-name", L.names(p).main),
      subEl("p", "spot-zh", p),
      el("p", "spot-line", L.t(story.intro || p.line, lineZh)),
      ...(L.code() === "en" ? [both] : []),
      el("p", "spot-where", `${L.where(p.floor, p.room)} · ${L.t(p.date, p.dateZh)}`),
      wantButton(p, "want-big"),
      aboutButton(p, "spot-about", L.t("About this piece", "看介紹"))
    );
    fig.append(frame, cap);
    return fig;
  }

  // one picture on the wall: tap it to add it to your visit, tap again to take it out
  function pickCard(p) {
    const li = el("li", "pick-item");
    li.dataset.piece = p.id;
    const b = el("button", "pick");
    b.type = "button";
    b.dataset.pickId = p.id;
    b.setAttribute("aria-label", L.t(`${nameOf(p)} ${p.zh}, in my visit`, `${nameOf(p)}，加入行程`));
    const frame = el("span", "pick-photo");
    frame.append(...Photo.framed(p), el("span", "pick-mark"));
    frame.lastChild.setAttribute("aria-hidden", "true");
    b.append(frame, el("span", "pick-name", nameOf(p)), subEl("span", "pick-zh", p));
    li.append(b, aboutButton(p, "pick-about", L.t("About", "介紹")));
    return li;
  }

  // everything else in the gallery, hung room by room
  function wall(g) {
    const box = el("section", "pick-wall");
    box.setAttribute("aria-labelledby", "pick-title");
    const head = el("header", "pick-head");
    const title = el("h3", "pick-title", L.t("Also in this gallery", "同一展覽的其他文物"));
    title.id = "pick-title";
    head.append(title, el("p", "pick-hint", L.t("Tap any piece to add it to your visit.", "點一下圖片，就能加入行程。")));
    box.append(head);
    byRoom(g.rest).forEach(({ room, pieces }) => {
      const group = el("div", "pick-room");
      group.append(el("p", "pick-room-name", `${L.room(room)} · ${L.pieces(pieces.length)}`));
      const grid = el("ul", "pick-grid");
      pieces.forEach((p, i) => {
        const card = pickCard(p);
        card.style.setProperty("--n", String(i));
        grid.append(card);
      });
      group.append(grid);
      box.append(group);
    });
    return box;
  }

  // under the numbered row: how much of this gallery you've picked, and the five in one go
  function pickBar(g) {
    const bar = el("div", "pick-bar");
    const count = el("p", "pick-count");
    count.setAttribute("aria-live", "polite");
    const all = el("button", "pick-all");
    all.type = "button";
    all.addEventListener("click", () => {
      if (!visit) return;
      const ids = g.mustPieces.map(p => p.id);
      const missing = ids.filter(id => !visit.has(id));
      // all five already in: the same button takes them back out
      if (missing.length) missing.forEach(id => visit.add(id));
      else ids.forEach(id => visit.remove(id));
    });
    bar.append(count, all);
    return { bar, count, all };
  }

  // show what's picked: the counts, the ticks on the row, the pictures on the wall
  function paintPicks() {
    if (!view) return;
    const ids = pickedNow();
    const on = new Set(ids);
    const n = pickedIn(view.g, ids);
    view.count.textContent = n.all
      ? L.t(`${n.all} of ${n.total} picked here`, `這個展覽${n.total}件，已選${n.all}件`)
      : L.t(`${n.total} pieces here · none picked yet`, `這個展覽${n.total}件，還沒選`);
    const allIn = n.must === view.g.mustPieces.length;
    view.all.textContent = allIn
      ? L.t(`✓ All ${n.must} must-sees added`, `✓ ${n.must}件必看都加入了`)
      : L.t(`+ Add all ${view.g.mustPieces.length} must-sees`, `＋ ${view.g.mustPieces.length}件必看全部加入`);
    view.all.setAttribute("aria-pressed", String(allIn));
    view.all.hidden = !visit;
    view.thumbs.forEach((t, i) => t.classList.toggle("picked", on.has(view.g.mustPieces[i].id)));
    must.querySelectorAll("button.pick").forEach(b => {
      const picked = on.has(b.dataset.pickId);
      b.setAttribute("aria-pressed", String(picked));
    });
  }

  // the open gallery: one must-see at a time
  let view = null;

  function show(at, dir) {
    const { g, stage, thumbs } = view;
    view.at = at;
    const old = stage.querySelector(".spot-piece:not(.leave)");
    const focused = old && old.contains(document.activeElement) ? document.activeElement : null;
    const next = spotPiece(g.mustPieces[at], at + 1, g.mustPieces.length);
    next.style.setProperty("--dir", String(dir));
    if (old && !still.matches) {
      old.classList.add("leave");
      old.setAttribute("aria-hidden", "true");
      old.inert = true;
      old.style.setProperty("--dir", String(dir));
      setTimeout(() => old.remove(), LEAVE_MS);
    } else if (old) {
      old.remove();
    }
    stage.append(next);
    // you were on this piece's "Want to see" or "About": stay on the next one's
    if (focused) {
      const same = next.querySelector(focused.matches(".want") ? ".want" : ".spot-about");
      if (same) same.focus({ preventScroll: true });
    }
    thumbs.forEach((t, i) => t.setAttribute("aria-current", String(i === at)));
  }
  const go = by => show(step(view.at, by, view.g.mustPieces.length), by);

  function thumbRow(g) {
    const nav = el("nav", "spot-nav");
    nav.setAttribute("aria-label", L.t(`${g.name}: the must-sees`, `${g.zh}：必看`));
    const prev = el("button", "spot-arrow", "←");
    prev.type = "button";
    prev.setAttribute("aria-label", L.t("Previous must-see", "上一件必看"));
    prev.addEventListener("click", () => go(-1));
    const next = el("button", "spot-arrow", "→");
    next.type = "button";
    next.setAttribute("aria-label", L.t("Next must-see", "下一件必看"));
    next.addEventListener("click", () => go(1));

    const list = el("ol", "spot-thumbs");
    const thumbs = g.mustPieces.map((p, i) => {
      const b = el("button", "spot-thumb");
      b.type = "button";
      b.setAttribute("aria-label", `${two(i + 1)}${L.t(": ", "：")}${L.names(p).main}`);
      const tick = el("span", "spot-thumb-tick", "✓");
      tick.setAttribute("aria-hidden", "true");
      b.append(Photo.thumb(p), tick, el("span", "spot-thumb-n", two(i + 1)));
      b.addEventListener("click", () => { if (i !== view.at) show(i, i > view.at ? 1 : -1); });
      const li = el("li");
      li.append(b);
      list.append(li);
      return b;
    });
    nav.append(prev, list, next);
    return { nav, thumbs };
  }

  // a sideways swipe on the piece turns to the next one (a finger or pen: with a mouse, a drag selects the text)
  function swipe(stage) {
    let x0 = null;
    stage.addEventListener("pointerdown", e => { x0 = e.pointerType === "mouse" ? null : e.clientX; });
    stage.addEventListener("pointerup", e => {
      if (x0 == null) return;
      const dx = e.clientX - x0;
      x0 = null;
      if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
    });
    stage.addEventListener("pointercancel", () => { x0 = null; });
  }

  // at: which must-see to start on. stay: it was open before the page changed language, so don't scroll
  function open(id, button, at = 0, stay = false, jump = false) {
    const g = gallery(id, COLLECTION);
    if (!g) return;
    halls.querySelectorAll(".hall").forEach(h => {
      const on = h === button;
      h.classList.toggle("open", on);
      h.setAttribute("aria-expanded", String(on));
    });
    halls.classList.add("chosen");

    const head = el("header", "must-head");
    const title = el("h2", "must-title", L.names(g).main);
    title.id = "must-title";
    const left = el("div");
    left.append(el("p", "must-kicker", L.where(g.floor, g.rooms)), title, subEl("p", "must-title-zh", g));
    head.append(left, el("p", "must-intro", L.t(g.line, g.lineZh)));

    const stage = el("div", "spot");
    stage.setAttribute("aria-live", "polite");
    swipe(stage);
    const { nav, thumbs } = thumbRow(g);

    const { bar, count, all } = pickBar(g);
    const rest = g.rest.length ? wall(g) : document.createTextNode("");
    view = { g, stage, thumbs, count, all, at: 0 };
    const picker = el("div", "spot-picker");
    picker.append(nav, bar);
    must.setAttribute("aria-labelledby", "must-title");
    must.replaceChildren(head, stage, picker, rest);
    show(at, 1);
    paintPicks();
    if (!stay) reveal(head, bar, jump);
    if (root.WanderGlide) root.WanderGlide.rise(must.querySelectorAll(".pick-room"));
  }

  /*
    Always bring the open gallery into view with its controls showing (the
    numbered row, "Add all" and the piece's own "Want to see"), so you can
    pick without hunting: the heading goes to the top if everything fits
    under it; if not, the page scrolls just far enough to show them, but
    never past the gallery's name.
  */
  function reveal(head, bar, jump = false) {
    const behavior = still.matches || jump ? "auto" : "smooth";
    const css = getComputedStyle(document.body);
    const navH = (parseFloat(css.getPropertyValue("--nav-h")) || 0) + 16;
    // room for the tray even when it isn't up yet: the first piece you pick brings it up
    const tray = document.getElementById("visit-tray");
    const trayH = tray ? tray.offsetHeight : 0;
    const room = window.innerHeight - navH - trayH;
    const y = window.scrollY;
    const headTop = head.getBoundingClientRect().top + y - navH;
    const firstTop = Math.min(...[view.stage, bar.parentElement].map(x => x.getBoundingClientRect().top)) + y - navH;
    const want = view.stage.querySelector(".want");
    const lowest = Math.max(...[bar, want].filter(Boolean).map(x => x.getBoundingClientRect().bottom)) + y + 16;
    // the gallery's name always stays in sight, whole: better that than the last of the controls
    const nameTop = head.querySelector(".must-title").getBoundingClientRect().top + y - navH + NAME_GAP;
    const top = Math.min(firstTop, nameTop, Math.max(headTop, lowest - navH - room));
    window.scrollTo({ top, behavior });
  }

  GALLERIES.forEach((g, i) => halls.append(hall(g, i)));
  // a picture on the wall goes into your visit, or back out
  must.addEventListener("click", e => {
    const b = e.target.closest("button.pick");
    if (b && visit) visit.toggle(b.dataset.pickId);
  });
  if (visit) visit.onChange(paintPicks);
  halls.addEventListener("click", e => {
    const b = e.target.closest(".hall");
    if (b) open(b.dataset.gallery, b);
  });
  // the page has just changed language: open the gallery that was open (js/lang.js)
  const place = L.place || {};
  const was = GALLERIES.some(g => g.id === place.gallery) && halls.querySelector(`.hall[data-gallery="${place.gallery}"]`);
  if (was) open(place.gallery, was, Math.min(MUST_COUNT - 1, Math.max(0, Number(place.at) || 0)), true);
  // a room tapped on the Visual guide's floor map arrives as ?gallery=<id>: open it, already in place
  else {
    const asked = new URLSearchParams(location.search).get("gallery");
    const button = GALLERIES.some(g => g.id === asked) && halls.querySelector(`.hall[data-gallery="${asked}"]`);
    if (button) {
      halls.classList.add("in");
      open(asked, button, 0, false, true);
    }
  }
  // the arrow keys step through the must-sees while you're in them
  must.addEventListener("keydown", e => {
    if (!view || e.target.closest("input, .pick-wall")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
  });

  // the galleries come up out of the dark when you reach them
  if ("IntersectionObserver" in window && !still.matches) {
    new IntersectionObserver((entries, obs) => {
      if (entries.some(e => e.isIntersecting)) {
        halls.classList.add("in");
        obs.disconnect();
      }
    }, { threshold: 0.25 }).observe(halls);
  } else {
    halls.classList.add("in");
  }
})(typeof globalThis !== "undefined" ? globalThis : this);

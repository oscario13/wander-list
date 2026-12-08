/*
  The must-sees, gallery by gallery. The museum's four permanent galleries
  pop out as you reach them. Open one and its must-sees come one at a time,
  large, the best known first: step through them with the numbered row,
  the arrows, the arrow keys or a swipe. A gold tick on the row marks the
  ones already in your visit, and one button adds all five. Under them,
  everything else in the gallery hangs as a wall of pictures, room by
  room: tap a picture to add it. Piece details come from js/collection.js.

  Picking goes through the shared visit store (js/visit.js), so a piece
  picked here is picked everywhere. Galleries.openPiece(id) opens a piece's
  gallery at that piece (the ring uses it when you tap the front piece).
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
      id: "jade", floor: 3, rooms: "306",
      name: "Art in Quest of Heaven and Truth", zh: "敬天格物",
      line: "Jade across more than five thousand years, from ritual discs to animals you could hold in one hand.",
      lineZh: "跨越五千多年的玉器，從禮器到一手可握的小動物。",
      must: ["pig-dragon", "jade-cong", "dragon-phoenix-jade", "bi-xie", "jade-duck"]
    },
    {
      id: "clay", floor: 2, rooms: "201 · 205",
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

  // ---- the page ----

  const halls = document.getElementById("halls");
  const must = document.getElementById("must");
  const COLLECTION = root.COLLECTION || [];
  if (!halls || !must || !COLLECTION.length) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SWIPE_PX = 40;      // a sideways drag this long turns to the next piece
  const LEAVE_MS = 450;     // how long the old piece takes to fade out

  const FLASH_MS = 1600;     // how long a piece you jumped to stays highlighted
  const visit = root.WanderVisit || null;
  const pickedNow = () => (visit ? visit.list() : []);

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function zhEl(tag, cls, text) {
    const node = el(tag, cls, text);
    node.lang = "zh-Hant";
    return node;
  }
  const two = n => String(n).padStart(2, "0");
  const Photo = root.WanderPhoto;

  // a small "About" button: opens the panel with a little more about the piece (js/piece-sheet.js)
  function aboutButton(p, cls, label) {
    const b = el("button", cls, label);
    b.type = "button";
    b.dataset.about = p.id;
    b.setAttribute("aria-label", `About ${p.name}`);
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
      el("span", "hall-where", `${g.floor}F · Room ${g.rooms}`),
      el("span", "hall-name", g.name),
      zhEl("span", "hall-zh", g.zh),
      el("span", "hall-count", `${info.mustPieces.length} must-sees`)
    );
    b.append(cover, text);
    return b;
  }

  // the shared "Want to see" (js/visit.js); nothing if the planner didn't load
  const wantButton = (p, cls) => (root.WanderVisit ? root.WanderVisit.wantButton(p, cls) : document.createTextNode(""));
  const nameOf = p => (root.WanderVisit ? root.WanderVisit.name(p) : p.name);

  // one must-see, large, with its label beside it
  function spotPiece(p, n, count) {
    // the same first lines as "About this piece" (js/stories.js), in both languages
    const story = (root.STORIES || {})[p.id] || {};
    const fig = el("figure", "spot-piece");
    const frame = el("div", "spot-photo");
    frame.append(...Photo.framed(p, `${p.name} (${p.zh})`, true));

    const cap = el("figcaption", "spot-label");
    const num = el("p", "spot-n");
    num.append(el("span", null, two(n)), el("span", "spot-of", ` / ${two(count)}`));
    cap.append(
      num,
      el("h4", "spot-name", p.name),
      zhEl("p", "spot-zh", p.zh),
      el("p", "spot-line", story.intro || p.line),
      zhEl("p", "spot-line zh", story.introZh || p.lineZh),
      el("p", "spot-where", `${p.floor}F · Room ${p.room} · ${p.date}`),
      wantButton(p, "want-big"),
      aboutButton(p, "spot-about", "About this piece")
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
    b.setAttribute("aria-label", `Add to my visit: ${nameOf(p)} (${p.zh})`);
    const frame = el("span", "pick-photo");
    frame.append(...Photo.framed(p), el("span", "pick-mark"));
    frame.lastChild.setAttribute("aria-hidden", "true");
    b.append(frame, el("span", "pick-name", nameOf(p)), zhEl("span", "pick-zh", p.zh));
    li.append(b, aboutButton(p, "pick-about", "About"));
    return li;
  }

  // everything else in the gallery, hung room by room
  function wall(g) {
    const box = el("section", "pick-wall");
    box.setAttribute("aria-labelledby", "pick-title");
    const head = el("header", "pick-head");
    const title = el("h4", "pick-title", "Also in this gallery");
    title.id = "pick-title";
    head.append(title, el("p", "pick-hint", "Tap any piece to add it to your visit."));
    box.append(head);
    byRoom(g.rest).forEach(({ room, pieces }) => {
      const group = el("div", "pick-room");
      group.append(el("p", "pick-room-name", `Room ${room} · ${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"}`));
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
    view.count.textContent = n.all ? `${n.all} of ${n.total} picked here` : `${n.total} pieces here · none picked yet`;
    const allIn = n.must === view.g.mustPieces.length;
    view.all.textContent = allIn ? `✓ All ${n.must} must-sees added` : `+ Add all ${view.g.mustPieces.length} must-sees`;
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
    const next = spotPiece(g.mustPieces[at], at + 1, g.mustPieces.length);
    next.style.setProperty("--dir", String(dir));
    if (old && !still.matches) {
      old.classList.add("leave");
      old.setAttribute("aria-hidden", "true");
      old.style.setProperty("--dir", String(dir));
      setTimeout(() => old.remove(), LEAVE_MS);
    } else if (old) {
      old.remove();
    }
    stage.append(next);
    thumbs.forEach((t, i) => t.setAttribute("aria-current", String(i === at)));
  }
  const go = by => show(step(view.at, by, view.g.mustPieces.length), by);

  function thumbRow(g) {
    const nav = el("nav", "spot-nav");
    nav.setAttribute("aria-label", `${g.name}: the must-sees`);
    const prev = el("button", "spot-arrow", "←");
    prev.type = "button";
    prev.setAttribute("aria-label", "Previous must-see");
    prev.addEventListener("click", () => go(-1));
    const next = el("button", "spot-arrow", "→");
    next.type = "button";
    next.setAttribute("aria-label", "Next must-see");
    next.addEventListener("click", () => go(1));

    const list = el("ol", "spot-thumbs");
    const thumbs = g.mustPieces.map((p, i) => {
      const b = el("button", "spot-thumb");
      b.type = "button";
      b.setAttribute("aria-label", `${two(i + 1)}: ${p.name}`);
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

  // a sideways swipe on the piece turns to the next one
  function swipe(stage) {
    let x0 = null;
    stage.addEventListener("pointerdown", e => { x0 = e.clientX; });
    stage.addEventListener("pointerup", e => {
      if (x0 == null) return;
      const dx = e.clientX - x0;
      x0 = null;
      if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
    });
    stage.addEventListener("pointercancel", () => { x0 = null; });
  }

  function open(id, button, at, scroll) {
    const g = gallery(id, COLLECTION);
    if (!g) return;
    halls.querySelectorAll(".hall").forEach(h => {
      const on = h === button;
      h.classList.toggle("open", on);
      h.setAttribute("aria-expanded", String(on));
    });
    halls.classList.add("chosen");

    const head = el("header", "must-head");
    const title = el("h3", "must-title", g.name);
    title.id = "must-title";
    const left = el("div");
    left.append(el("p", "must-kicker", `${g.floor}F · Room ${g.rooms}`), title, zhEl("p", "must-title-zh", g.zh));
    head.append(left, el("p", "must-intro", g.line));

    const stage = el("div", "spot");
    stage.setAttribute("aria-live", "polite");
    swipe(stage);
    const { nav, thumbs } = thumbRow(g);

    const { bar, count, all } = pickBar(g);
    const rest = g.rest.length ? wall(g) : document.createTextNode("");
    view = { g, stage, thumbs, count, all, at: 0 };
    must.setAttribute("aria-labelledby", "must-title");
    must.replaceChildren(head, stage, nav, bar, rest);
    show(Math.max(0, Math.min(at || 0, g.mustPieces.length - 1)), 1);
    paintPicks();
    if (scroll !== false) reveal(head, bar);
  }

  /*
    Always bring the open gallery into view with the numbered row and its
    "Add all" button showing, so you can pick without hunting: the heading
    goes to the top if everything fits under it; if not, the page scrolls
    just far enough to show the row, but never past the top of the photograph.
  */
  function reveal(head, bar) {
    const behavior = still.matches ? "auto" : "smooth";
    const css = getComputedStyle(document.body);
    const navH = (parseFloat(css.getPropertyValue("--nav-h")) || 0) + 16;
    const trayH = parseFloat(css.paddingBottom) || 0;
    const room = window.innerHeight - navH - trayH;
    const y = window.scrollY;
    const headTop = head.getBoundingClientRect().top + y - navH;
    const spotTop = view.stage.getBoundingClientRect().top + y - navH;
    const barBottom = bar.getBoundingClientRect().bottom + y + 16;
    const top = Math.min(spotTop, Math.max(headTop, barBottom - navH - room));
    window.scrollTo({ top, behavior });
  }

  // open the gallery a piece is in, at that piece: a must-see in the
  // spotlight, anything else highlighted on the wall underneath
  function openPiece(id) {
    const p = COLLECTION.find(x => x.id === id);
    const g = p && GALLERIES.find(x => gallery(x.id, COLLECTION).mustPieces[0].ex === p.ex);
    if (!g) return false;
    const button = halls.querySelector(`.hall[data-gallery="${g.id}"]`);
    const at = g.must.indexOf(id);
    if (at >= 0) { open(g.id, button, at); return true; }
    open(g.id, button, 0, false);
    const li = must.querySelector(`li[data-piece="${id}"]`);
    if (li) {
      li.scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "center", inline: "center" });
      li.classList.add("flash");
      setTimeout(() => li.classList.remove("flash"), FLASH_MS);
    }
    return true;
  }
  root.Galleries = { ...api, openPiece };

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
  // the arrow keys step through the must-sees while you're in them
  must.addEventListener("keydown", e => {
    if (!view || e.target.closest("input, .pick-wall")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
  });

  // the galleries pop out of the dark when you reach them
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
